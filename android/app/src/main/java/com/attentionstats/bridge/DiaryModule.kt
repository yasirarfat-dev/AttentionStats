package com.attentionstats.bridge

import android.app.DatePickerDialog
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.util.TypedValue
import com.attentionstats.appearance.AppearanceOwner
import com.attentionstats.localization.AppLanguage
import com.attentionstats.reels.ReelsCoordinator
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule

@ReactModule(name = DiaryModule.NAME)
class DiaryModule(private val context: ReactApplicationContext) : NativeDiarySpec(context) {
    override fun getName() = NAME
    override fun getAppLanguage(promise: Promise) {
        promise.resolve(AppLanguage.read(context))
    }
    override fun setAppLanguage(language: String, promise: Promise) {
        try { promise.resolve(AppLanguage.save(context, language)) }
        catch (_: RuntimeException) { failure(promise, "LANGUAGE_UNSAVED") }
    }
    override fun configureAppearance(document: String, promise: Promise) {
        try {
            val result = com.attentionstats.appearance.AppearanceOwner.configure(context, document)
            runCatching { com.attentionstats.widget.TodayWidget.render(context) }
            repaintWindow()
            promise.resolve(result)
        } catch (_: Exception) { promise.reject("APPEARANCE_UNSAVED", "Could not save appearance") }
    }
    override fun getAppearance(promise: Promise) {
        promise.resolve(com.attentionstats.appearance.AppearanceOwner.snapshot(context).toString())
    }
    override fun setAppearance(mode: String, accent: String, motion: Boolean, promise: Promise) {
        try {
            val result = com.attentionstats.appearance.AppearanceOwner.save(context, mode, accent, motion)
            runCatching { com.attentionstats.widget.TodayWidget.render(context) }
            repaintWindow()
            promise.resolve(result)
        }
        catch (_: Exception) { promise.reject("APPEARANCE_UNSAVED", "Could not save appearance") }
    }
    /** A live theme change keeps the activity: repaint what shows behind the edge-to-edge system bars. */
    private fun repaintWindow() {
        val activity = context.currentActivity ?: return
        activity.runOnUiThread {
            runCatching { AppearanceOwner.paintWindow(activity) }
        }
    }
    private val coordinator get() = ReelsCoordinator.get(context)
    private fun failure(promise: Promise, code: String) = promise.reject(code, "Diary operation unavailable; saved history preserved")
    override fun getParentSummary(promise: Promise) =
        coordinator.parentSummary({ promise.resolve(it) }, { failure(promise, it) })

    override fun configureAccessibilityNote(enabled: Boolean, promise: Promise) =
        coordinator.configureAccessibilityNote(enabled, { promise.resolve(true) }, { failure(promise, it) })

    override fun getWeeklyReminder(promise: Promise) {
        val reminder = com.attentionstats.diary.WeeklyReminder
        promise.resolve(org.json.JSONObject().put("enabled", reminder.enabled(context))
            .put("available", reminder.available(context)).toString())
    }

    override fun configureWeeklyReminder(enabled: Boolean, promise: Promise) {
        try { promise.resolve(com.attentionstats.diary.WeeklyReminder.configure(context, enabled)) }
        catch (_: RuntimeException) { failure(promise, "REMINDER_UNAVAILABLE") }
    }

