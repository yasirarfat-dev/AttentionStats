package com.attentionstats.appearance

import android.app.Activity
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.graphics.drawable.RippleDrawable
import android.graphics.drawable.StateListDrawable
import android.os.Build
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView

/** Native-owned transport/widget flows use the same generated semantic roles and geometry as the app. */
@Suppress("DEPRECATION")
internal class NativePage(private val activity: Activity) {
    private val density = activity.resources.displayMetrics.density
    private fun dp(value: Int) = (value * density).toInt()
    private fun gutter(width: Int) = (width - dp(716)).coerceAtLeast(0) / 2 + dp(18)
    private val bindings = mutableListOf<(NativePalette) -> Unit>()
    private val content = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(18), dp(48), dp(18), dp(32))
    }
    private val root = ScrollView(activity).apply { addView(content) }
    private var group: LinearLayout? = null

    init {
        // The top inset pads the scroll view itself (clipped), so content never scrolls under the status bar.
        root.clipToPadding = true
        root.setOnApplyWindowInsetsListener { _, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                // Edge-to-edge windows are no longer resized for the keyboard, so its inset pads the page too:
                // the scroll view ends at the top of the keyboard and the focused field is lifted into view.
                // The scroll view itself must end at the keyboard (a margin, not padding): ScrollView ignores its
                // own padding when deciding what is visible, so only a real size change keeps the focused field shown.
                val keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom.takeIf { it > bars.bottom } ?: 0
                val params = root.layoutParams as? ViewGroup.MarginLayoutParams
                val opened = keyboard > 0 && params != null && params.bottomMargin != keyboard
                // Both bars pad the clipped scroll view, so content never shows through either of them.
                root.setPadding(0, bars.top, 0, if (keyboard > 0) 0 else bars.bottom)
                val side = gutter(root.width - bars.left - bars.right)
                content.setPadding(side + bars.left, dp(16), side + bars.right, dp(32))
                if (params != null && params.bottomMargin != keyboard) { params.bottomMargin = keyboard; root.layoutParams = params }
                if (opened) root.post { root.post { revealFocused() } }
            } else {
                root.setPadding(0, insets.systemWindowInsetTop, 0, insets.systemWindowInsetBottom)
                val side = gutter(root.width)
                content.setPadding(side, dp(16), side, dp(32))
            }
            insets
        }
        root.addOnLayoutChangeListener { view, left, _, right, _, oldLeft, _, oldRight, _ ->
            if (right - left != oldRight - oldLeft) view.requestApplyInsets()
        }
        activity.setContentView(root)
        refresh()
    }
    /** Scrolls the focused field above the keyboard, with room below it for its error line and the next button. */
    private fun revealFocused() {
        val focused = activity.currentFocus ?: return
        if (!focused.isAttachedToWindow) return
        var parent = focused.parent
        while (parent is View && parent !== root) parent = parent.parent
        if (parent !== root) return
        // Taller than the viewport? ScrollView then aligns the top, so the field itself always stays in view.
        focused.requestRectangleOnScreen(android.graphics.Rect(0, -dp(12), focused.width, focused.height + dp(104)), false)
    }
    /** Compact back control above the title, matching the app's sub-pages: a chevron and the destination. */
    fun back(destination: String, action: () -> Unit) {
        group = null
        val link = TextView(activity).apply {
            text = "‹  $destination"; textSize = 16f; gravity = Gravity.CENTER_VERTICAL; minHeight = dp(48)
            setPadding(dp(2), 0, dp(14), 0); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            contentDescription = if (destination == "Back") destination else "Back to $destination"; isClickable = true; isFocusable = true; setOnClickListener { action() }
            accessibilityDelegate = object : View.AccessibilityDelegate() {
                override fun onInitializeAccessibilityNodeInfo(host: View, info: android.view.accessibility.AccessibilityNodeInfo) {
                    super.onInitializeAccessibilityNodeInfo(host, info); info.className = "android.widget.Button"
                }
            }
        }
        content.addView(link, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(2) })
        bind {
            link.setTextColor(it.accent)
            link.background = feedback(it, shape(Color.TRANSPARENT, Color.TRANSPARENT))
        }
    }
    private fun shape(fill: Int, border: Int, radius: Int = 24) = GradientDrawable().apply {
        cornerRadius = dp(radius).toFloat(); setColor(fill); setStroke(dp(1), border)
    }
    private fun feedback(palette: NativePalette, background: GradientDrawable) = RippleDrawable(
        ColorStateList.valueOf(androidx.core.graphics.ColorUtils.setAlphaComponent(palette.text, 32)),
        background, shape(Color.WHITE, Color.WHITE, 24),
    )
    private fun add(view: View, parent: LinearLayout = group ?: content, gap: Int = 12) {
        parent.addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(gap) })
    }
    private fun bind(action: (NativePalette) -> Unit) { bindings.add(action); action(AppearanceOwner.palette(activity)) }
    private fun ensureGroup(): LinearLayout {
        group?.let { return it }
        return LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(20), dp(20), dp(8))
            add(this, content, 14)
            bind { background = shape(it.surface, it.border) }
            group = this
        }
    }
    /** Headings are authored in title case and keep their casing. */
    private fun capitalizeFirst(value: String) = value.replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
    fun text(value: String, size: Float = 15f): TextView {
        if (size >= 24) {
            group = null
            return TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
                text = capitalizeFirst(value); textSize = 34f; letterSpacing = -.025f
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
                add(this, content, 22); bind { setTextColor(it.text) }
            }
        }
        if (size >= 20) {
            group = null
            val heading = TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
                text = capitalizeFirst(value); textSize = 13f; letterSpacing = .015f
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL); setPadding(dp(4), dp(10), 0, dp(2))
                if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
            }
            add(heading, content, 10); bind { heading.setTextColor(it.muted) }
            return heading
        }
        return TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
            text = value; textSize = size; setLineSpacing(dp(3).toFloat(), 1.05f)
            add(this, ensureGroup()); bind { setTextColor(it.muted) }
        }
    }
    fun button(label: String, filled: Boolean = false, action: () -> Unit) {
        val button = TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
            text = capitalizeFirst(label); textSize = 16f; gravity = Gravity.CENTER; minHeight = dp(52)
            setPadding(dp(18), dp(12), dp(18), dp(12)); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            isClickable = true; isFocusable = true; setOnClickListener { action() }
            accessibilityDelegate = object : View.AccessibilityDelegate() {
                override fun onInitializeAccessibilityNodeInfo(host: View, info: android.view.accessibility.AccessibilityNodeInfo) {
                    super.onInitializeAccessibilityNodeInfo(host, info); info.className = "android.widget.Button"
                }
            }
        }
        add(button, ensureGroup())
        bind {
            val outlined = it.outlinedSurfaces
            val fill = if (outlined) it.control else if (filled) it.accentFill else it.accentSoft
            val stroke = if (!outlined) Color.TRANSPARENT else if (filled) it.accent else it.border
            button.background = feedback(it, shape(fill, stroke, 28))
            button.setTextColor(if (filled && !outlined) it.onAccent else it.accent)
        }
    }
    fun toggle(view: Switch) {
        view.text = capitalizeFirst(view.text.toString()); view.textSize = 16f; view.minHeight = dp(56); view.setPadding(0, dp(8), 0, dp(8))
        add(view, ensureGroup())
        bind {
            view.setTextColor(it.text)
            styleSwitch(view, it)
        }
    }
    /** Card-owned help. Opening it never changes the underlying draft or preferences. */
    fun section(title: String, detail: String) {
        group = null
        help(ensureGroup(), title, detail)
    }
    private fun help(parent: LinearLayout, title: String, detail: String) {
        val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val heading = TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
            text = capitalizeFirst(title); textSize = 16f; typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
        }
        row.addView(heading, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val body = TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
            text = detail; textSize = 14f; setLineSpacing(dp(3).toFloat(), 1.05f)
            setPadding(0, dp(8), 0, dp(8)); visibility = View.GONE
        }
        val info = TextView(activity).apply {
            breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED; hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE;
            text = "ⓘ"; textSize = 24f; gravity = Gravity.CENTER; minWidth = dp(48); minHeight = dp(48)
            contentDescription = "About $title"; isClickable = true; isFocusable = true
            setOnClickListener {
                body.visibility = if (body.visibility == View.VISIBLE) View.GONE else View.VISIBLE
                if (Build.VERSION.SDK_INT >= 30) stateDescription = if (body.visibility == View.VISIBLE) "Expanded" else "Collapsed"
            }
            if (Build.VERSION.SDK_INT >= 30) stateDescription = "Collapsed"
            accessibilityDelegate = object : View.AccessibilityDelegate() {
                override fun onInitializeAccessibilityNodeInfo(host: View, info: android.view.accessibility.AccessibilityNodeInfo) {
                    super.onInitializeAccessibilityNodeInfo(host, info); info.className = "android.widget.Button"
                }
            }
        }
        row.addView(info, LinearLayout.LayoutParams(dp(48), dp(48)))
        add(row, parent, 4); add(body, parent, 4)
        bind { heading.setTextColor(it.text); info.setTextColor(it.accent); body.setTextColor(it.muted) }
    }
    fun choice(title: String, detail: String, selected: Boolean, action: () -> Unit) {
        group = null
        val card = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(18), dp(20), dp(18))
            isClickable = true; isFocusable = true; isSelected = selected
            contentDescription = title
            isSelected = selected
            setOnClickListener { action() }
        }
        help(card, if (selected) "$title (selected)" else title, detail)
        add(card, content, 10)
        bind {
            val fill = if (it.outlinedSurfaces) it.control else if (selected) it.accentSoft else it.surface
            card.background = feedback(it, shape(fill, if (selected) it.accent else it.border))
        }
    }
    /** A fixed-height view inside the current card, so a following button shares that card. */
    fun customInGroup(view: View, heightDp: Int) {
        ensureGroup().addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(heightDp)).apply { bottomMargin = dp(12) })
    }
    fun custom(view: View, heightDp: Int) {
        group = null
        content.addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(heightDp)).apply { bottomMargin = dp(14) })
    }
    fun flexible(view: View) {
        group = null
        content.addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(14) })
    }
    fun refresh() {
        val palette = AppearanceOwner.palette(activity)
        root.setBackgroundColor(palette.canvas)
        AppearanceOwner.paintWindow(activity, palette.canvas)
        bindings.forEach { it(palette) }
    }
}

