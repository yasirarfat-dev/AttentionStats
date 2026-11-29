package com.attentionstats.autoscroll.domain

/** Memory-only decision. Time bounds freshness; elapsed time never causes scrolling. */
internal class CompletionGate {
    data class Context(val app: String, val window: Int, val page: Long, val epoch: Long)
    private var context: Context? = null
    private var lastAt = -1L
    private var lastPosition = 0.0
    private var lastMoveAt = -1L
    private var durationMs: Long? = null
    private var resolutionMs = 0L
    private var advances = 0
    private var firstAt = -1L
    private var firstPosition = 0.0
    /** Smallest observed forward step: the label/bar quantization (1 s on YouTube's spoken seek bar). */
    private var quantum = 0.0
    /** Equal consecutive samples between advances: evidence that the signal is quantized, not continuous. */
    private var plateaus = 0
    private var armed = false
    private var fired = false
    private var terminalSamples = 0

    fun reset() {
        context = null; lastAt = -1; lastMoveAt = -1; advances = 0; firstAt = -1
        armed = false; fired = false; terminalSamples = 0; quantum = 0.0; plateaus = 0
    }

    /** Only a separately qualified playback adapter may supply normalized positions. */
    fun sample(key: Context, atMs: Long, position: Double, eligible: Boolean,
        duration: Long? = null, resolution: Long = 0): Boolean {
        if (!eligible || atMs < 0 || !position.isFinite() || position !in 0.0..1.0) {
            reset(); return false
        }
        if (context != key || durationMs != duration || resolutionMs != resolution) {
            reset(); context = key; durationMs = duration; resolutionMs = resolution
        }
        if (fired) return false
        if (lastAt >= 0 && (atMs <= lastAt || atMs - lastAt > 1_500)) {
            reset(); context = key
        }
        val previous = lastPosition
        val hadPrevious = lastAt >= 0
        val gap = atMs - lastAt
        val sinceMove = atMs - lastMoveAt
        val progressMs = (position - previous) * (duration ?: 1)
        val minimumAdvances = if (duration == null) 8 else 2
        val minimumSpan = if (duration == null) 2_000 else maxOf(600, resolution)
        val paused = lastMoveAt >= 0 && sinceMove > maxOf(1_200, resolution + gap)
        val active = hadPrevious && armed && !paused && advances >= minimumAdvances && lastAt - firstAt >= minimumSpan
        val loop = active && previous >= 0.98 && position <= 0.05
        if (loop) { fired = true; return true }
        val nearEnd = previous >= 0.85 || (duration != null && (1 - previous) * duration <= resolution + gap)
        if (active && nearEnd && position < previous && (position <= 0.10 ||
                (duration != null && position * duration <= maxOf(gap, resolution).toDouble()))) {
            val rate = (previous - firstPosition) / (lastMoveAt - firstAt)
            val rounding = if (duration != null) resolution.toDouble() / duration
                else if (plateaus >= 2 && quantum <= 0.1) quantum else 0.0
            if (rate > 0 && rate.isFinite() && previous + rate * sinceMove + rounding >= 0.97) {
                fired = true; return true
            }
        }
        val jump = if (duration != null) {
            progressMs > maxOf(gap * 1.5 + 100, resolution + 1.0)
        } else {
            val rate = if (advances >= 2 && lastMoveAt > firstAt) (previous - firstPosition) / (lastMoveAt - firstAt) else 0.0
            position - previous > if (rate > 0) maxOf(quantum * 2.5, rate * sinceMove * 2.5) else 0.15
        }
        val interrupted = hadPrevious && (paused || position < previous || jump)
        if (interrupted) {
            reset(); context = key
        }
        // A non-looping player can stop at its quantized last step (Facebook: 999/1000).
        // Require observed playback advances before two terminal samples; a frozen/end-only
        // first frame, seek jump or paused partial position cannot establish completion.
        if (!armed && position < 0.999) { armed = true; firstAt = atMs; firstPosition = position; advances = 0 }
        if (armed && hadPrevious && !interrupted && position > previous) {
            advances++
            lastMoveAt = atMs
            quantum = if (quantum == 0.0) position - previous else minOf(quantum, position - previous)
        } else if (armed && hadPrevious && position == previous && advances > 0 && quantum > 0) plateaus++
        terminalSamples = if (armed && position >= 0.999 && advances >= minimumAdvances && atMs - firstAt >= minimumSpan)
            terminalSamples + 1 else 0
        if (terminalSamples >= 2) { fired = true; return true }
        lastPosition = position; lastAt = atMs
        return false
    }
}
