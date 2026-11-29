package com.attentionstats.qualification

import android.app.Instrumentation
import android.content.Intent
import android.os.SystemClock
import com.attentionstats.autoscroll.AutoScrollSession
import org.attentionstats.reels.ReelApp

/** Synthetic session decisions on ART. The callback counts proposals; it never dispatches input. */
internal object AutoScrollSafetyVerification {
    fun run(instrumentation: Instrumentation): Int {
        val context = instrumentation.targetContext
        context.startActivity(Intent(context, com.attentionstats.MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        SystemClock.sleep(2_000)
        var checks = 0
        var proposals = 0
        var observer: (() -> Unit)? = null
        var originalDiagnostic: ((String) -> Unit)? = null
        val diagnosticCodes = mutableSetOf<String>()
        var wasEnabled = false
        var hadNotice = false
        fun main(action: () -> Unit) {
            var failure: Throwable? = null
            instrumentation.runOnMainSync { try { action() } catch (caught: Throwable) { failure = caught } }
            failure?.let { throw it }
        }
        fun expect(value: Boolean) { check(value) { "auto-scroll safety ${checks + 1}; proposals=$proposals; attempts=${AutoScrollSession.attempts}; confirmed=${AutoScrollSession.confirmedTransitions}; reason=${AutoScrollSession.reason}; running=${AutoScrollSession.running}" }; checks++ }
        main {
            check(!AutoScrollSession.running) {
                "active convenience run preserved; stop it before isolated checks"
            }
            wasEnabled = AutoScrollSession.enabled
            hadNotice = AutoScrollSession.noticeAccepted
            observer = AutoScrollSession.onChanged
            originalDiagnostic = AutoScrollSession.onDispatchDiagnostic
            AutoScrollSession.onDispatchDiagnostic = { diagnosticCodes.add(it) }
            AutoScrollSession.onChanged = {}
        }
        fun feed(page: Long, position: Double?, kind: String = "unknown") = main {
            AutoScrollSession.frame(AutoScrollSession.Frame(ReelApp.INSTAGRAM, 1, page, 1,
                SystemClock.elapsedRealtime(), position, true, kind)) { _, _ -> proposals++ }
        }
        try {
            main {
                AutoScrollSession.configure(true, 2)
                AutoScrollSession.configureAds(true, 2)
                expect(AutoScrollSession.toggleRun() && AutoScrollSession.running)
                expect(AutoScrollSession.toggleRun() && !AutoScrollSession.running)
                expect(AutoScrollSession.enabled && AutoScrollSession.skipStandaloneAds)
                AutoScrollSession.configure(false, 2)
                expect(!AutoScrollSession.toggleRun() && !AutoScrollSession.enabled && !AutoScrollSession.running)
            }
            val key = com.attentionstats.autoscroll.domain.CompletionGate.Context("synthetic", 1, 1, 1)
            fun decisions(values: List<Double>, gapAt: Int = -1): List<Boolean> {
                val gate = com.attentionstats.autoscroll.domain.CompletionGate()
                return values.mapIndexed { index, value ->
                    gate.sample(key, 1_000L + index * 400L + if (index >= gapAt && gapAt >= 0) 2_000 else 0, value, true)
                }
            }
            val middleToEnd = (4..9).flatMap { listOf(it / 10.0, it / 10.0 + .05) } + listOf(.999, .999, .999)
            val terminal = decisions(middleToEnd)
            expect(terminal.count { it } == 1)
            expect(!terminal[terminal.lastIndex - 2] && terminal[terminal.lastIndex - 1] && !terminal.last())
            expect(decisions(List(20) { .999 }).none { it })
            expect(decisions(List(20) { .5 }).none { it })
            expect(decisions((0..9).map { it / 10.0 } + List(10) { .98 }).none { it })
            expect(decisions((0..5).map { it / 10.0 } + List(10) { .999 }).none { it })
            expect(decisions(middleToEnd, middleToEnd.lastIndex - 1).none { it })
            expect(decisions(listOf(Double.NaN) + List(10) { .999 }).none { it })
            expect(decisions(listOf(-.1, 1.1) + List(10) { .999 }).none { it })
            main { AutoScrollSession.configure(true, 2); expect(AutoScrollSession.start()) }
            feed(1, 0.0)
            for (step in 1..10) { SystemClock.sleep(250); feed(1, step / 10.0) }
            SystemClock.sleep(250); feed(1, 0.0)
            main { expect(proposals == 1) }
            main {
                val pending = AutoScrollSession.revision
                AutoScrollSession.transientUnavailable("synthetic_missing_root", ReelApp.INSTAGRAM, 1)
                expect(AutoScrollSession.current(pending))
                expect(AutoScrollSession.reason == "advancing")
                expect(!AutoScrollSession.canStart())
                diagnosticCodes.clear()
                AutoScrollSession.manualInteraction("manual_scroll")
                expect(AutoScrollSession.current(pending) && "manual_scroll" !in diagnosticCodes)
                for (page in listOf(1L, 2L)) {
                    AutoScrollSession.frame(AutoScrollSession.Frame(ReelApp.INSTAGRAM, 1, page, 1,
                        SystemClock.elapsedRealtime() - 1_000, .2, true)) { _, _ -> proposals++ }
                    expect(AutoScrollSession.current(pending) && AutoScrollSession.reason == "advancing")
                    expect(AutoScrollSession.confirmedTransitions == 0 && proposals == 1)
                }
                AutoScrollSession.transientUnavailable("hud_snapshot_missing", ReelApp.INSTAGRAM, 1)
                expect(AutoScrollSession.current(pending) && AutoScrollSession.reason == "advancing")
            }
            feed(2, null) // A new viewer with no numeric progress is not known to be a photo.
            main { expect(AutoScrollSession.confirmedTransitions == 1) }
            SystemClock.sleep(5_100); feed(2, null)
            main { expect(proposals == 1) } // Missing video progress must never become a five-second timer.
            main { AutoScrollSession.stop(); expect(!AutoScrollSession.running) }
            feed(2, 0.0)
            main { expect(proposals == 1) }

            // Starting on a known photo works even without a previous video transition.
            main { proposals = 0; AutoScrollSession.configure(true, 2); expect(AutoScrollSession.start()) }
            feed(3, null, "photo")
            main { expect(AutoScrollSession.reason == "still_item") }
            SystemClock.sleep(2_000); feed(3, null, "photo")
            main { expect(proposals == 0) }
            SystemClock.sleep(3_100); feed(3, null, "photo")
            main { expect(proposals == 1) }
            var token = 0L
            main { token = AutoScrollSession.revision; expect(AutoScrollSession.current(token)) }
            main {
                AutoScrollSession.transientUnavailable("synthetic_incomplete_layout", ReelApp.INSTAGRAM, 1)
                expect(AutoScrollSession.current(token))
                AutoScrollSession.frame(AutoScrollSession.Frame(ReelApp.INSTAGRAM, 1, 4, 1,
                    SystemClock.elapsedRealtime() - 1_000, .2, true)) { _, _ -> proposals++ }
                expect(AutoScrollSession.current(token) && AutoScrollSession.confirmedTransitions == 0)
                AutoScrollSession.expire(token, SystemClock.elapsedRealtime() + 2_500)
                expect(!AutoScrollSession.current(token))
                expect(AutoScrollSession.reason == "next_page_unconfirmed")
                expect(AutoScrollSession.running)
            }
            feed(4, null, "photo")
            SystemClock.sleep(5_100); feed(4, null, "video")
            main { expect(proposals == 1) } // A lost/reclassified photo cannot skip a video.
            main { AutoScrollSession.stop(); expect(!AutoScrollSession.current(token)) }
            feed(4, null, "photo")
            main { expect(proposals == 1) }

            // Starting from the last fresh photo also works; interruption restarts its dwell.
            main { proposals = 0; AutoScrollSession.configure(true, 2) }
            feed(5, null, "photo")
            main { expect(AutoScrollSession.canStart()); expect(AutoScrollSession.start()) }
            SystemClock.sleep(3_000)
            main { AutoScrollSession.suspendActions("manual_scroll") }
            feed(5, null, "photo")
            SystemClock.sleep(2_200); feed(5, null, "photo")
            main { expect(proposals == 0) }
            main { AutoScrollSession.stop() }
            SystemClock.sleep(3_000); feed(5, null, "photo")
            main { expect(proposals == 0) }
            // Acquisition gaps must never carry confirmation across a source or privacy epoch.
            for ((app, epoch) in listOf(ReelApp.TIKTOK to 1L, ReelApp.INSTAGRAM to 2L)) {
                main { AutoScrollSession.configure(true, 2); AutoScrollSession.start() }
                feed(6, null, "photo")
                SystemClock.sleep(5_100); feed(6, null, "photo")
                main {
                    val pending = AutoScrollSession.revision
                    expect(AutoScrollSession.current(pending))
                    AutoScrollSession.transientUnavailable("synthetic_changed_context", app, epoch)
                    expect(!AutoScrollSession.current(pending))
                    expect(AutoScrollSession.running)
                    AutoScrollSession.stop()
                }
            }
            // Pending proposal cancellation: a late arrival/deadline cannot revive its old token.
            // This exercises session fences, not a platform gesture already in flight.
            for (boundary in listOf("stop", "click", "locked", "service_destroyed")) {
                main { proposals = 0; AutoScrollSession.configure(true, 2); AutoScrollSession.start() }
                feed(10, null, "photo")
                SystemClock.sleep(5_100); feed(10, null, "photo")
                main {
                    val pending = AutoScrollSession.revision
                    expect(proposals == 1 && AutoScrollSession.current(pending))
                    when (boundary) {
                        "stop" -> AutoScrollSession.stop()
                        "click" -> AutoScrollSession.manualInteraction("manual_click")
                        "locked" -> AutoScrollSession.unavailable("locked")
                        else -> AutoScrollSession.clear()
                    }
                    if (boundary == "click") expect("manual_click" in diagnosticCodes)
                    expect(!AutoScrollSession.current(pending))
                    AutoScrollSession.expire(pending, SystemClock.elapsedRealtime() + 3_000)
                    AutoScrollSession.frame(AutoScrollSession.Frame(ReelApp.INSTAGRAM, 1, 11, 1,
                        SystemClock.elapsedRealtime(), 0.0, true)) { _, _ -> proposals++ }
                    expect(AutoScrollSession.confirmedTransitions == 0 && proposals == 1)
                    expect(!AutoScrollSession.current(pending))
                    if (boundary in listOf("stop", "service_destroyed")) expect(!AutoScrollSession.running)
                    AutoScrollSession.stop()
                }
            }
            main {
                AutoScrollSession.configure(true, 2); AutoScrollSession.start()
                diagnosticCodes.clear()
                AutoScrollSession.manualInteraction("manual_scroll")
                expect("manual_scroll" in diagnosticCodes && AutoScrollSession.reason == "manual_scroll" && AutoScrollSession.running)
                AutoScrollSession.stop()
            }
            // Separate full-page ads can advance without numeric playback, but only with
            // the source-qualified marker and the same fresh context/one-shot fences.
            fun adFrame(marked: Boolean = true, app: ReelApp = ReelApp.FACEBOOK,
                eligible: Boolean = true, at: Long = SystemClock.elapsedRealtime(), page: Long = 700) =
                AutoScrollSession.Frame(app, 1, page, 1, at, null, eligible, "unknown", marked)
            main {
                AutoScrollSession.stop()
                expect(runCatching { AutoScrollSession.configure(true, 1) }.isFailure)
                // Old samples cannot erase pending arrival, cross context fences, or
                // extend its deadline. Future samples remain invalid in every state.
                val old = adFrame().copy(atMs = SystemClock.elapsedRealtime() - 1_000)
                for (unsafe in listOf(old.copy(app = ReelApp.TIKTOK), old.copy(window = 2),
                    old.copy(epoch = 2), old.copy(eligible = false),
                    old.copy(atMs = SystemClock.elapsedRealtime() + 60_000))) {
                    proposals = 0; AutoScrollSession.configure(true, 2)
                    AutoScrollSession.configureAds(true, 2); AutoScrollSession.start()
                    AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                    AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                    val pending = AutoScrollSession.revision
                    expect(proposals == 1 && AutoScrollSession.current(pending))
                    AutoScrollSession.frame(unsafe) { _, _ -> proposals++ }
                    expect(!AutoScrollSession.current(pending) && AutoScrollSession.confirmedTransitions == 0 && proposals == 1)
                }
                AutoScrollSession.configure(false, 2)
                proposals = 0; AutoScrollSession.configure(true, 2); AutoScrollSession.start()
                expect(!AutoScrollSession.skipStandaloneAds)
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                expect(proposals == 0)
                AutoScrollSession.configureAds(true, 2)
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                expect(proposals == 1 && AutoScrollSession.attempts == 1)
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                expect(proposals == 1)
                AutoScrollSession.frame(adFrame(marked = false, page = 701)) { _, _ -> proposals++ }
                expect(AutoScrollSession.confirmedTransitions == 1 && proposals == 1)
                AutoScrollSession.stop()
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                expect(proposals == 1)
                for (unsafe in listOf(adFrame(marked = false), adFrame(app = ReelApp.YOUTUBE),
                    adFrame(eligible = false), adFrame(at = SystemClock.elapsedRealtime() - 1_000))) {
                    proposals = 0; AutoScrollSession.configure(true, 2); AutoScrollSession.start()
                    AutoScrollSession.frame(unsafe) { _, _ -> proposals++ }
                    AutoScrollSession.frame(unsafe) { _, _ -> proposals++ }
                    expect(proposals == 0)
                }
                proposals = 0; AutoScrollSession.configure(true, 2); AutoScrollSession.start()
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                AutoScrollSession.frame(adFrame(marked = false)) { _, _ -> proposals++ }
                expect(proposals == 0)
                AutoScrollSession.configure(true, 2); AutoScrollSession.start()
                AutoScrollSession.configureAds(true, 2)
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                AutoScrollSession.frame(adFrame()) { _, _ -> proposals++ }
                val pendingAd = AutoScrollSession.revision
                AutoScrollSession.configureAds(false, 2)
                expect(!AutoScrollSession.current(pendingAd) && !AutoScrollSession.skipStandaloneAds)
                AutoScrollSession.configure(false, 2)
                expect(!AutoScrollSession.skipStandaloneAds && !AutoScrollSession.running)
                expect(runCatching { AutoScrollSession.configureAds(true, 2) }.isFailure)
                proposals = 0; AutoScrollSession.configure(true, 2); AutoScrollSession.configureAds(true, 2); AutoScrollSession.start()
                val adOrigin = adFrame().copy(itemKeys = setOf(1, 2, 3))
                AutoScrollSession.frame(adOrigin) { _, _ -> proposals++ }
                AutoScrollSession.frame(adOrigin) { _, _ -> proposals++ }
                val changedCta = adFrame(page = 701).copy(itemKeys = setOf(1, 2, 3, 4))
                AutoScrollSession.frame(changedCta) { _, _ -> proposals++ }
                expect(proposals == 1 && AutoScrollSession.confirmedTransitions == 0)
                AutoScrollSession.suspendActions("synthetic_ad_gap")
                AutoScrollSession.frame(changedCta) { _, _ -> proposals++ }
                AutoScrollSession.frame(changedCta) { _, _ -> proposals++ }
                expect(proposals == 1)
                val differentAd = adFrame(page = 702).copy(itemKeys = setOf(10, 11, 12))
                AutoScrollSession.frame(differentAd) { _, _ -> proposals++ }
                AutoScrollSession.frame(differentAd) { _, _ -> proposals++ }
                expect(proposals == 2)
            }
        } finally {
            main {
                AutoScrollSession.clear()
                if (hadNotice || wasEnabled) {
                    AutoScrollSession.configure(true, 2)
                    if (!wasEnabled) AutoScrollSession.configure(false, 2)
                }
                AutoScrollSession.onChanged = checkNotNull(observer)
                AutoScrollSession.onDispatchDiagnostic = originalDiagnostic
            }
        }
        return checks
    }
}
