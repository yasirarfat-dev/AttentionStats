package org.attentionstats.reels

/** Conservative playback evidence. No position/duration signal means unknown, never wall-time watching. */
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
    fun interrupt() {
        position = null
        tickObserved = false
        continuousFromStart = false
    }
    fun reset() {
        interrupt()
        confirmed = 0; complete = false; observed = false
    }
    fun sample(atMs: Long, positionMs: Long?, durationMs: Long?, resolutionMs: Long = 0,
        windowId: Int = 0, interactionRevision: Long = 0): Result? {
        if (window != windowId || interaction != interactionRevision) interrupt()
        window = windowId
        interaction = interactionRevision
        if (positionMs == null || durationMs == null || durationMs !in 1_000..3_600_000 || positionMs !in 0..durationMs) {
            interrupt()
            return result()
        }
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

    private fun result(): Result? = if (observed) Result(confirmed, confirmed >= 3_000, complete) else null
}
