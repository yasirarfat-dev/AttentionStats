package com.attentionstats.diary

import android.app.AppOpsManager
import android.app.ActivityManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Process
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import android.os.UserManager
import androidx.room3.withWriteTransaction
import com.attentionstats.storage.AppUsageEvent
import com.attentionstats.storage.CoverageInterval
import com.attentionstats.storage.ConsentRecord
import com.attentionstats.storage.DiaryConfiguration
import com.attentionstats.storage.HistoryStore
import com.attentionstats.storage.ReelsTimer
import org.attentionstats.reels.CounterSignal
import org.attentionstats.reels.ReelApp
import org.attentionstats.reels.Surface
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.time.Instant
import java.time.ZoneId
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong

internal class DiaryInterrupted : RuntimeException()

/** Invoked only on the history coordinator's serialized IO queue; no parallel writer. */
internal class DiaryEngine(private val context: Context, private val installationTime: () -> Long = {
    @Suppress("DEPRECATION")
    context.packageManager.getPackageInfo(context.packageName, 0).firstInstallTime
}) {
    /** Apps whose short-video viewer is blocked, with their daily limit (0 = always blocked). */
    @Volatile var blockLimits: Map<ReelApp, Int> = emptyMap()
        private set
    val blockedApps: Set<ReelApp> get() = blockLimits.keys
    @Volatile var budget = org.attentionstats.protection.DailyVideoBudget()
        private set
    @Volatile var breakSeconds = 3
        private set
    @Volatile var includeRecognizedAds = true
        private set
    @Volatile var measurePlayback = false
        private set
    @Volatile var countPhotos = true
        private set
    suspend fun loadChoices(history: HistoryStore) {
        blockLimits = history.database.data().blockers().filter { it.enabled }
            .mapNotNull { config -> ReelApp.byKey(config.appId)?.let { it to config.dailyLimit } }.toMap()
        val config = checkNotNull(history.database.data().diary())
        includeRecognizedAds = config.includeRecognizedAds
        measurePlayback = config.measurePlayback
        countPhotos = config.countPhotos
        breakSeconds = config.breakSeconds
        budget = org.attentionstats.protection.DailyVideoBudget(config.budgetEnabled, config.budgetCount)
    }
    val fence = AtomicLong()
    /**
     * Rows of finished days, which no later observation can change. Only erase, restore, import and
     * diary settings change them, and those call [forgetDays]. Memory only; rebuilt after process start.
     */
    private val dayRows = java.util.concurrent.ConcurrentHashMap<String, JSONObject>()
    private val dayGeneration = AtomicLong()
    /** App time, video-app time and launches per settled day for range summaries; -1 means unknown. */
    private val dayUsage = java.util.concurrent.ConcurrentHashMap<String, LongArray>()
    fun forgetDays() { dayGeneration.incrementAndGet(); dayRows.clear(); dayUsage.clear() }
    @Volatile var reminder: Reminder? = null
        private set
    /** 0..1 progress toward the next mindful break, or -1 when breaks are off. Drives the HUD ring. */
    @Volatile var breakProgress = -1f
        private set
    data class Reminder(val app: ReelApp, val count: Int, val durationMs: Long, val reason: String)
    private data class Sample(val app: ReelApp, val route: String, val window: Int, val wall: Long, val elapsed: Long)
    private var sample: Sample? = null
    private var timer: ReelsTimer? = null
    private var sessionApp: ReelApp? = null
    private var sessionCount = 0
    private var sessionDuration = 0L
    private var lastQueryElapsed = 0L
    /** Last time a short-video surface was on screen; a long gap starts a new run toward the next break. */
    private var lastEligibleElapsed = 0L
    var usageStatus = "disabled"
        private set

    @Suppress("DEPRECATION") // checkOpNoThrow is available on all supported APIs.
    fun usageGranted(): Boolean = context.getSystemService(AppOpsManager::class.java)
        .checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName) == AppOpsManager.MODE_ALLOWED

    fun resetLive() { sample = null; timer = null; sessionApp = null; lastEligibleElapsed = 0L; dismiss() }
    fun pauseSurface() { sample = null; timer = null }
    fun dismiss() { reminder = null; sessionCount = 0; sessionDuration = 0; if (breakProgress > 0) breakProgress = 0f }

    suspend fun configure(history: HistoryStore, action: String, enabled: Boolean, count: Int, minutes: Int,
        expected: Long): Boolean {
        val dao = history.database.data()
        val config = checkNotNull(dao.diary())
        if (config.revision != expected) return false
        val now = System.currentTimeMillis()
        history.database.withWriteTransaction {
            val next = when (action) {
                "usage" -> {
                    dao.insertConsent(ConsentRecord(UUID.randomUUID().toString(), "usage.apps", 1,
                        if (enabled) "allow" else "withdraw", now, Math.addExact(checkNotNull(dao.metadata()).configurationRevision, 1)))
                    // Close the old epoch before disabling/restarting; no OS history before this decision.
                    if (config.usageEnabled) dao.insertUsage(listOf(boundary(config.usageEpoch, now)))
                    config.copy(usageEnabled = enabled, usageEpoch = UUID.randomUUID().toString(),
                        effectiveAtMs = now, queryThroughMs = now, grantLost = false)
                }
                "reminder" -> config.copy(reminderEnabled = enabled, reminderCount = count, reminderMinutes = minutes)
                "budget" -> {
                    org.attentionstats.protection.DailyVideoBudget(enabled, count)
                    config.copy(budgetEnabled = enabled, budgetCount = count)
                }
                "onboarding" -> config.copy(onboardingSeen = true)
                "ads" -> config.copy(includeRecognizedAds = enabled)
                "playback", "photos" -> {
                    dao.insertConsent(ConsentRecord(UUID.randomUUID().toString(), "metric.$action", 1,
                        if (enabled) "allow" else "withdraw", now, Math.addExact(checkNotNull(dao.metadata()).configurationRevision, 1)))
                    if (action == "playback") config.copy(measurePlayback = enabled) else config.copy(countPhotos = enabled)
                }
                "break" -> config.copy(breakSeconds = count.coerceIn(0, 60))
                else -> {
                    require(action.startsWith("block."))
                    val app = checkNotNull(ReelApp.byKey(action.removePrefix("block.")))
                    dao.putBlocker(com.attentionstats.storage.ReelsBlockConfiguration(app.key, enabled,
                        if (count >= 1000) 0 else count))
                    dao.insertConsent(ConsentRecord(UUID.randomUUID().toString(), "protect.${app.sourceId}", 1,
                        if (enabled) "allow" else "withdraw", now, Math.addExact(checkNotNull(dao.metadata()).configurationRevision, 1)))
                    config
                }
            }
            dao.putDiary(next.copy(revision = Math.addExact(config.revision, 1)))
            dao.advanceConfigurationRevision()
        }
        resetLive()
        loadChoices(history)
        lastQueryElapsed = 0
        return true
    }

    private fun boundary(epoch: String, now: Long) = AppUsageEvent("boundary:$epoch:$now", epoch, "", now, -1)

    suspend fun collect(history: HistoryStore, capturedFence: Long) {
        fun checkFence() { if (capturedFence != fence.get()) throw DiaryInterrupted() }
        checkFence()
        val dao = history.database.data()
        var config = checkNotNull(dao.diary())
        if (!config.usageEnabled) { usageStatus = "disabled"; return }
        val now = System.currentTimeMillis()
        if (!usageGranted() || !context.getSystemService(UserManager::class.java).isUserUnlocked) {
            usageStatus = "permission_needed"
            if (!config.grantLost) history.database.withWriteTransaction {
                checkFence()
                dao.insertUsage(listOf(boundary(config.usageEpoch, config.queryThroughMs)))
                dao.insertCoverage(CoverageInterval(UUID.randomUUID().toString(), "usage.apps",
                    config.queryThroughMs, now, "unknown", "observed_access_gap", config.revision))
                dao.putDiary(config.copy(grantLost = true, queryThroughMs = now))
                dao.advanceRevision()
                checkFence()
            }
            return
        }
        if (config.grantLost || config.queryThroughMs > now) {
            // Resume from a fresh consent epoch; never backfill an observed grant-loss/clock gap.
            config = config.copy(usageEpoch = UUID.randomUUID().toString(), effectiveAtMs = now,
                queryThroughMs = now, grantLost = false)
            history.database.withWriteTransaction { checkFence(); dao.putDiary(config); dao.advanceRevision(); checkFence() }
        }
        val elapsed = SystemClock.elapsedRealtime()
        if (lastQueryElapsed != 0L && elapsed - lastQueryElapsed < 10_000) return
        lastQueryElapsed = elapsed
        var start = maxOf(config.effectiveAtMs, config.queryThroughMs - 300_000, now - 7 * 86_400_000L)
        var retentionGap = start > config.queryThroughMs
        val manager = context.getSystemService(UsageStatsManager::class.java)
        val digest = MessageDigest.getInstance("SHA-256")
        val alphabet = "0123456789abcdef"
        var slices = 0
        while (start < now && slices++ < 28) {
            val end = minOf(now, start + 21_600_000L)
            val result = manager.queryEvents(start, end) ?: run { usageStatus = "unavailable"; return }
            val values = mutableListOf<AppUsageEvent>()
            val event = UsageEvents.Event()
            var scanned = 0
            while (result.hasNextEvent()) {
                if (++scanned > 20_000) { usageStatus = "dense_history"; return } // No partial slice commit.
                if (scanned % 256 == 0) checkFence()
                result.getNextEvent(event)
                if (event.eventType !in setOf(1, 2, 15, 16, 17, 18, 23, 26, 27) || event.timeStamp !in start until end) continue
                val app = if (event.eventType in setOf(1, 2, 23)) event.packageName ?: continue else ""
                if (app.length > 256) continue
                val key = "${config.usageEpoch}|${event.timeStamp}|${event.eventType}|$app"
                val bytes = digest.digest(key.toByteArray())
                val id = CharArray(64) { index ->
                    val value = bytes[index / 2].toInt() and 255
                    alphabet[if (index % 2 == 0) value ushr 4 else value and 15]
                }.concatToString()
                values.add(AppUsageEvent(id, config.usageEpoch, app, event.timeStamp, event.eventType))
            }
            if (capturedFence != fence.get() || !usageGranted()) throw DiaryInterrupted()
            history.database.withWriteTransaction {
                if (capturedFence != fence.get() || !usageGranted()) throw DiaryInterrupted()
                if (retentionGap) {
                    dao.insertUsage(listOf(boundary(config.usageEpoch, config.queryThroughMs)))
                    dao.insertCoverage(CoverageInterval(UUID.randomUUID().toString(), "usage.apps",
                        config.queryThroughMs, start, "unknown", "outside_recovery_window", config.revision))
                }
                dao.insertUsage(values)
                config = config.copy(queryThroughMs = end)
                dao.putDiary(config)
                dao.advanceRevision()
                if (capturedFence != fence.get() || !usageGranted()) throw DiaryInterrupted()
            }
            start = end
            retentionGap = false
        }
        usageStatus = "partial" // Successful queries do not prove complete OS coverage.
    }

    suspend fun observe(history: HistoryStore, app: ReelApp, signal: CounterSignal, wall: Long, counted: Boolean,
        permitted: () -> Boolean = { true }) {
        if (!permitted()) { resetLive(); return }
        val eligible = signal.surface == Surface.REELS
        if (!eligible) { sample = null; timer = null; return }
        // A "stretch" ends after a real pause away from short videos (screen still unlocked).
        if (lastEligibleElapsed != 0L && signal.elapsedMs - lastEligibleElapsed > RUN_GAP_MS && reminder == null) {
            sessionCount = 0; sessionDuration = 0; if (breakProgress > 0) breakProgress = 0f
        }
        lastEligibleElapsed = signal.elapsedMs
        if (sessionApp != app) {
            pauseSurface(); sessionApp = app
            reminder = reminder?.copy(app = app)
        }
        val previous = sample
        val next = Sample(app, signal.route.key, signal.windowId, wall, signal.elapsedMs)
        var delta = 0L
        if (previous != null && previous.app == app && previous.route == next.route && previous.window == next.window) {
            val elapsed = next.elapsed - previous.elapsed
            val wallDelta = wall - previous.wall
            if (elapsed in 1..2_000 && wallDelta > 0 && kotlin.math.abs(wallDelta - elapsed) <= 250) {
                delta = elapsed
                val current = timer?.takeIf { it.endMs == previous.wall }
                timer = if (current != null) current.copy(endMs = wall, durationMs = current.durationMs + elapsed)
                    else ReelsTimer(UUID.randomUUID().toString(), app.key, next.route, previous.wall, wall, elapsed)
                history.database.withWriteTransaction {
                    if (!permitted()) throw DiaryInterrupted()
                    val stretch = checkNotNull(timer)
                    if (history.database.data().extendTimer(stretch.id, stretch.endMs, stretch.durationMs) == 0)
                        history.database.data().insertTimer(stretch)
                    history.database.data().advanceRevision()
                    if (!permitted()) throw DiaryInterrupted()
                }
            } else timer = null
        } else timer = null
        sample = next
        val config = checkNotNull(history.database.data().diary())
        if (!config.reminderEnabled) { dismiss(); breakProgress = -1f; return }
        if (counted && (includeRecognizedAds || signal.category != org.attentionstats.reels.PageCategory.AD)) sessionCount++
        sessionDuration += delta
        breakProgress = maxOf(sessionCount.toFloat() / maxOf(1, config.reminderCount),
            sessionDuration.toFloat() / maxOf(1L, config.reminderMinutes * 60_000L)).coerceIn(0f, 1f)
        if (reminder == null && (sessionCount >= config.reminderCount || sessionDuration >= config.reminderMinutes * 60_000L)) {
            reminder = Reminder(app, sessionCount, sessionDuration, if (sessionCount >= config.reminderCount) "count" else "time")
        }
    }

    suspend fun snapshot(history: HistoryStore, days: Int, capturedFence: Long = fence.get(),
        blockingAvailable: (ReelApp) -> Boolean = { false }, endDay: java.time.LocalDate? = null,
        collectFirst: Boolean = true): String {
        if (collectFirst) collect(history, capturedFence)
        val dao = history.database.data()
        val config = checkNotNull(dao.diary())
        loadChoices(history)
        val zone = ZoneId.systemDefault()
        val today = Instant.now().atZone(zone).toLocalDate()
        val last = endDay ?: today
        require(!last.isAfter(today) && days in 1..31)
        val first = last.minusDays(days - 1L)
        val clockNow = System.currentTimeMillis()
        val now = minOf(clockNow, last.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli())
        // A finished day is final once its usage pairing window (6 h past midnight) has been collected.
        val generation = dayGeneration.get()
        val settled = minOf(clockNow, config.queryThroughMs.takeIf { config.usageEnabled && !config.grantLost } ?: clockNow)
        fun dayKey(day: java.time.LocalDate) = "$generation|${zone.id}|$day|${config.includeRecognizedAds}"
        fun final(day: java.time.LocalDate) = day.isBefore(today) &&
            day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli() + 21_600_000 <= settled
        val firstOpen = (0 until days).map { first.plusDays(it.toLong()) }.firstOrNull { dayRows[dayKey(it)] == null } ?: last.plusDays(1)
        // Only days not already summarized need their usage events; the rest come from memory.
        val start = (if (firstOpen.isAfter(last)) last else firstOpen).atStartOfDay(zone).toInstant().toEpochMilli()
        // Historical page tails need the same bounded pairing context as their starts.
        // A pause just after midnight can confirm time before the page boundary.
        val eventEnd = minOf(clockNow, now + 21_600_000)
        val needed = !firstOpen.isAfter(last)
        val events = if (needed) dao.usageEvents(start - 21_600_000, eventEnd) else emptyList()
        val timers = if (needed) dao.timers(start, now) else emptyList()
        val bounded = events.size <= 100_000 && timers.size <= 100_000
        val timeline = if (bounded) events.map { UsageTimeline.Event(it.epoch, it.packageName, it.atMs, it.kind) } else emptyList()
        val through = minOf(eventEnd, config.queryThroughMs.takeIf { config.usageEnabled && !config.grantLost } ?: eventEnd)
        val intervals = UsageTimeline.reduce(timeline, through)
        val entries = UsageTimeline.entries(timeline, through)
        val labels = mutableMapOf<String, String>()
        val rows = JSONArray()
        for (index in 0 until days) {
            val day = first.plusDays(index.toLong())
            val cached = dayRows[dayKey(day)]
            if (cached != null) { rows.put(cached); continue }
            val from = day.atStartOfDay(zone).toInstant().toEpochMilli()
            val until = minOf(now, day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli())
            val appTimes = intervals.filter { it.start < until && it.end > from }.groupBy { it.app }
                .mapValues { (_, values) -> values.sumOf { minOf(it.end, until) - maxOf(it.start, from) } }
            val opens = entries.filter { it.at >= from && it.at < until }.groupingBy { it.app }.eachCount()
            val reelTimes = if (bounded) timers.filter { it.startMs < until && it.endMs > from }.groupBy { it.appId }
                .mapValues { (_, values) -> values.sumOf {
                    val overlap = minOf(it.endMs, until) - maxOf(it.startMs, from)
                    if (it.endMs <= it.startMs) 0L else (it.durationMs.toDouble() * overlap / (it.endMs - it.startMs)).toLong()
                } } else emptyMap()
            val counts = dao.reelsCounts(from, until).associate { it.appId to it.count }
            val primaryPhotos = dao.categoryTotalsByApp(from, until, "photo").associate { it.appId to it.count }
            val photos = dao.photoTotals(from, until).associate { it.appId to it.count }
            val videos = dao.videoTotals(from, until).associate { it.appId to it.count }
            val playback = dao.playbackTotals(from, until, config.includeRecognizedAds).associateBy { it.appId }
            val revisits = dao.revisitCounts(from, until).associate { it.appId to it.count }
            val packages = appTimes.keys + opens.keys + ReelApp.entries.map { it.packageName }
            val apps = JSONArray()
            for (pkg in packages.sortedByDescending { appTimes[it] ?: 0 }) {
                val social = ReelApp.byPackage(pkg)
                val label = labels.getOrPut(pkg) { label(pkg) }
                val ads = social?.let { dao.categoryCount(it.key, from, until, "ad") } ?: 0
                val total = (counts[social?.key] ?: 0) - (primaryPhotos[social?.key] ?: 0)
                val evidence = playback[social?.key]
                apps.put(JSONObject().put("packageName", pkg).put("name", label)
                    .put("social", social?.key ?: JSONObject.NULL)
                    .put("appMs", appTimes[pkg]?.toString() ?: JSONObject.NULL)
                    .put("appOpens", if (pkg in appTimes || pkg in opens) (opens[pkg] ?: 0).toString() else JSONObject.NULL)
                    .put("reelsMs", reelTimes[social?.key]?.toString() ?: JSONObject.NULL)
                    .put("reelsCount", (if (config.includeRecognizedAds) total else maxOf(0, total - ads)).toString())
                    .put("adCount", ads.toString())
                    .put("photoCount", (photos[social?.key] ?: 0).toString())
                    .put("videoCount", (videos[social?.key] ?: 0).toString())
                    .put("measuredVideoCount", evidence?.measured?.toString() ?: JSONObject.NULL)
                    .put("playbackMs", evidence?.duration?.toString() ?: JSONObject.NULL)
                    .put("watchCount", evidence?.qualified?.toString() ?: JSONObject.NULL)
                    .put("watchedMs", evidence?.watchedDuration?.toString() ?: JSONObject.NULL)
                    // Completions need player progress; visits timed only by screen time leave them unknown.
                    .put("completionCount", evidence?.takeIf { it.player > 0 }?.completed?.toString() ?: JSONObject.NULL)
                    .put("playerVideoCount", evidence?.player?.toString() ?: JSONObject.NULL)
                    .put("revisitCount", (revisits[social?.key] ?: 0).toString()))
            }
            val hours = JSONArray(LongArray(24).also { buckets ->
                // Hour index from the local day start; a 25-hour DST day folds its last hour into 23.
                dao.hourly(from, until).forEach { buckets[it.category.coerceIn(0, 23)] += it.count }
            }.map { it.toString() })
            val interventions = JSONObject()
            dao.interventionTotals(from, until).forEach { total ->
                val key = total.kind + "." + total.choice.ifEmpty { "shown" }
                interventions.put(key, interventions.optLong(key) + total.count)
            }
            val row = JSONObject().put("day", day.toString()).put("apps", apps).put("hours", hours)
                .put("interventions", interventions)
            rows.put(row)
            if (bounded && final(day) && dayGeneration.get() == generation) {
                if (dayRows.size >= 800) dayRows.clear()
                dayRows[dayKey(day)] = row
            }
        }
        val todayStart = today.atStartOfDay(zone).toInstant().toEpochMilli()
        val todayEnd = today.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()
        val budgetTotal = ReelApp.entries.sumOf { source ->
            dao.dayCategories(source.key, todayStart, todayEnd).filter {
                val category = org.attentionstats.reels.PageCategory.byKey(it.category)
                category.video || (category == org.attentionstats.reels.PageCategory.AD && config.includeRecognizedAds)
            }.sumOf { it.count }
        }
        return JSONObject().put("contractVersion", 4).put("revision", config.revision.toString())
            .put("usageEnabled", config.usageEnabled).put("usageGranted", usageGranted())
            .put("batteryOptimized", !context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName))
            .put("backgroundRestricted", if (Build.VERSION.SDK_INT >= 28) context.getSystemService(ActivityManager::class.java).isBackgroundRestricted else JSONObject.NULL)
            .put("usageStatus", if (bounded) usageStatus else "dense_history")
            .put("effectiveAtMs", config.effectiveAtMs.toString()).put("queryThroughMs", config.queryThroughMs.toString())
            .put("reminderEnabled", config.reminderEnabled).put("reminderCount", config.reminderCount)
            .put("reminderMinutes", config.reminderMinutes).put("onboardingSeen", config.onboardingSeen)
            .put("includeRecognizedAds", config.includeRecognizedAds)
            .put("breakSeconds", config.breakSeconds)
            .put("measurePlayback", config.measurePlayback).put("countPhotos", config.countPhotos)
            .put("budget", JSONObject().put("enabled", config.budgetEnabled).put("count", config.budgetCount)
                .put("todayCount", budgetTotal.toString()).put("day", today.toString())
                .put("available", ReelApp.entries.any(blockingAvailable)))
            .put("blockers", JSONArray(ReelApp.entries.map { app -> JSONObject().put("app", app.key)
                .put("enabled", app in blockedApps).put("dailyLimit", blockLimits[app] ?: 0)
                .put("available", blockingAvailable(app)) }))
            .put("zone", zone.id).put("days", rows).toString()
    }

    suspend fun completedWeekSummary(history: HistoryStore): JSONObject {
        val zone = ZoneId.systemDefault()
        val today = java.time.LocalDate.now(zone)
        val nextMonday = today.minusDays(today.dayOfWeek.value.toLong() - 1)
        val start = nextMonday.minusWeeks(1)
        val from = start.atStartOfDay(zone).toInstant().toEpochMilli()
        val until = nextMonday.atStartOfDay(zone).toInstant().toEpochMilli()
        val counts = history.database.data().videoTotals(from, until).associate { it.appId to it.count }
        val videos = ReelApp.entries.sumOf { counts[it.key] ?: 0L }
        return JSONObject().put("start", start.toString()).put("end", nextMonday.minusDays(1).toString())
            .put("videos", videos.toString())
            .put("sinceInstallation", installationTime() > from)
    }

    /** Fixed-size SQL aggregates plus one bounded date page; never materialize lifetime events. */
    suspend fun historyPage(history: HistoryStore, endDay: String, capturedFence: Long,
        blockingAvailable: (ReelApp) -> Boolean): String = historyRange(history, endDay, capturedFence, blockingAvailable)

    suspend fun historyRange(history: HistoryStore, endDay: String, capturedFence: Long,
        blockingAvailable: (ReelApp) -> Boolean, startDay: String = "", throughDay: String = "",
        pageSize: Int = 30, ranged: Boolean = false, windowDays: Int = 0): String {
        require(pageSize in listOf(7, 30) && windowDays in listOf(0, 7, 30))
        collect(history, capturedFence)
        val dao = history.database.data()
        val now = System.currentTimeMillis()
        val zone = ZoneId.systemDefault()
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        val bounds = dao.historyBounds(now)
        val first = bounds.firstMs?.let { Instant.ofEpochMilli(it).atZone(zone).toLocalDate() }
        val lastRecorded = bounds.lastMs?.let { Instant.ofEpochMilli(it).atZone(zone).toLocalDate() }
        val installed = minOf(today, Instant.ofEpochMilli(installationTime()).atZone(zone).toLocalDate())
        val earliest = installed
        val selectedStart = if (!ranged) first ?: today else if (startDay.isEmpty())
            if (windowDays > 0) maxOf(installed, today.minusDays(windowDays - 1L)) else installed
            else java.time.LocalDate.parse(startDay)
        val selectedEnd = if (ranged && windowDays > 0) selectedStart.plusDays(windowDays - 1L)
            else if (throughDay.isEmpty()) today else java.time.LocalDate.parse(throughDay)
        require(!selectedStart.isBefore(if (ranged) earliest else first ?: today) && !selectedStart.isAfter(today) && !selectedStart.isAfter(selectedEnd))
        if (!ranged || windowDays == 0) require(!selectedEnd.isAfter(today))
        if (ranged && windowDays > 0 && throughDay.isNotEmpty()) require(java.time.LocalDate.parse(throughDay) == selectedEnd)
        val observedEnd = minOf(selectedEnd, today)
        val end = if (endDay.isEmpty()) observedEnd else java.time.LocalDate.parse(endDay)
        require(!end.isAfter(observedEnd) && !end.isBefore(selectedStart))
        val pageStart = maxOf(selectedStart, end.minusDays(pageSize - 1L))
        val pageDays = java.time.temporal.ChronoUnit.DAYS.between(pageStart, end).toInt() + 1
        val from = selectedStart.atStartOfDay(zone).toInstant().toEpochMilli()
        val until = minOf(now, selectedEnd.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli())
        val videos = dao.videoTotals(from, until).associate { it.appId to it.count }
        val times = dao.retainedTimerTotals(from, until).associate { it.appId to it.count }
        val sources = JSONArray(ReelApp.entries.map { app -> JSONObject()
            .put("key", app.key).put("videos", (videos[app.key] ?: 0L).toString())
            .put("reelsMs", times[app.key]?.toString() ?: JSONObject.NULL) })
        val page = JSONObject(snapshot(history, pageDays, capturedFence, blockingAvailable, end, collectFirst = false))
        // Summary totals for the whole selected range. A page that spans the range is summed as is;
        // a longer range uses range-wide queries and one usage pass instead of rebuilding every day.
        val totals = if (pageStart == selectedStart && end == observedEnd) rowTotals(page.getJSONArray("days"))
            else rangeTotals(dao, from, until, zone, selectedStart, observedEnd)
        val result = JSONObject().put("contractVersion", if (ranged) 2 else 1)
            .put("firstDay", first?.toString() ?: JSONObject.NULL)
            .put("lastRecordedDay", lastRecorded?.toString() ?: JSONObject.NULL)
            .put("throughDay", today.toString()).put("zone", zone.id)
            .put("dayCount", if (first == null) 0 else java.time.temporal.ChronoUnit.DAYS.between(first, today) + 1)
            .put("sources", sources).put("totals", totals).put("pageStart", pageStart.toString()).put("pageEnd", end.toString())
            .put("olderEnd", if (pageStart.isAfter(selectedStart)) pageStart.minusDays(1).toString() else JSONObject.NULL)
            .put("newerEnd", if (end.isBefore(observedEnd)) minOf(observedEnd, end.plusDays(pageSize.toLong())).toString() else JSONObject.NULL)
            .put("snapshot", page).apply { if (ranged) {
                put("windowDays", windowDays); put("rangeStart", selectedStart.toString()); put("rangeEnd", selectedEnd.toString())
                put("earliestDay", earliest.toString()); put("installDay", installed.toString()); put("pageSize", pageSize)
            } }.toString()
        check(result.length <= 2_000_000)
        return result
    }

    /** Range totals from day rows, with the same rules as Today: each source once per day, every package for app time. */
    private fun rowTotals(days: JSONArray): JSONObject {
        var photos = 0L; var ads = 0L; var breaks = 0L
        var appMs: Long? = null; var videoAppMs: Long? = null; var opens: Long? = null
        val hours = LongArray(24)
        for (index in 0 until days.length()) {
            val day = days.getJSONObject(index)
            val dayHours = day.getJSONArray("hours")
            for (hour in 0 until minOf(24, dayHours.length())) hours[hour] += dayHours.getString(hour).toLong()
            val apps = day.getJSONArray("apps")
            val seen = mutableSetOf<String>()
            for (row in 0 until apps.length()) {
                val app = apps.getJSONObject(row)
                val social = if (app.isNull("social")) null else app.getString("social")
                if (!app.isNull("appMs")) {
                    val ms = app.getString("appMs").toLong()
                    appMs = (appMs ?: 0L) + ms
                    if (social != null) videoAppMs = (videoAppMs ?: 0L) + ms
                }
                if (!app.isNull("appOpens")) opens = (opens ?: 0L) + app.getString("appOpens").toLong()
                if (social != null && seen.add(social)) {
                    photos += app.optString("photoCount").toLongOrNull() ?: 0L
                    ads += app.optString("adCount").toLongOrNull() ?: 0L
                }
            }
            val interventions = day.getJSONObject("interventions")
            interventions.keys().forEach { if (it.startsWith("break.")) breaks += interventions.getLong(it) }
        }
        return totalsJson(photos, ads, breaks, appMs, videoAppMs, opens, hours)
    }

    private suspend fun rangeTotals(dao: com.attentionstats.storage.AttentionDao, from: Long, until: Long, zone: ZoneId,
        firstDay: java.time.LocalDate, lastDay: java.time.LocalDate): JSONObject {
        val photos = dao.photoTotals(from, until).sumOf { it.count }
        // Hours since the range start, mapped to the local clock hour so daylight-saving changes stay correct.
        val hours = LongArray(24)
        dao.hourly(from, until).forEach {
            hours[Instant.ofEpochMilli(from + it.category * 3_600_000L).atZone(zone).hour] += it.count
        }
        val ads = ReelApp.entries.sumOf { dao.categoryCount(it.key, from, until, "ad") }
        val breaks = dao.interventionTotals(from, until).filter { it.kind == "break" }.sumOf { it.count }
        val config = checkNotNull(dao.diary())
        val generation = dayGeneration.get()
        val clockNow = System.currentTimeMillis()
        val today = Instant.ofEpochMilli(clockNow).atZone(zone).toLocalDate()
        val queryThrough = config.queryThroughMs.takeIf { config.usageEnabled && !config.grantLost }
        val settled = minOf(clockNow, queryThrough ?: clockNow)
        fun start(day: java.time.LocalDate) = day.atStartOfDay(zone).toInstant().toEpochMilli()
        fun key(day: java.time.LocalDate) = "$generation|${zone.id}|$day|${config.includeRecognizedAds}"
        fun final(day: java.time.LocalDate) = day.isBefore(today) && start(day.plusDays(1)) + 21_600_000 <= settled
        var appMs: Long? = null; var videoAppMs: Long? = null; var opens: Long? = null
        fun add(values: LongArray) {
            if (values[0] >= 0) appMs = (appMs ?: 0L) + values[0]
            if (values[1] >= 0) videoAppMs = (videoAppMs ?: 0L) + values[1]
            if (values[2] >= 0) opens = (opens ?: 0L) + values[2]
        }
        // Days already summarized (as day rows or earlier range totals) come from memory.
        val missing = mutableListOf<java.time.LocalDate>()
        var day = firstDay
        while (!day.isAfter(lastDay)) {
            val known = dayUsage[key(day)] ?: dayRows[key(day)]?.let(::rowUsage)
            if (known != null) add(known) else missing += day
            day = day.plusDays(1)
        }
        // The rest in runs of up to seven consecutive days, each well inside the 100,000-event bound.
        val runs = mutableListOf<MutableList<java.time.LocalDate>>()
        for (item in missing) {
            val run = runs.lastOrNull()
            if (run != null && run.size < 7 && run.last().plusDays(1) == item) run += item else runs += mutableListOf(item)
        }
        for (run in runs) {
            val runFrom = start(run.first())
            val runUntil = minOf(clockNow, start(run.last().plusDays(1)))
            val eventEnd = minOf(clockNow, runUntil + 21_600_000)
            // Same 6 h pairing context as day rows; a run beyond the bound leaves app time unknown.
            val events = dao.usageEvents(runFrom - 21_600_000, eventEnd)
            if (events.size > 100_000) return totalsJson(photos, ads, breaks, null, null, null, hours)
            val through = minOf(eventEnd, queryThrough ?: eventEnd)
            val timeline = events.map { UsageTimeline.Event(it.epoch, it.packageName, it.atMs, it.kind) }
            val intervals = UsageTimeline.reduce(timeline, through)
            val entries = UsageTimeline.entries(timeline, through)
            for (item in run) {
                val dayFrom = start(item)
                val dayUntil = minOf(clockNow, start(item.plusDays(1)))
                val times = intervals.filter { it.start < dayUntil && it.end > dayFrom }.groupBy { it.app }
                    .mapValues { (_, values) -> values.sumOf { minOf(it.end, dayUntil) - maxOf(it.start, dayFrom) } }
                val launches = entries.filter { it.at in dayFrom until dayUntil }
                val video = times.filterKeys { ReelApp.byPackage(it) != null }
                val values = longArrayOf(if (times.isEmpty()) -1 else times.values.sum(),
                    if (video.isEmpty()) -1 else video.values.sum(),
                    if (times.isEmpty() && launches.isEmpty()) -1 else launches.size.toLong())
                if (final(item) && dayGeneration.get() == generation) {
                    if (dayUsage.size >= 2_000) dayUsage.clear()
                    dayUsage[key(item)] = values
                }
                add(values)
            }
        }
        return totalsJson(photos, ads, breaks, appMs, videoAppMs, opens, hours)
    }

    /** App time, video-app time and launches of one day row, with the same rules as [rowTotals]. */
    private fun rowUsage(row: JSONObject): LongArray {
        val totals = rowTotals(JSONArray().put(row))
        fun value(key: String) = if (totals.isNull(key)) -1L else totals.getString(key).toLong()
        return longArrayOf(value("appMs"), value("videoAppMs"), value("appOpens"))
    }

    private fun totalsJson(photos: Long, ads: Long, breaks: Long, appMs: Long?, videoAppMs: Long?, opens: Long?, hours: LongArray) = JSONObject()
        .put("hours", JSONArray(hours.map { it.toString() }))
        .put("photos", photos.toString()).put("ads", ads.toString()).put("breaks", breaks.toString())
        .put("appMs", appMs?.toString() ?: JSONObject.NULL).put("videoAppMs", videoAppMs?.toString() ?: JSONObject.NULL)
        .put("appOpens", opens?.toString() ?: JSONObject.NULL)

    @Suppress("DEPRECATION")
    private fun label(pkg: String): String = try {
        context.packageManager.getApplicationLabel(context.packageManager.getApplicationInfo(pkg, 0)).toString().take(100)
    } catch (_: android.content.pm.PackageManager.NameNotFoundException) { pkg.take(100) }

    companion object {
        /** Minutes away from short videos after which a break countdown starts over. */
        const val RUN_GAP_MS = 5 * 60_000L
    }
}
