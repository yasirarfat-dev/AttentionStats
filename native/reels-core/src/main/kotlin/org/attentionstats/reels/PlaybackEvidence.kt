package org.attentionstats.reels

/**
 * Conservative playback evidence. A player clock (position/duration) is preferred. A progress fraction without a
 * duration credits wall time only while the fraction moves forward at a plausible rate (ADR-153). No movement,
 * seeks, gaps and missing signals add nothing; no signal at all means unknown, never wall-time watching.
 */
class PlaybackEvidence {
    data class Result(val confirmedMs: Long, val qualified: Boolean, val completed: Boolean)
    private var position: Long? = null
    private var duration: Long? = null
    private var positionAt = 0L
    private var sampledAt = 0L
    private var resolution = 0L
    private var tickObserved = false
    private var window = 0
    private var interaction = 0L
    private var confirmed = 0L
    private var continuousFromStart = false
    private var complete = false
    private var observed = false
    private var fraction: Double? = null
    private var fractionAt = 0L
    private var fractionMovedAt = 0L
    private var fractionTick = false
    fun interrupt() {
        position = null
        tickObserved = false
        continuousFromStart = false
        fraction = null
        fractionTick = false
    }
    fun reset() {
        interrupt()
        confirmed = 0; complete = false; observed = false
    }
    fun sample(atMs: Long, positionMs: Long?, durationMs: Long?, resolutionMs: Long = 0,
        windowId: Int = 0, interactionRevision: Long = 0, progress: Double? = null): Result? {
        if (window != windowId || interaction != interactionRevision) interrupt()
        window = windowId
        interaction = interactionRevision
        if (positionMs == null || durationMs == null || durationMs !in 1_000..3_600_000 || positionMs !in 0..durationMs) {
            if (progress != null && progress.isFinite() && progress in 0.0..1.0) return sampleFraction(atMs, progress)
            interrupt()
            return result()
        }
        if (fraction != null) interrupt()
        val before = position
        if (before == null || duration != durationMs || resolution != resolutionMs || atMs - sampledAt !in 1..2_500) {
            continuousFromStart = !observed && positionMs <= 1_000
            observed = true
            tickObserved = false
            position = positionMs; duration = durationMs; resolution = resolutionMs
            positionAt = atMs; sampledAt = atMs
            return result()
        }
        val sampleGap = atMs - sampledAt
        sampledAt = atMs
        val wall = atMs - positionAt
        val advance = positionMs - before
        val credited = if (resolutionMs > 0) {
            // Whole-second clocks often repeat between ticks. A first tick has unknown phase.
            if (advance == 0L && wall <= resolutionMs + sampleGap) return result()
            if (advance == resolutionMs && wall in resolutionMs / 2..(resolutionMs + sampleGap)) {
                if (tickObserved) resolutionMs else 0
            } else null
        } else if (advance in 1..(sampleGap + 100)) {
            minOf(advance, sampleGap)
        } else null
        if (credited != null) {
            confirmed = (confirmed + credited).coerceAtMost(86_400_000)
            if (continuousFromStart && positionMs >= durationMs - 500 && confirmed >= durationMs - 1_000) complete = true
        } else if (advance != 0L || wall > resolutionMs + sampleGap) {
            continuousFromStart = false
        }
        tickObserved = credited != null
        // Preserve the last movement timestamp through stationary samples so a long pause
        // can't lend time to the first tick after resuming.
        if (advance != 0L) positionAt = atMs
        position = positionMs
        return result()
    }

    /** Relative progress has no duration, so time comes from the wall clock between forward movements. */
    private fun sampleFraction(atMs: Long, value: Double): Result? {
        if (position != null) interrupt()
        val before = fraction
        if (before == null || atMs - fractionAt !in 1..MAX_GAP_MS) {
            continuousFromStart = !observed && value <= START_FRACTION
            observed = true
            fraction = value; fractionAt = atMs; fractionMovedAt = atMs; fractionTick = false
            return result()
        }
        val gap = atMs - fractionAt
        fractionAt = atMs
        fraction = value
        val advance = value - before
        when {
            advance > 0.0 -> {
                // A 1.5 s video at normal speed is the fastest plausible movement; faster is a seek.
                val plausible = advance <= gap / 1_500.0 + 0.02
                if (plausible) {
                    val since = atMs - fractionMovedAt
                    credit(if (fractionTick) minOf(since, MAX_TICK_MS) else minOf(gap, since, MAX_TICK_MS))
                    if (continuousFromStart && value >= END_FRACTION) complete = true
                } else continuousFromStart = false
                fractionTick = plausible
                fractionMovedAt = atMs
            }
            advance < 0.0 -> {
                // Short videos loop: a wrap from the end to the start after recent movement is a completed pass.
                val looped = before >= 0.85 && value <= START_FRACTION && fractionTick &&
                    atMs - fractionMovedAt <= MAX_TICK_MS + gap
                if (looped) {
                    credit(minOf(gap, MAX_TICK_MS))
                    if (continuousFromStart) complete = true
                    continuousFromStart = true
                } else continuousFromStart = false
                fractionTick = looped
                fractionMovedAt = atMs
            }
            atMs - fractionMovedAt > MAX_TICK_MS -> { fractionTick = false; continuousFromStart = false }
        }
        return result()
    }

    private fun credit(ms: Long) {
        if (ms > 0) confirmed = (confirmed + ms).coerceAtMost(86_400_000)
    }

    private companion object {
        const val MAX_GAP_MS = 2_500L
        const val MAX_TICK_MS = 2_000L
        const val START_FRACTION = 0.1
        const val END_FRACTION = 0.97
    }

    private fun result(): Result? = if (observed) Result(confirmed, confirmed >= 3_000, complete) else null
}
