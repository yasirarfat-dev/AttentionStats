package com.attentionstats.qualification

import android.app.Instrumentation
import android.content.ContextWrapper
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Rect
import android.os.SystemClock
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ContextThemeWrapper
import android.widget.FrameLayout
import android.widget.TextView
import com.attentionstats.protection.ScheduleOwner
import com.attentionstats.MainActivity
import com.attentionstats.localization.BudgetCoverCopy
import com.attentionstats.reels.InterventionOverlay
import org.attentionstats.protection.AppGroup
import org.attentionstats.protection.BlockScope
import org.attentionstats.protection.BlockWindow
import org.attentionstats.protection.SchedulePlan
import org.json.JSONObject
import java.util.UUID

/** Synthetic codec and attached native-view checks; no source access or saved rule changes. */
internal object ProtectionVerification {
    private fun texts(view: View): List<TextView> = if (view is TextView) listOf(view) else if (view is ViewGroup)
        (0 until view.childCount).flatMap { texts(view.getChildAt(it)) } else emptyList()

    fun run(instrumentation: Instrumentation): Int {
        var checks = 0
        fun expect(value: Boolean, detail: String = "protection check ${checks + 1}") { check(value) { detail }; checks++ }
        val templates = com.attentionstats.reels.BreakTemplates.all
        expect(templates.size == 36 && templates.map { it.prompt }.toSet().size == 36)
        expect(templates.map { it.visual }.toSet() == setOf(0, 1, 2, 3))
        expect(com.attentionstats.storage.DiaryConfiguration().let { it.reminderCount == 30 && it.reminderMinutes == 15 && it.breakSeconds == 3 })
        val appearancePrefs = instrumentation.targetContext.getSharedPreferences("qualification-appearance", android.content.Context.MODE_PRIVATE)
        val appearanceContext = object : android.content.ContextWrapper(instrumentation.targetContext) {
            override fun getSharedPreferences(name: String, mode: Int): android.content.SharedPreferences =
                if (name == "appearance") appearancePrefs else super.getSharedPreferences(name, mode)
        }
        try {
            appearancePrefs.edit().clear().commit()
            val owner = com.attentionstats.appearance.AppearanceOwner
            expect(owner.snapshot(appearanceContext).let { it.getInt("corners") == 24 && it.getString("customColor").isEmpty() })
            for (mode in listOf("light", "dark")) for (color in listOf("#FFFFFF", "#000000", "#FFFF00", "#00FF00", "#123456")) {
                val doc = JSONObject().put("mode", mode).put("accent", "blue").put("motion", false).put("customColor", color)
                    .put("corners", 8).put("spacing", 16).put("numberSize", 34)
                val saved = JSONObject(owner.configure(appearanceContext, doc.toString()))
                expect(saved.getString("customColor") == color && saved.getInt("spacing") == 16)
                val palette = owner.palette(appearanceContext)
                expect(listOf(palette.surface, palette.surfaceAlt, palette.accentSoft).all { androidx.core.graphics.ColorUtils.calculateContrast(palette.accent, it) >= 4.5 })
                expect(androidx.core.graphics.ColorUtils.calculateContrast(palette.onAccent, palette.accentFill) >= 4.5)
                val before = appearancePrefs.all.toMap()
                expect(runCatching { owner.configure(appearanceContext, doc.put("corners", 200).toString()) }.isFailure && appearancePrefs.all == before)
            }
            for (background in listOf("#000000", "#FFFFFF", "#757575", "#FFFF00", "#123456")) {
                val doc = owner.snapshot(appearanceContext).put("backgroundColor", background).put("foregroundColor", "#00FF00").put("customColor", "#FF0000")
                val saved = JSONObject(owner.configure(appearanceContext, doc.toString()))
                expect(saved.getString("backgroundColor") == background && saved.getString("foregroundColor") == "#00FF00")
                val palette = owner.palette(appearanceContext)
                expect(palette.canvas == android.graphics.Color.parseColor(background))
                expect(listOf(palette.canvas, palette.surface, palette.surfaceAlt, palette.raised).all {
                    androidx.core.graphics.ColorUtils.calculateContrast(palette.text, it) >= 4.5 && androidx.core.graphics.ColorUtils.calculateContrast(palette.accent, it) >= 4.5
                })
                val before = appearancePrefs.all.toMap()
                expect(runCatching { owner.configure(appearanceContext, doc.put("foregroundColor", "#xyzxyz").toString()) }.isFailure && appearancePrefs.all == before)
            }
        } finally { appearancePrefs.edit().clear().commit(); instrumentation.targetContext.deleteSharedPreferences("qualification-appearance") }
        val legacy = """{"groups":[{"id":"social","name":"Social","packages":["com.example.social"]}],"windows":[{"id":"morning","groupId":"social","days":127,"startMinute":300,"endMinute":660,"enabled":true}]}"""
        val decoded = ScheduleOwner.decode(legacy)
        expect(decoded.windows.single().scope == BlockScope.APP && !decoded.windows.single().allDay)
        expect(ScheduleOwner.decode(ScheduleOwner.encode(decoded).toString()) == decoded)
        val group = AppGroup("shorts", "Short videos", setOf("com.google.android.youtube"))
        val plan = SchedulePlan(listOf(group), listOf(BlockWindow("all-day", group.id, 127, 0, 0, true, BlockScope.SHORT_VIDEOS, true)))
        expect(ScheduleOwner.decode(ScheduleOwner.encode(plan).toString()) == plan)
        val invalid = ScheduleOwner.encode(plan).apply { getJSONArray("groups").getJSONObject(0).put("packages", org.json.JSONArray(listOf("com.example.unknown"))) }
        expect(runCatching { ScheduleOwner.decode(invalid.toString()) }.isFailure)
        val fractional = JSONObject(legacy).apply { getJSONArray("windows").getJSONObject(0).put("startMinute", 300.5) }
        expect(runCatching { ScheduleOwner.decode(fractional.toString()) }.isFailure)
        val unknown = ScheduleOwner.encode(plan).apply { getJSONArray("windows").getJSONObject(0).put("scope", "unsupported") }
        expect(runCatching { ScheduleOwner.decode(unknown.toString()) }.isFailure)

        val allowPlan = decoded.copy(windows = decoded.windows.map { it.copy(allowOnly = true) })
        expect(ScheduleOwner.decode(ScheduleOwner.encode(allowPlan).toString()) == allowPlan)
        expect(!decoded.windows.single().allowOnly)
        val badAllow = ScheduleOwner.encode(allowPlan).apply { getJSONArray("windows").getJSONObject(0).put("allowOnly", "true") }
        expect(runCatching { ScheduleOwner.decode(badAllow.toString()) }.isFailure)
        val wrongScope = plan.copy(windows = plan.windows.map { it.copy(allowOnly = true) })
        expect(runCatching { wrongScope.validate(emptySet()) }.isFailure)
        val activity = instrumentation.startActivitySync(Intent(instrumentation.targetContext, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        val isolated = setOf("break-presentations", "real-life-choices")
        val prefix = "qualification-protection-${UUID.randomUUID()}"
        val coverContext = object : ContextWrapper(activity) {
            override fun getSharedPreferences(name: String, mode: Int) =
                super.getSharedPreferences(if (name in isolated) "$prefix-$name" else name, mode)
        }
        try {
            // The editor's async initial render must settle before replacing its content for this view trial.
            SystemClock.sleep(1_500)
            var now = 100L
            var primary = 0
            var secondary = 0
            lateinit var view: InterventionOverlay
            instrumentation.runOnMainSync {
                view = InterventionOverlay(coverContext, InterventionOverlay.Mode.BREAK, "Synthetic break", "Synthetic details", 3,
                    "Leave", "Continue", { primary++ }, { secondary++ }, { now })
                activity.setContentView(view)
            }
            instrumentation.waitForIdleSync()
            instrumentation.runOnMainSync {
                expect(view.isAttachedToWindow)
                val button = texts(view).single { it.text.startsWith("Continue") }
                expect(!button.isEnabled)
                button.performClick()
                expect(secondary == 0 && primary == 0)
                now += 15_000 // Main-loop stalls cannot extend the countdown by missed ticks.
            }
            SystemClock.sleep(400)
            instrumentation.runOnMainSync {
                val buttons = texts(view)
                val button = buttons.single { it.text == "Continue" }
                expect(button.isEnabled)
                button.performClick(); button.performClick()
                buttons.single { it.text == "Leave" }.performClick()
                expect(secondary == 1 && primary == 0)
            }
            instrumentation.runOnMainSync {
                view = InterventionOverlay(coverContext, InterventionOverlay.Mode.BREAK, "Synthetic break", "Synthetic details", 30,
                    "Leave", "Continue", { primary++ }, { secondary++ })
                activity.setContentView(view)
            }
            instrumentation.waitForIdleSync()
            instrumentation.runOnMainSync {
                val button = texts(view).single { it.text == "Leave" }
                button.performClick(); button.performClick()
                expect(primary == 1 && secondary == 1)
                view.finish()
            }
            instrumentation.runOnMainSync {
                view = InterventionOverlay(coverContext, InterventionOverlay.Mode.BREAK, "Synthetic compact reminder", "Player controls stay available", 30,
                    "Leave", "Continue", { primary++ }, { secondary++ }, compact = true)
                activity.setContentView(view)
            }
            instrumentation.waitForIdleSync()
            instrumentation.runOnMainSync {
                val button = texts(view).single { it.text == "Continue" }
                expect(button.isEnabled) // Unconfirmed playback must never wait behind a cover.
                button.performClick()
                expect(secondary == 2 && primary == 1)
                view.finish()
            }
            instrumentation.runOnMainSync {
                view = InterventionOverlay(coverContext, InterventionOverlay.Mode.BREAK, "Synthetic immediate break", "Synthetic details", 0,
                    "Leave", "Continue", { primary++ }, { secondary++ })
                activity.setContentView(view)
            }
            instrumentation.waitForIdleSync()
            instrumentation.runOnMainSync {
                val button = texts(view).single { it.text == "Continue" }
                expect(button.isEnabled)
                button.performClick()
                expect(secondary == 3 && primary == 1)
                view.finish()
            }
            instrumentation.runOnMainSync {
                // Cover every visual on the real attached Android canvas with synthetic text only.
                val sceneColors = mutableSetOf<Int>()
                repeat(4) {
                    view = InterventionOverlay(coverContext, InterventionOverlay.Mode.BREAK, "Synthetic pause", "Your next step is yours", 0,
                        "Leave", "Continue", {}, {})
                    activity.setContentView(view)
                    view.measure(View.MeasureSpec.makeMeasureSpec(720, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(1280, View.MeasureSpec.EXACTLY))
                    view.layout(0, 0, 720, 1280)
                    val bitmap = android.graphics.Bitmap.createBitmap(720, 1280, android.graphics.Bitmap.Config.ARGB_8888)
                    try {
                        view.draw(android.graphics.Canvas(bitmap))
                        val labels = texts(view)
                        // Short layouts may omit the optional prompt. The exit and countdown actions are required.
                        expect(view.isAttachedToWindow && labels.any { it.text == "Synthetic pause" })
                        val leave = labels.single { it.text == "Leave" }
                        expect(leave.isEnabled && labels.single { it.text == "Continue" }.isEnabled)
                        sceneColors.add(leave.currentTextColor)
                        expect(android.graphics.Color.alpha(bitmap.getPixel(360, 640)) > 0)
                        java.io.File(instrumentation.targetContext.cacheDir, "break-visual-$it.png").outputStream().use { output -> bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, output) }
                    } finally {
                        bitmap.recycle(); view.finish()
                    }
                }
                expect(sceneColors.size == 4)
            }
            for (mode in listOf(InterventionOverlay.Mode.BREAK, InterventionOverlay.Mode.BLOCK)) {
                val exit = if (mode == InterventionOverlay.Mode.BREAK) "I'm done for now" else "Open Attention Stats"
                val resume = if (mode == InterventionOverlay.Mode.BREAK) "Keep watching" else "Allow 5 min"
                val allow: ((Int) -> Unit)? = if (mode == InterventionOverlay.Mode.BLOCK) ({ _ -> }) else null
                val largeText = ContextThemeWrapper(coverContext, activity.theme).apply {
                    applyOverrideConfiguration(Configuration().apply { fontScale = 2f })
                }
                val metrics = largeText.resources.displayMetrics
                val width = (320 * metrics.density).toInt().coerceAtMost(metrics.widthPixels)
                val height = (480 * metrics.density).toInt().coerceAtMost(metrics.heightPixels)
                instrumentation.runOnMainSync {
                    view = InterventionOverlay(largeText, mode, "Time for something real?",
                        "This is a synthetic reminder about the limit you chose. Other app screens remain available.",
                        0, exit, resume, {}, {}, stats = InterventionOverlay.Stats(125, 250, 15), onAllow = allow)
                    val frame = FrameLayout(activity)
                    frame.addView(view, FrameLayout.LayoutParams(width, height, Gravity.CENTER))
                    activity.setContentView(frame)
                }
                instrumentation.waitForIdleSync()
                SystemClock.sleep(450) // The entrance moves the column for the first 300 ms.
                var failure: Throwable? = null
                instrumentation.runOnMainSync {
                    failure = runCatching {
                        expect(view.isAttachedToWindow && view.resources.configuration.fontScale == 2f)
                        expect(view.width == width && view.height == height)
                        val labels = texts(view)
                        expect(labels.any { it.text == "Time for something real?" })
                        for (action in listOf(exit, resume)) {
                            val button = labels.single { it.text == action }
                            val layout = checkNotNull(button.layout)
                            expect(button.isEnabled && button.isClickable && button.height >= (44 * metrics.density).toInt())
                            expect((0 until layout.lineCount).all { layout.getEllipsisCount(it) == 0 } &&
                                layout.height <= button.height - button.compoundPaddingTop - button.compoundPaddingBottom,
                                "$mode '$action' text clipped at 200%")
                            button.requestRectangleOnScreen(Rect(0, 0, button.width, button.height), true)
                            val visible = Rect()
                            expect(button.getGlobalVisibleRect(visible) && visible.width() == button.width && visible.height() == button.height,
                                "$mode '$action' visible ${visible.width()}×${visible.height()}, button ${button.width}×${button.height}")
                        }
                    }.exceptionOrNull()
                    view.finish()
                }
                failure?.let { throw it }
            }
            instrumentation.runOnMainSync {
                val savedAppearance = com.attentionstats.appearance.AppearanceOwner.snapshot(activity).toString()
                val page = com.attentionstats.appearance.NativePage(activity)
                var choices = 0
                page.section("First Card", "First synthetic explanation")
                page.section("Second Card", "Second synthetic explanation")
                page.choice("Synthetic Choice", "Choice explanation", false) { choices++ }
                val all = texts(activity.window.decorView)
                val first = all.single { it.text.toString() == "First synthetic explanation" }
                val second = all.single { it.text.toString() == "Second synthetic explanation" }
                expect(first.visibility == View.GONE && second.visibility == View.GONE)
                all.single { it.contentDescription == "About First Card" }.performClick()
                expect(first.visibility == View.VISIBLE && second.visibility == View.GONE)
                all.single { it.contentDescription == "About First Card" }.performClick()
                expect(first.visibility == View.GONE)
                all.single { it.contentDescription == "About Synthetic Choice" }.performClick()
                expect(all.single { it.text.toString() == "Choice explanation" }.visibility == View.VISIBLE && choices == 0)
                expect(com.attentionstats.appearance.AppearanceOwner.snapshot(activity).toString() == savedAppearance)
            }
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
            isolated.forEach { instrumentation.targetContext.deleteSharedPreferences("$prefix-$it") }
        }
        return checks
    }

    fun runBudgetCover(instrumentation: Instrumentation): Int {
        var checks = 0
        fun expect(value: Boolean) { check(value) { "budget cover check ${checks + 1}" }; checks++ }
        val target = instrumentation.targetContext
        val copy = target.assets.open("locales/bn.json").bufferedReader(Charsets.UTF_8)
            .use { BudgetCoverCopy.from(JSONObject(it.readText())) }
        val activity = instrumentation.startActivitySync(Intent(target, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        val isolated = setOf("break-presentations", "real-life-choices")
        val prefix = "qualification-budget-cover-${UUID.randomUUID()}"
        val context = object : ContextWrapper(activity) {
            override fun getSharedPreferences(name: String, mode: Int) =
                super.getSharedPreferences(if (name in isolated) "$prefix-$name" else name, mode)
        }
        try {
            SystemClock.sleep(1_500)
            var primary = 0
            var allowedMinutes = 0
            lateinit var view: InterventionOverlay
            instrumentation.runOnMainSync {
                view = InterventionOverlay(context, InterventionOverlay.Mode.BLOCK, copy.title,
                    copy.detail.replace("{count}", "৫"), 0, copy.okay, copy.allow,
                    { primary++ }, {}, stats = InterventionOverlay.Stats(12, 0, 0),
                    onAllow = { allowedMinutes = it }, budgetCopy = copy)
                activity.setContentView(view)
            }
            instrumentation.waitForIdleSync()
            instrumentation.runOnMainSync {
                val budgetViews = texts(view)
                expect(view.isAttachedToWindow)
                expect(budgetViews.any { it.text == copy.title })
                expect(budgetViews.any { it.text == copy.detail.replace("{count}", "৫") })
                expect(budgetViews.any { it.contentDescription == "১২" })
                expect(budgetViews.any { it.text == copy.visitCount })
                expect(budgetViews.any { it.text == copy.okay && it.isEnabled })
                val allowance = budgetViews.single { it.contentDescription == copy.allowSpoken.replace("{minutes}", "৫") }
                val plus = budgetViews.single { it.contentDescription == copy.more }
                val minus = budgetViews.single { it.contentDescription == copy.fewer }
                expect(!minus.isEnabled && plus.isEnabled)
                expect(allowance.text == copy.allow.replace("{minutes}", "৫"))
                plus.performClick()
                expect(allowance.text == copy.allow.replace("{minutes}", "১০"))
                plus.performClick()
                expect(!plus.isEnabled && minus.isEnabled)
                expect(allowance.contentDescription == copy.allowSpoken.replace("{minutes}", "১৫"))
                minus.performClick()
                expect(allowance.text == copy.allow.replace("{minutes}", "১০"))
                allowance.performClick()
                expect(allowedMinutes == 10 && primary == 0)
            }
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
            isolated.forEach { target.deleteSharedPreferences("$prefix-$it") }
        }
        return checks
    }
}