    override fun getSnapshot(days: Double, promise: Promise) {
        if (days !in listOf(1.0, 7.0, 30.0, 31.0)) { failure(promise, "INVALID_ARGUMENT"); return }
        coordinator.diarySnapshot(days.toInt(), { promise.resolve(com.attentionstats.diary.DiaryPresentationFixture.apply(it)) }, { failure(promise, it) })
    }
    override fun getHistoryPage(endDay: String, promise: Promise) {
        if (endDay.isNotEmpty() && (!endDay.matches(Regex("\\d{4}-\\d{2}-\\d{2}")) ||
                runCatching { java.time.LocalDate.parse(endDay) }.isFailure)) {
            failure(promise, "INVALID_ARGUMENT"); return
        }
        coordinator.diaryHistoryPage(endDay, { promise.resolve(it) }, { failure(promise, it) })
    }
    override fun getHistoryRange(startDay: String, throughDay: String, pageEnd: String, pageSize: Double, windowDays: Double, promise: Promise) {
        if (windowDays !in listOf(0.0, 7.0, 30.0) || pageSize !in listOf(7.0, 30.0) || listOf(startDay, throughDay, pageEnd).any {
            it.isNotEmpty() && (!it.matches(Regex("\\d{4}-\\d{2}-\\d{2}")) || runCatching { java.time.LocalDate.parse(it) }.isFailure)
        }) { failure(promise, "INVALID_ARGUMENT"); return }
        if (HistoryFailureFixture.respond(promise)) return
        if (HistoryPageFixture.respond(HistoryPageFixture.Request(startDay, throughDay, pageEnd, pageSize.toInt(), windowDays.toInt()), promise)) return
        coordinator.diaryHistoryRange(startDay, throughDay, pageEnd, pageSize.toInt(), windowDays.toInt(), { promise.resolve(it) }, { failure(promise, it) })
    }
    override fun pickDate(label: String, value: String, minimum: String, maximum: String, promise: Promise) {
        val activity = context.currentActivity ?: run { promise.resolve(""); return }
        try {
            val date = java.time.LocalDate.parse(value)
            val first = java.time.LocalDate.parse(minimum); val last = java.time.LocalDate.parse(maximum)
            require(!first.isAfter(last) && !date.isBefore(first) && !date.isAfter(last) && label.length <= 60)
            activity.runOnUiThread {
                // The default calendar dialog theme can suppress the title supplied by Insights.
                val theme = TypedValue()
                activity.theme.resolveAttribute(android.R.attr.alertDialogTheme, theme, true)
                val dialog = DatePickerDialog(activity, theme.resourceId, { _, year, month, day ->
                    promise.resolve(java.time.LocalDate.of(year, month + 1, day).toString())
                }, date.year, date.monthValue - 1, date.dayOfMonth)
                fun millis(day: java.time.LocalDate) = day.atStartOfDay(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()
                dialog.setTitle(label); dialog.datePicker.minDate = millis(first); dialog.datePicker.maxDate = millis(last)
                dialog.setOnCancelListener { promise.resolve("") }; dialog.show()
            }
        } catch (_: Exception) { failure(promise, "INVALID_ARGUMENT") }
    }
    override fun configure(action: String, enabled: Boolean, count: Double, minutes: Double, expectedRevision: String, promise: Promise) {
        val revision = expectedRevision.toLongOrNull()
        if (action !in (setOf("usage", "reminder", "onboarding", "ads", "break", "playback", "photos", "budget") + org.attentionstats.reels.ReelApp.entries.map { "block.${it.key}" }) || revision == null || revision < 0 ||
            !count.isFinite() || count % 1 != 0.0 || count !in (if (action == "break") 0.0 else 1.0)..1000.0 ||
            !minutes.isFinite() || minutes % 1 != 0.0 || minutes !in 1.0..240.0) {
            failure(promise, "INVALID_ARGUMENT"); return
        }
        coordinator.configureDiary(action, enabled, count.toInt(), minutes.toInt(), revision,
            { promise.resolve(it) }, { failure(promise, it) })
    }
    override fun openUsageSettings(promise: Promise) {
        try {
            val direct = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:${context.packageName}"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try { context.startActivity(direct) }
            catch (_: android.content.ActivityNotFoundException) {
                context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    override fun openAppSettings(promise: Promise) {
        try {
            context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    override fun openAppSchedules(promise: Promise) {
        openSchedules(null, promise)
    }
    override fun openAppSchedule(packageName: String, promise: Promise) {
        if (packageName !in org.attentionstats.reels.ReelApp.allPackages) { promise.resolve(false); return }
        openSchedules(packageName, promise)
    }
    private fun openSchedules(packageName: String?, promise: Promise) {
        try {
            val uri = Uri.parse("attentionstats://protect/schedules").buildUpon().apply {
                if (packageName != null) appendQueryParameter("packageName", packageName)
            }.build()
            context.startActivity(Intent(context, com.attentionstats.MainActivity::class.java).setAction(Intent.ACTION_VIEW).setData(uri)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    override fun getAppSchedules(promise: Promise) {
        coordinator.scheduleSnapshot({ promise.resolve(it) }, { failure(promise, it) })
    }
    override fun saveAppSchedules(document: String, expectedRevision: String, promise: Promise) {
        val revision = expectedRevision.toLongOrNull()
        if (revision == null || revision < 0) { failure(promise, "INVALID_ARGUMENT"); return }
        coordinator.saveSchedules(document, revision,
            { coordinator.scheduleSnapshot({ promise.resolve(it) }, { failure(promise, it) }) }, { failure(promise, it) })
    }
    override fun configureEntryPauses(document: String, expectedRevision: String, promise: Promise) {
        val revision = expectedRevision.toLongOrNull()
        if (revision == null || revision < 0 || document.length > 4096) { failure(promise, "INVALID_ARGUMENT"); return }
        coordinator.configureEntryPauses(document, revision,
            { coordinator.scheduleSnapshot({ promise.resolve(it) }, { failure(promise, it) }) }, { failure(promise, it) })
    }
    override fun startFocusMode(packages: com.facebook.react.bridge.ReadableArray, minutes: Double, expectedRevision: String, allowOnly: Boolean, promise: Promise) {
        startFocusInternal(packages, minutes, expectedRevision, allowOnly, promise)
    }
    override fun startFocus(packages: com.facebook.react.bridge.ReadableArray, minutes: Double, expectedRevision: String, promise: Promise) {
        startFocusInternal(packages, minutes, expectedRevision, false, promise)
    }
    private fun startFocusInternal(packages: com.facebook.react.bridge.ReadableArray, minutes: Double, expectedRevision: String, allowOnly: Boolean, promise: Promise) {
        val revision = expectedRevision.toLongOrNull()
        if (revision == null || revision < 0 || !minutes.isFinite() || minutes != minutes.toInt().toDouble() ||
            minutes !in 1.0..180.0 || packages.size() !in 1..100) { failure(promise, "INVALID_ARGUMENT"); return }
        val targets = try { (0 until packages.size()).map { requireNotNull(packages.getString(it)) }.toSet() }
            catch (_: Exception) { failure(promise, "INVALID_ARGUMENT"); return }
        if (targets.size != packages.size()) { failure(promise, "INVALID_ARGUMENT"); return }
        coordinator.changeFocus(targets, minutes.toInt(), revision, null,
            { coordinator.scheduleSnapshot({ promise.resolve(it) }, { failure(promise, it) }) }, { failure(promise, it) }, allowOnly)
    }
    override fun stopFocus(sessionId: String, expectedRevision: String, promise: Promise) {
        val revision = expectedRevision.toLongOrNull()
        if (revision == null || revision < 0) { failure(promise, "INVALID_ARGUMENT"); return }
        coordinator.changeFocus(null, 0, revision, sessionId,
            { coordinator.scheduleSnapshot({ promise.resolve(it) }, { failure(promise, it) }) }, { failure(promise, it) })
    }
    override fun getProtectableApps(promise: Promise) {
        Thread {
            try {
                coordinator.schedules.refreshLaunchable()
                val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                val choices = context.packageManager.queryIntentActivities(intent, 0)
                    .filter { it.activityInfo.packageName !in coordinator.schedules.excluded }
                    .distinctBy { it.activityInfo.packageName }
                    .map { it.activityInfo.packageName to it.loadLabel(context.packageManager).toString().take(100) }
                    .sortedBy { it.second.lowercase() }.take(500)
                promise.resolve(org.json.JSONArray().apply { choices.forEach { (pkg, name) ->
                    put(org.json.JSONObject().put("packageName", pkg).put("name", name)
                        .put("shortVideos", pkg in org.attentionstats.reels.ReelApp.allPackages))
                } }.toString())
            } catch (_: Exception) { failure(promise, "APPS_UNAVAILABLE") }
        }.start()
    }
    override fun openProtectionLock(promise: Promise) {
        try {
            context.startActivity(Intent(context, com.attentionstats.protection.ProtectionLockActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    override fun openBackup(promise: Promise) {
        try {
            context.startActivity(Intent(context, com.attentionstats.backup.BackupActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    /** PNG data URIs (96 px) for launcher icons, so lists show each app's own logo. */
    override fun getAppIcons(packages: com.facebook.react.bridge.ReadableArray, promise: Promise) {
        Thread {
            val result = org.json.JSONObject()
            val size = (48 * context.resources.displayMetrics.density).toInt().coerceIn(48, 144)
            for (index in 0 until minOf(packages.size(), 80)) {
                val name = packages.getString(index) ?: continue
                if (name.length > 256) continue
                val cached = iconCache[name]
                if (cached != null) { result.put(name, cached); continue }
                try {
                    val bitmap = com.attentionstats.appearance.AppIconLoader.bitmap(context, name, size) ?: continue
                    val stream = java.io.ByteArrayOutputStream()
                    bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, stream)
                    bitmap.recycle()
                    val uri = "data:image/png;base64," + android.util.Base64.encodeToString(stream.toByteArray(), android.util.Base64.NO_WRAP)
                    iconCache[name] = uri
                    result.put(name, uri)
                } catch (_: Exception) { }
            }
            promise.resolve(result.toString())
        }.start()
    }
    override fun openBatterySettings(promise: Promise) {
        try {
            context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    /** Opens the widget gallery; adding a chosen widget still requires launcher confirmation. */
    override fun pinWidget(promise: Promise) {
        try {
            context.startActivity(Intent(context, com.attentionstats.widget.WidgetGalleryActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (_: RuntimeException) { promise.resolve(false) }
    }
    companion object {
        const val NAME = "NativeDiary"
        private val iconCache = java.util.concurrent.ConcurrentHashMap<String, String>()
    }
}
