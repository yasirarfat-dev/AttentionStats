package com.attentionstats.autoscroll

import android.os.SystemClock
import com.attentionstats.autoscroll.domain.CompletionGate
import org.attentionstats.reels.ReelApp
import org.json.JSONArray
import org.json.JSONObject

/** Ephemeral convenience session. Never changes observation consent, counts or history. Main thread only. */
internal object AutoScrollSession {
    data class Frame(val app: ReelApp, val window: Int, val page: Long?, val epoch: Long,
        val atMs: Long, val position: Double?, val eligible: Boolean, val mediaKind: String = "unknown",
        val standaloneAd: Boolean = false, val itemKeys: Set<Long> = emptySet(),
        val durationMs: Long? = null, val resolutionMs: Long = 0, val paused: Boolean = false) {
        fun key() = page?.let { CompletionGate.Context(app.key, window, it, epoch) }
    }
    private val gate = CompletionGate()
    @Volatile var enabled = false
        private set
    var noticeAccepted = false
        private set
    var skipStandaloneAds = false
        private set
    @Volatile var running = false
        private set
    var revision = 0L
        private set
    @Volatile var reason = "off"
        private set
    private var latest: Frame? = null
    private var lastAdProposal: Frame? = null
    private var target: CompletionGate.Context? = null
    /** Fingerprint keys of the target item; live captions change the raw identity but not most keys. */
    private var targetKeys: Set<Long> = emptySet()
    private var waitingUntil = 0L
    private var scrollSettlingUntil = 0L
    /** Arrival of an explicitly classified photo without playback progress. Never a video timer. */
    private var stillSince = 0L
    private const val STILL_ITEM_MS = 5_000L
    @Volatile var attempts = 0
        private set
    @Volatile var confirmedTransitions = 0
        private set
    var onChanged: () -> Unit = {}
    /** Operator test hook: fixed stage codes only, never item identity or source content. */
    var onDispatchDiagnostic: ((String) -> Unit)? = null
        set(value) { if (com.attentionstats.BuildConfig.DEBUG) field = value }

