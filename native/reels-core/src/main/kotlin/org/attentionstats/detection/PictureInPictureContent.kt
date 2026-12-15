package org.attentionstats.detection

import org.attentionstats.reels.ReelApp

/**
 * Structural reading of a source's picture-in-picture window (ADR-152). Uses view IDs only: a captured
 * YouTube 21.47 Shorts window keeps its Shorts player structure but exposes no item labels, so it can be
 * recognized as short video while individual items stay unidentifiable. Uncaptured sources return false.
 */
object PictureInPictureContent {
    private val youtubeShorts = setOf("reel_watch_fragment_root", "reel_recycler", "reel_watch_player")

    fun shortVideo(app: ReelApp, snapshot: ScreenSnapshot): Boolean = snapshot.complete && when (app) {
        ReelApp.YOUTUBE -> youtubeShorts.count { snapshot.withId(it).isNotEmpty() } >= 2
        else -> false
    }
}
