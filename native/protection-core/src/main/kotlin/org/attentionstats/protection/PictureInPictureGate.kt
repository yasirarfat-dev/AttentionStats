package org.attentionstats.protection

/**
 * Picture-in-picture windows keep playing while another window is active (ADR-152). This gate keeps
 * package names, elapsed time and whether the last full-screen visit showed a short-video viewer.
 * It never sees screen content.
 */
class PictureInPictureGate(private val originWindowMs: Long = 4_000) {
    enum class Origin { SHORT_VIDEO, OTHER }

    data class Pinned(val packageName: String, val origin: Origin, val leftThroughCover: Boolean)

    private data class Visit(val shortVideo: Boolean, val at: Long)
    /** Last full-screen observation per package; a launcher in between does not change another app's record. */
    private val visits = HashMap<String, Visit>()
    private var lastAt = -1L
    private val pinned = LinkedHashMap<String, Origin>()
    private val leftThroughCover = HashSet<String>()

    /** The app that owned the active application window, and whether a short-video viewer was recognized there. */
    @Synchronized
    fun foreground(packageName: String?, shortVideo: Boolean, elapsed: Long) {
        require(elapsed >= 0)
        if (packageName == null) return
        if (elapsed < lastAt) clear()
        // Opening the app full screen again is a fresh visit; its own covers and pauses apply as usual.
        if (packageName !in pinned) {
            leftThroughCover.remove(packageName)
            visits[packageName] = Visit(shortVideo, elapsed)
        }
        lastAt = elapsed
    }

    /** The person chose to leave [packageName] from a cover (Go home, Open Attention Stats or leaving a break). */
    @Synchronized
    fun leftThroughCover(packageName: String) {
        leftThroughCover += packageName
    }

    /** Current picture-in-picture windows by package. A window keeps the origin it had when it first appeared. */
    @Synchronized
    fun observe(pipPackages: Set<String>, elapsed: Long): List<Pinned> {
        require(elapsed >= 0)
        if (elapsed < lastAt) clear()
        lastAt = elapsed
        pinned.keys.retainAll(pipPackages)
        for (packageName in pipPackages) if (packageName !in pinned) {
            val visit = visits[packageName]
            val recent = visit != null && elapsed - visit.at in 0..originWindowMs
            pinned[packageName] = if (recent && visit.shortVideo) Origin.SHORT_VIDEO else Origin.OTHER
        }
        return pinned.map { (packageName, origin) -> Pinned(packageName, origin, packageName in leftThroughCover) }
    }

    /** Lock or service restart: forget origins and departures; unknown windows are treated as ordinary video. */
    @Synchronized
    fun clear() {
        visits.clear()
        lastAt = -1
        pinned.clear()
        leftThroughCover.clear()
    }

    companion object {
        /**
         * Cover a pinned window when a whole-app rule applies, when the person left it through a cover, or when a
         * short-video rule applies to a window that came straight from a short-video viewer.
         */
        fun covers(pinned: Pinned, wholeAppBlocked: Boolean, shortVideoBlocked: Boolean): Boolean =
            wholeAppBlocked || pinned.leftThroughCover || (pinned.origin == Origin.SHORT_VIDEO && shortVideoBlocked)

        /** Short videos in a picture-in-picture window are read only when the source is allowed and nothing covers it. */
        fun readable(pinned: Pinned, sourceAllowed: Boolean, covered: Boolean): Boolean =
            sourceAllowed && !covered && pinned.origin == Origin.SHORT_VIDEO
    }
}