    /** Source support is evidence-dependent; numeric playback or an explicit photo is required. */
    @Suppress("UNUSED_PARAMETER")
    fun candidate(app: ReelApp, version: String): Boolean = true
    fun configure(value: Boolean, notice: Int) {
        require(!value || notice == 2)
        stop(if (value) "ready" else "off")
        latest = null
        lastAdProposal = null
        enabled = value
        if (!value) skipStandaloneAds = false
        if (value) noticeAccepted = true
        onChanged()
    }
    fun configureAds(value: Boolean, notice: Int) {
        require(!value || (enabled && notice == 2))
        if (skipStandaloneAds == value) return
        // Invalidate any queued proposal before applying a changed action choice.
        if (running) suspendActions("ad_choice_changed")
        skipStandaloneAds = value
        revision++; onChanged()
    }
    fun start(): Boolean {
        if (!enabled) return false
        if (waitingUntil > 0) onDispatchDiagnostic?.invoke("pending_reset_start")
        gate.reset(); target = null; waitingUntil = 0; scrollSettlingUntil = 0; stillSince = 0; running = true; revision++
        attempts = 0; confirmedTransitions = 0
        lastAdProposal = null
        latest?.takeIf(::ready)?.let {
            target = it.key(); targetKeys = it.itemKeys
            if (still(it)) stillSince = it.atMs
            target?.let { key -> seedVideo(key, it) }
        }
        reason = if (target == null) "waiting_for_playback" else if (stillSince > 0) "still_item" else "waiting_for_cycle"
        onChanged(); return true
    }
    /** HUD only starts or stops a run. Settings owns permission for both actions. */
    fun toggleRun(): Boolean {
        if (!enabled) return false
        if (running) stop() else start()
        return true
    }
    /** Suspend dispatch and invalidate queued gestures without changing the user's On choice. */
    fun suspendActions(why: String) {
        if (waitingUntil > 0) onDispatchDiagnostic?.invoke("pending_suspend_$why")
        val changed = target != null || waitingUntil != 0L || reason != why
        target = null; waitingUntil = 0; scrollSettlingUntil = 0; stillSince = 0; gate.reset()
        if (changed) { revision++; reason = why; onChanged() }
    }
    fun stop(why: String = "stopped") {
        if (waitingUntil > 0) onDispatchDiagnostic?.invoke("pending_stop_$why")
        val changed = running || reason != why
        running = false; target = null; waitingUntil = 0; scrollSettlingUntil = 0; stillSince = 0; gate.reset(); revision++; reason = why
        if (changed) onChanged()
    }
    fun clear() { stop("off"); enabled = false; noticeAccepted = false; skipStandaloneAds = false; latest = null; lastAdProposal = null; onChanged() }
    fun unavailable(reason: String) { latest = null; if (running) suspendActions(reason) }
    /** Missing transition data cannot confirm arrival, but need not cancel our already sent swipe. */
    fun transientUnavailable(why: String, app: ReelApp, epoch: Long) {
        latest = null
        if (enabled && running && target?.app == app.key && target?.epoch == epoch &&
            waitingUntil > 0 && SystemClock.elapsedRealtime() < waitingUntil) {
            onDispatchDiagnostic?.invoke("arrival_acquisition_gap")
            return
        }
        if (running) suspendActions(why)
    }
    fun expire(token: Long, now: Long) {
        if (current(token) && waitingUntil > 0 && now >= waitingUntil) suspendActions("next_page_unconfirmed")
    }
    private fun fresh(frame: Frame): Boolean = SystemClock.elapsedRealtime() - frame.atMs in 0..750
    private fun usable(frame: Frame): Boolean = frame.eligible && !frame.paused && frame.position?.let {
        it.isFinite() && it in 0.0..1.0
    } == true && fresh(frame)
    private fun still(frame: Frame): Boolean = frame.mediaKind == "photo" && frame.position == null
    private fun sameAd(a: Frame, b: Frame): Boolean = a.app == b.app && a.window == b.window && a.epoch == b.epoch &&
        (a.page == b.page || org.attentionstats.reels.EncounterTracker.overlap(a.itemKeys, b.itemKeys) >= .25)
    /** Facebook qualifies standalone Reels ads; other viewers qualify a page by its own exact ad badge. */
    private fun advert(frame: Frame): Boolean = skipStandaloneAds && frame.standaloneAd &&
        lastAdProposal?.let { sameAd(it, frame) } != true
    private fun ready(frame: Frame): Boolean = usable(frame) || (frame.eligible && (still(frame) || advert(frame)) && fresh(frame))
    fun manualInteraction(reason: String) {
        // Our swipe can deliver pager callbacks after the new page is first visible.
        // Suppress only that bounded scroll tail. Clicks, context changes and Stop
        // remain immediate; an actual different page still fails the frame fence.
        if (reason != "manual_scroll" || (waitingUntil == 0L && SystemClock.elapsedRealtime() >= scrollSettlingUntil)) {
            latest = null
            if (!running) return
            onDispatchDiagnostic?.invoke(reason)
            suspendActions(reason)
        }
    }
    fun frame(value: Frame, next: (Frame, Long) -> Unit) {
        latest = value
        if (!running) return
        val previous = target
        val raw = value.key()
        // A changing caption or subtitle is the same item; only a mostly different item is a new page.
        val continued = raw != null && previous != null && raw != previous && raw.app == previous.app &&
            raw.window == previous.window && raw.epoch == previous.epoch && sameItem(value.itemKeys, targetKeys)
        if (continued) targetKeys = value.itemKeys
        val key = if (continued) previous else raw
        if (previous == null) {
            if (!enabled || key == null || !ready(value)) { suspendActions("waiting_for_playback"); return }
            retarget(key, value)
            return
        }
        if (!enabled || !value.eligible || value.app.key != previous.app ||
            value.window != previous.window || value.epoch != previous.epoch) {
            onDispatchDiagnostic?.invoke(when {
                !enabled -> "frame_disabled"
                !value.eligible -> "frame_ineligible"
                value.app.key != previous.app -> "frame_source_changed"
                value.window != previous.window -> "frame_window_changed"
                else -> "frame_epoch_changed"
            })
            suspendActions("context_changed"); return
        }
        if (!fresh(value)) {
            val now = SystemClock.elapsedRealtime()
            // A slow acquisition during our swipe is not an arrival or a new action.
            // Keep waiting for a fresh page within the original deadline. Context,
            // consent and Stop still invalidate the token; future timestamps do too.
            if (waitingUntil > 0 && value.atMs <= now) {
                if (now >= waitingUntil) suspendActions("next_page_unconfirmed")
                else onDispatchDiagnostic?.invoke("arrival_stale_frame")
                return
            }
            onDispatchDiagnostic?.invoke("frame_stale")
            suspendActions("context_changed"); return
        }
        if (waitingUntil > 0) {
            if (value.atMs >= waitingUntil || SystemClock.elapsedRealtime() >= waitingUntil) { suspendActions("next_page_unconfirmed"); return }
            if (value.position != null && (!value.position.isFinite() || value.position !in 0.0..1.0)) {
                suspendActions("playback_unavailable"); return
            }
            if (key != null && key != previous) {
                // Dynamic ad CTAs can change the raw fingerprint before the pager has moved.
                // They neither confirm arrival nor authorize a second swipe of the same ad.
                if (lastAdProposal?.let { it.key() == previous && sameAd(it, value) } == true) return
                confirmedTransitions++
                onDispatchDiagnostic?.invoke("arrival_confirmed")
                if (!ready(value)) { suspendActions("playback_unavailable"); return }
                target = key; targetKeys = value.itemKeys; waitingUntil = 0; scrollSettlingUntil = value.atMs + 750
                // The page transition and readiness to scroll again are separate facts.
                // A photo or image ad has no progress: show it briefly, then move on.
                gate.reset()
                if (still(value)) { stillSince = value.atMs; reason = "still_item" } else { stillSince = 0; reason = "waiting_for_cycle" }
                seedVideo(key, value)
                onChanged()
            }
            return
        }
        if (key != null && key != previous) {
            if (ready(value)) retarget(key, value) else suspendActions("manual_page_change")
            return
        }
        if (key != null && advert(value)) {
            // A separately qualified ad page has no underlying reel to wait for. Never tap its CTA.
            // Let the preceding own swipe settle before another fresh, independently validated proposal.
            if (value.atMs < scrollSettlingUntil) return
            lastAdProposal = value.copy(itemKeys = value.itemKeys.toSet())
            onDispatchDiagnostic?.invoke("proposal_standalone_ad")
            attempts++; stillSince = 0
            waitingUntil = value.atMs + 2_500; reason = "advancing"; onChanged()
            next(value, revision)
            return
        }
        if (key != null && still(value)) {
            if (stillSince == 0L) stillSince = value.atMs
            if (value.atMs - stillSince >= STILL_ITEM_MS) {
                onDispatchDiagnostic?.invoke("proposal_photo")
                attempts++; stillSince = 0
                waitingUntil = value.atMs + 2_500; reason = "advancing"; onChanged()
                next(value, revision)
            }
            return
        }
        stillSince = 0
        if (key == null || value.position == null || !usable(value)) { suspendActions("playback_unavailable"); return }
        if (gate.sample(key, value.atMs, value.position, true, value.durationMs, value.resolutionMs)) {
            onDispatchDiagnostic?.invoke("proposal_video_end")
            attempts++
            waitingUntil = value.atMs + 2_500; reason = "advancing"; onChanged()
            next(value, revision)
        }
    }
    private fun retarget(key: CompletionGate.Context, value: Frame) {
        target = key; targetKeys = value.itemKeys; gate.reset(); stillSince = if (still(value)) value.atMs else 0
        reason = if (still(value)) "still_item" else "waiting_for_cycle"; revision++; onChanged()
        seedVideo(key, value)
    }