internal fun styleSwitch(view: Switch, palette: NativePalette) {
    val density = view.resources.displayMetrics.density
    fun dp(value: Int) = (value * density).toInt()
    fun capsule(width: Int, height: Int, fill: Int) = GradientDrawable().apply {
        setSize(dp(width), dp(height))
        cornerRadius = dp(height) / 2f
        setColor(fill)
    }
    view.trackTintList = null
    view.thumbTintList = null
    view.switchMinWidth = dp(50)
    view.splitTrack = false
    val outlined = palette.outlinedSurfaces
    fun track(checked: Boolean) = capsule(50, 30, if (outlined) palette.control else if (checked) palette.accentFill else palette.track).apply {
        if (outlined) setStroke(dp(1).coerceAtLeast(1), if (checked) palette.accent else palette.border)
    }
    fun thumb(fill: Int) = capsule(24, 24, fill).apply {
        if (!outlined) setStroke(dp(1).coerceAtLeast(1), palette.border)
    }
    view.trackDrawable = StateListDrawable().apply {
        addState(intArrayOf(android.R.attr.state_checked), track(true))
        addState(intArrayOf(), track(false))
    }
    val thumbDrawable = if (outlined) StateListDrawable().apply {
        addState(intArrayOf(android.R.attr.state_checked), thumb(palette.accent))
        addState(intArrayOf(), thumb(palette.muted))
    } else thumb(Color.WHITE)
    view.thumbDrawable = InsetDrawable(thumbDrawable, dp(3))
}
