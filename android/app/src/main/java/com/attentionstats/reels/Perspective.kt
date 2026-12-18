package com.attentionstats.reels

import java.util.Locale
import kotlin.math.floor

/** Shared, deterministic comparisons. These describe possibilities, never obligations. */
internal object Perspective {
    data class Line(val key: String, val text: String)
    // Books, landmarks and reading/swipe assumptions come from perspectives.json (see PerspectiveData).
    private val books = PerspectiveData.books
    private val landmarks = PerspectiveData.landmarks

    fun quantity(q: Double): String = when {
        q < .3 -> "a quarter of"
        q < .4 -> "a third of"
        q < .6 -> "half"
        q < .85 -> "three quarters of"
        q < 1.15 -> "1"
        q < 10 -> String.format(Locale.US, "%.1f", q).removeSuffix(".0")
        else -> String.format(Locale.US, "%,.0f", floor(q + .5))
    }

    private fun integer(n: Double): String = String.format(Locale.US, "%,.0f", n)

    private fun achievementQuantity(q: Double): String = if (q < 10) {
        String.format(Locale.US, "%.1f", floor(q * 10 + .5) / 10).removeSuffix(".0")
    } else integer(floor(q + .5))

    fun achievements(ms: Long, count: Int, seed: Long): List<Line> {
        if (ms < 300_000 || count <= 0) return emptyList()
        val minutes = ms / 60_000.0
        val book = if (minutes >= 30) books.lastOrNull { minutes / (it.second / PerspectiveData.WORDS_PER_MINUTE) >= .85 } else null
        val first = if (book != null) {
            val (title, words) = book
            val ratio = minutes / (words / PerspectiveData.WORDS_PER_MINUTE)
            Line("book", when {
                ratio < 1.15 -> "read all of $title"
                ratio < 3 -> "read $title ${achievementQuantity(ratio)} times"
                else -> "read ${integer(floor(ratio))} books the length of $title"
            })
        } else Line("pages", "read ${integer(floor(minutes * PerspectiveData.WORDS_PER_MINUTE / PerspectiveData.WORDS_PER_PAGE + .5))} pages")
        val candidates = mutableListOf<Line>()
        val km = minutes / 12
        if (km >= .5) candidates += Line("walk", "walked ${achievementQuantity(km)} km (about ${integer(floor(km * 1300 / 100 + .5) * 100)} steps)")
        val cycleKm = minutes / 3.75
        if (cycleKm >= 1) candidates += Line("cycle", "cycled ${achievementQuantity(cycleKm)} km")
        fun add(key: String, unitMinutes: Int, singular: String, plural: (String) -> String) {
            val n = minutes / unitMinutes
            if (n >= .85) candidates += Line(key, if (n < 1.15) singular else plural(achievementQuantity(n)))
        }
        add("run", 30, "run a full 5 km") { "run $it × 5 km" }
        add("workout", 20, "done a 20-minute workout") { "done $it 20-minute workouts" }
        add("language", 15, "taken a language lesson") { "taken $it language lessons" }
        add("course", 60, "finished an hour of an online course") { "finished $it hours of an online course" }
        add("meditate", 10, "meditated for 10 minutes") { "meditated $it times for 10 minutes" }
        add("instrument", 30, "practised an instrument for half an hour") { "practised an instrument $it times" }
        // Pages are already first when no book qualifies; never repeat or pair them with a book.
        val size = candidates.size
        val start = ((seed % size + size) % size).toInt()
        return (listOf(first) + candidates.drop(start) + candidates.take(start)).take(count)
    }

    fun distance(videos: Long): Line? {
        val metres = videos * PerspectiveData.SWIPE_METRES
        if (metres < 6) return null
        val landmark = landmarks.filter { metres >= .5 * it.metres }.maxByOrNull { it.metres } ?: return null
        val ratio = metres / landmark.metres
        val long = landmark.length
        val dimension = if (long) "length" else "height"
        val comparison = when {
            ratio >= 1.15 -> "${quantity(ratio)} times the $dimension of ${landmark.phrase}"
            ratio >= .85 -> if (landmark.key == "marathon") "a whole marathon"
                else "as ${if (long) "long" else "tall"} as ${landmark.phrase}"
            else -> "over half the $dimension of ${landmark.phrase}"
        }
        val travelled = if (metres >= 1_000) "${quantity(metres / 1_000)} km" else "${quantity(metres)} m"
        return Line(landmark.key, "$travelled of thumb scrolling today,\n$comparison")
    }
}
