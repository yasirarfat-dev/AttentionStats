package com.attentionstats.reels

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import androidx.core.view.isVisible
import com.attentionstats.appearance.AppearanceOwner
import com.attentionstats.appearance.NativePalette
import com.attentionstats.appearance.outlinedSurfaces
import org.attentionstats.reels.PageCategory
import com.attentionstats.R

/** One bounded overlay: icon/count glance, tap for committed visit/day category projections. */
internal class CounterHudView(context: Context, onOpen: () -> Unit, onPause: () -> Unit,
    onHide: () -> Unit, onAutoScroll: (() -> Unit)? = null) : LinearLayout(context) {
    private val density = resources.displayMetrics.density
    private fun dp(value: Int) = (value * density).toInt()
    private val palette = AppearanceOwner.palette(context)
    private val motion = AppearanceOwner.motion(context)
    /** Halo in the canvas colour: dark behind light ink, light behind dark ink. */
    private val halo = palette.canvas
    private fun TextView.withHalo() = apply { setShadowLayer(4f * density, 0f, 0f, halo) }
    private val header = LinearLayout(context)
    private val details = LinearLayout(context)
    private val autoScroll = TextView(context).withHalo().apply {
        text = "Autoscroll"
        textSize = 14f; setTextColor(palette.accent); gravity = Gravity.CENTER
        minHeight = dp(48); setPadding(dp(12), 0, dp(12), 0)
        includeFontPadding = false
        isClickable = true; isFocusable = true; visibility = GONE
        compoundDrawablePadding = dp(6)
        setOnClickListener { onAutoScroll?.invoke() }
        accessibilityDelegate = object : View.AccessibilityDelegate() {
            override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
                super.onInitializeAccessibilityNodeInfo(host, info); info.className = "android.widget.Button"
            }
        }
    }
    private val visit = number()
    private val today = number()
    private val sessionIcon = icon("session")
    private val todayIcon = icon("today")
    private val unlockHeading = TextView(context).withHalo().apply {
        setTextColor(palette.muted); textSize = 11f; text = "Session"; gravity = Gravity.CENTER
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    /** Shown instead of the counts while counting is paused; tapping resumes. */
    private val pausedLabel = TextView(context).withHalo().apply {
        text = "Tap to resume counting"; textSize = 14f; setTextColor(palette.text); visibility = GONE
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    var onResume: () -> Unit = {}
    var paused = false
        private set
    private val periods = TextView(context).apply {
        setTextColor(palette.muted); textSize = 11f; gravity = Gravity.CENTER; maxLines = 1
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    private val categoryRows = mutableMapOf<PageCategory, Triple<LinearLayout, ScrollingCountView, ScrollingCountView>>()
    var expanded = false
        private set
    private var autoControlAvailable = false
    private var autoControlRunning = false
    private var countingDescription: CharSequence = ""
    private var showIcons = true
    var moveCounter: (Float, Float) -> Unit = { _, _ -> }
    /** Drag lifecycle at screen coordinates, for the drop-to-hide target. Returns true when the drop hid the counter. */
    var onDragStart: () -> Unit = {}
    var onDragMove: (Float, Float) -> Unit = { _, _ -> }
    var onDragEnd: (Float, Float, Boolean) -> Boolean = { _, _, _ -> false }
    var resetPosition: () -> Unit = {}

    init {
        orientation = VERTICAL
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
        background = GradientDrawable().apply {
            // Translucent over the video (ADR-038), in the theme's colours.
            setColor(ColorUtils.setAlphaComponent(palette.surface, COLLAPSED_ALPHA)); cornerRadius = dp(24).toFloat()
            setStroke(dp(2), ColorUtils.blendARGB(palette.border, palette.text, .24f))
        }
        // No elevation: its shadow would show through the translucent fill. The 2 dp outline defines the shape and
        // is not clipped, so it keeps one width around the curves. Nothing inside draws to the edges.
        header.apply {
            gravity = Gravity.CENTER; minimumHeight = dp(48)
            setPadding(dp(14), 0, dp(14), 0)
            isClickable = true; isFocusable = true
            accessibilityLiveRegion = ACCESSIBILITY_LIVE_REGION_NONE
            addView(sessionIcon, LayoutParams(dp(20), dp(20)))
            addView(visit, LayoutParams(LayoutParams.WRAP_CONTENT, dp(48)).apply { marginStart = dp(6) })
            addView(View(context).apply { setBackgroundColor(palette.border) },
                LayoutParams(dp(1), dp(18)).apply { marginStart = dp(12); marginEnd = dp(12) })
            addView(todayIcon, LayoutParams(dp(20), dp(20)))
            addView(today, LayoutParams(LayoutParams.WRAP_CONTENT, dp(48)).apply { marginStart = dp(6) })
            addView(pausedLabel, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply { marginStart = dp(8) })
            setOnClickListener { if (paused) onResume() else setExpanded(!expanded) }
            var downX = 0f; var downY = 0f; var lastX = 0f; var lastY = 0f
            var dragging = false
            val slop = ViewConfiguration.get(context).scaledTouchSlop
            setOnTouchListener { target, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        downX = event.rawX; downY = event.rawY; lastX = downX; lastY = downY; dragging = false
                        true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        if (!dragging && (kotlin.math.abs(event.rawX - downX) > slop || kotlin.math.abs(event.rawY - downY) > slop)) {
                            dragging = true
                            onDragStart()
                        }
                        if (dragging) {
                            moveCounter(event.rawX - lastX, event.rawY - lastY); lastX = event.rawX; lastY = event.rawY
                            onDragMove(event.rawX, event.rawY)
                        }
                        true
                    }
                    MotionEvent.ACTION_UP -> {
                        if (dragging) {
                            if (!onDragEnd(event.rawX, event.rawY, true)) moveCounter(event.rawX - lastX, event.rawY - lastY)
                        } else target.performClick()
                        dragging = false; true
                    }
                    MotionEvent.ACTION_CANCEL -> {
                        if (dragging) onDragEnd(event.rawX, event.rawY, false)
                        dragging = false; true
                    }
                    else -> false
                }
            }
            val moves = listOf(Triple(View.generateViewId(), "Move counter left", Pair(-48f, 0f)),
                Triple(View.generateViewId(), "Move counter right", Pair(48f, 0f)),
                Triple(View.generateViewId(), "Move counter up", Pair(0f, -48f)),
                Triple(View.generateViewId(), "Move counter down", Pair(0f, 48f)))
            val resetAction = View.generateViewId()
            accessibilityDelegate = object : AccessibilityDelegate() {
                override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
                    super.onInitializeAccessibilityNodeInfo(host, info)
                    info.className = android.widget.Button::class.java.name
                    for ((id, label) in moves.map { Pair(it.first, it.second) })
                        info.addAction(AccessibilityNodeInfo.AccessibilityAction(id, label))
                    info.addAction(AccessibilityNodeInfo.AccessibilityAction(resetAction, "Move counter to top center"))
                }
                override fun performAccessibilityAction(host: View, action: Int, args: android.os.Bundle?): Boolean {
                    moves.firstOrNull { it.first == action }?.let {
                        moveCounter(it.third.first * density, it.third.second * density); return true
                    }
                    if (action == resetAction) { resetPosition(); return true }
                    return super.performAccessibilityAction(host, action, args)
                }
            }
        }
        addView(header, LayoutParams(LayoutParams.WRAP_CONTENT, dp(48)).apply { gravity = Gravity.CENTER_HORIZONTAL })
        details.apply {
            orientation = VERTICAL; visibility = GONE
            setPadding(dp(8), dp(4), dp(8), dp(6))
        }
        // Column headings aligned with the number columns of each row below.
        val headings = LinearLayout(context).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(2), dp(8), 0)
            importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
            addView(View(context), LayoutParams(0, 1, 1f))
            addView(unlockHeading, LayoutParams(dp(COLUMN), LayoutParams.WRAP_CONTENT))
            addView(periods, LayoutParams(dp(COLUMN), LayoutParams.WRAP_CONTENT))
        }
        details.addView(headings, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        val icons = mapOf(PageCategory.REEL to Pair("video", "Videos"), PageCategory.PHOTO to Pair("photo", "Photos"),
            PageCategory.AD to Pair("ad", "Ads"))
        for ((category, entry) in icons) {
            val (symbol, name) = entry
            val sessionValue = number(); val dayValue = number()
            val row = LinearLayout(context).apply {
                gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(36)
                importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
                isFocusable = true
                setPadding(dp(8), 0, dp(8), 0)
                addView(icon(symbol), LayoutParams(dp(20), dp(20)))
                addView(TextView(context).apply {
                    text = name; textSize = 12f; setTextColor(palette.muted)
                    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
                }, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(8) })
                addView(sessionValue, LayoutParams(dp(COLUMN), dp(36)))
                addView(dayValue, LayoutParams(dp(COLUMN), dp(36)))
            }
            categoryRows[category] = Triple(row, sessionValue, dayValue)
            details.addView(row, LayoutParams(LayoutParams.MATCH_PARENT, dp(36)))
        }
        val actions = LinearLayout(context).apply { gravity = Gravity.CENTER }
        for ((symbol, label, action) in listOf(Triple("dashboard", "Open dashboard", onOpen),
                Triple("pause", "Pause counting until resumed", onPause), Triple("hide", "Hide for this session; keep counting", onHide))) {
            actions.addView(icon(symbol).apply {
                isClickable = true; isFocusable = true
                importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
                contentDescription = label
                setPadding(dp(14), dp(14), dp(14), dp(14))
                setOnClickListener { action() }
            }, LayoutParams(dp(48), dp(48)))
        }
        details.addView(actions)
        addView(autoScroll, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply { gravity = Gravity.CENTER_HORIZONTAL })
        addView(details, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    }

    private fun number() = ScrollingCountView(context, palette.text, motion, halo)

    fun setAutoScrollControl(visible: Boolean, running: Boolean, ready: Boolean, allowed: Boolean = true) {
        val justStarted = running && !autoControlRunning
        autoControlAvailable = visible
        autoControlRunning = running
        if (justStarted) setExpanded(false)
        updateAutoVisibility()
        val icon = context.getDrawable(if (running) R.drawable.ic_autoscroll_pause else R.drawable.ic_autoscroll_play)
        icon?.mutate()?.setTint(palette.accent)
        icon?.setBounds(0, 0, dp(20), dp(20))
        autoScroll.setCompoundDrawablesRelative(null, null, icon, null)
        autoScroll.contentDescription = when {
            running && ready -> "Auto-scroll on. Tap to stop."
            running -> "Auto-scroll on, waiting for a supported player. Tap to stop."
            allowed -> "Auto-scroll off. Tap to start."
            else -> "Auto-scroll off. Review in Settings."
        }
        autoScroll.isEnabled = visible
        autoScroll.isSelected = running
    }

    private fun updateAutoVisibility() {
        autoScroll.isVisible = autoControlAvailable && (expanded || autoControlRunning)
        val height = dp(if (autoControlRunning && !expanded && !paused) 32 else 48)
        header.minimumHeight = height
        if (header.layoutParams.height != height) {
            header.layoutParams = (header.layoutParams as LayoutParams).apply { this.height = height }
            for (number in listOf(visit, today))
                number.layoutParams = (number.layoutParams as LayoutParams).apply { this.height = height }
        }
        autoScroll.minHeight = height
    }

    private fun icon(symbol: String) = SymbolView(context, symbol, palette).apply {
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    }

    /** Paused pill: hides the counts and the detail panel; the session icon shows a pause state. */
    fun setPausedState(value: Boolean) {
        if (paused == value) return
        paused = value
        if (value && expanded) setExpanded(false)
        for (child in listOf(visit, today)) child.visibility = if (value) GONE else VISIBLE
        todayIcon.isVisible = !value && showIcons
        (header.getChildAt(2))?.visibility = if (value) GONE else VISIBLE // divider
        pausedLabel.visibility = if (value) VISIBLE else GONE
        alpha = if (value) 0.85f else 1f
        updateAutoVisibility()
        updateHeaderDescription()
    }

    private fun updateHeaderDescription() {
        header.contentDescription = if (paused) "Counting paused. Double tap to resume." else countingDescription
    }

    fun setExpanded(value: Boolean) {
        expanded = value
        // The overlay window wraps its content; widen the whole counter so both columns fit.
        minimumWidth = if (value) dp(268) else 0
        details.visibility = if (value) VISIBLE else GONE
        updateAutoVisibility()
        val highlight = if (palette.outlinedSurfaces) palette.tint else palette.raised
        (background as GradientDrawable).setColor(
            if (value) ColorUtils.setAlphaComponent(highlight, EXPANDED_ALPHA)
            else ColorUtils.setAlphaComponent(palette.surface, COLLAPSED_ALPHA))
        header.isSelected = value
        if (android.os.Build.VERSION.SDK_INT >= 30)
            header.stateDescription = if (value) "Expanded" else "Collapsed"
    }

    fun update(state: ReelsCoordinator.OverlaySnapshot) {
        showIcons = state.showIcons
        sessionIcon.progress = state.breakProgress
        sessionIcon.visibility = if (state.showIcons || state.breakProgress >= 0) VISIBLE else GONE
        todayIcon.isVisible = !paused && showIcons
        for (number in listOf(visit, today)) {
            val params = number.layoutParams as LayoutParams
            val gap = if (state.showIcons) dp(6) else 0
            if (params.marginStart != gap) { params.marginStart = gap; number.layoutParams = params }
        }
        val scopeLabel = if (state.allAppsToday) "All observed apps today" else
            "${state.app.displayName} today"
        periods.text = if (state.allAppsToday) "Today" else "${state.app.displayName}"
        visit.update(state.visit, state.scrollBack)
        today.update(state.today, state.scrollBack)
        val adScope = if (state.includeRecognizedAds) "Recognized ads included." else "Recognized ads counted separately."
        countingDescription = "Estimated viewer pages. $adScope This unlock session across all observed apps ${state.visit}. $scopeLabel ${state.today}. Tap to expand or collapse statistics."
        updateHeaderDescription()
        val unclassified = state.categories.firstOrNull { it.category == PageCategory.UNCLASSIFIED }
        for (item in state.categories) categoryRows[item.category]?.let { (row, sessionValue, dayValue) ->
            // "Videos" includes items whose kind the adapter could not tell apart.
            val extraVisit = if (item.category == PageCategory.REEL) unclassified?.visit ?: 0 else 0
            val extraToday = if (item.category == PageCategory.REEL) unclassified?.today ?: 0 else 0
            sessionValue.update(item.visit + extraVisit, state.scrollBack); dayValue.update(item.today + extraToday, state.scrollBack)
            val label = when (item.category) {
                PageCategory.REEL -> "Video layouts"
                PageCategory.PHOTO -> "Photo or carousel pages"
                PageCategory.AD -> "Recognized image ads"
                else -> "Unclassified pages"
            }
            row.contentDescription = "$label. This unlock session across all observed apps ${item.visit + extraVisit}. $scopeLabel ${item.today + extraToday}. Partial estimates."
        }
    }

    private class SymbolView(context: Context, private val symbol: String, private val palette: NativePalette) : View(context) {
        /** -1 hides the ring; 0..1 fills it toward the next mindful break. */
        var progress = -1f
            set(value) { if (field != value) { field = value; invalidate() } }
        private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 2.4f; color = palette.track
        }
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 2.4f; strokeCap = Paint.Cap.ROUND
        }
        override fun getAccessibilityClassName(): CharSequence =
            if (isClickable) android.widget.Button::class.java.name else super.getAccessibilityClassName()
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = palette.accent; style = Paint.Style.STROKE; strokeWidth = 1.6f
            strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
            setShadowLayer(2.5f, 0f, 0f, ColorUtils.setAlphaComponent(palette.canvas, 230))
        }
        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val size = minOf(width - paddingLeft - paddingRight, height - paddingTop - paddingBottom).toFloat()
            if (size <= 0) return
            canvas.save()
            canvas.translate(paddingLeft + (width - paddingLeft - paddingRight - size) / 2,
                paddingTop + (height - paddingTop - paddingBottom - size) / 2)
            canvas.scale(size / 24, size / 24)
            fun line(x: Float, y: Float, xx: Float, yy: Float) = canvas.drawLine(x, y, xx, yy, paint)
            fun path(vararg points: Float) {
                val p = Path().apply { moveTo(points[0], points[1]); for (i in 2 until points.size step 2) lineTo(points[i], points[i + 1]) }
                canvas.drawPath(p, paint)
            }
            when (symbol) {
                "session" -> if (progress >= 0f) {
                    fill.color = if (progress >= 0.8f) palette.warn else palette.accent
                    canvas.drawCircle(12f, 12f, 10f, track)
                    canvas.drawArc(2f, 2f, 22f, 22f, -90f, 360f * progress.coerceIn(0.02f, 1f), false, fill)
                    path(12f, 7f, 12f, 12f, 15.5f, 14f)
                } else { canvas.drawArc(4f, 4f, 20f, 20f, -65f, 300f, false, paint)
                    path(3f, 5f, 4f, 10f, 9f, 9f); path(12f, 7f, 12f, 12f, 16f, 14f) }
                "today" -> { canvas.drawRoundRect(4f, 5f, 20f, 21f, 3f, 3f, paint)
                    line(8f, 3f, 8f, 7f); line(16f, 3f, 16f, 7f); line(4f, 10f, 20f, 10f)
                    canvas.drawCircle(12f, 15f, 1.5f, paint) }
                "video" -> { canvas.drawRoundRect(3f, 4f, 21f, 20f, 3f, 3f, paint); path(10f, 8f, 16f, 12f, 10f, 16f, 10f, 8f) }
                "photo" -> { canvas.drawRoundRect(3f, 4f, 21f, 20f, 3f, 3f, paint)
                    canvas.drawCircle(8f, 9f, 1.5f, paint); path(4f, 18f, 11f, 12f, 16f, 17f, 20f, 14f) }
                "ad" -> { path(4f, 10f, 9f, 10f, 19f, 5f, 19f, 19f, 9f, 14f, 4f, 14f, 4f, 10f)
                    path(8f, 14f, 9f, 20f, 12f, 20f, 11f, 15f) }
                "unknown" -> { canvas.drawCircle(12f, 12f, 9f, paint)
                    for (x in listOf(8f, 12f, 16f)) canvas.drawCircle(x, 12f, 0.6f, paint) }
                "dashboard" -> for (x in listOf(4f, 14f)) for (y in listOf(4f, 14f)) canvas.drawRoundRect(x, y, x+6, y+6, 1f, 1f, paint)
                "pause" -> { canvas.drawRoundRect(6f, 4f, 9f, 20f, 1f, 1f, paint); canvas.drawRoundRect(15f, 4f, 18f, 20f, 1f, 1f, paint) }
                "hide" -> { canvas.drawOval(3f, 7f, 21f, 17f, paint); canvas.drawCircle(12f, 12f, 3f, paint); line(3f, 3f, 21f, 21f) }
            }
            canvas.restore()
        }
    }

    private companion object {
        /** Width of each number column (Unlock, Today) so headings and counts share one centre line. */
        const val COLUMN = 64
        /** Background opacity over the video (ADR-038): collapsed glance, expanded details. */
        const val COLLAPSED_ALPHA = 96
        const val EXPANDED_ALPHA = 214
    }
}