    private fun seedVideo(key: CompletionGate.Context, value: Frame) {
        if (usable(value)) value.position?.let { gate.sample(key, value.atMs, it, true, value.durationMs, value.resolutionMs) }
    }

    fun canDispatchVideo(expected: Frame, position: Double?, now: Long): Boolean {
        val proposed = expected.position ?: return false
        if (position == null || !position.isFinite() || position !in 0.0..1.0) return false
        if (proposed >= 0.999) return position >= 0.999
        val duration = expected.durationMs ?: return position in proposed..(proposed + 0.08)
        val advance = (position - proposed) * duration
        return advance >= 0 && advance <= (now - expected.atMs) * 1.5 + expected.resolutionMs + 100
    }
    /** Same item across label churn: at least two shared keys covering half of the smaller set. */
    fun sameItem(a: Set<Long>, b: Set<Long>): Boolean =
        a.count { it in b } >= 2 && org.attentionstats.reels.EncounterTracker.overlap(a, b) >= .5
    fun current(token: Long): Boolean = enabled && running && target != null && revision == token
    fun canStart(): Boolean = enabled && latest?.let {
        it.page != null && ready(it)
    } == true
    fun snapshot(versions: (ReelApp) -> String): String = JSONObject().put("contract", 2)
        .put("enabled", enabled).put("running", running).put("reason", reason)
        .put("skipStandaloneAds", skipStandaloneAds)
        .put("sessionOnly", true).put("sources", JSONArray(ReelApp.entries.map { app ->
            JSONObject().put("app", app.key).put("candidate", candidate(app, versions(app)))
        })).toString()
}
