package com.attentionstats.reels

import android.animation.AnimatorSet
import android.animation.ObjectAnimator
import android.animation.StateListAnimator
import android.animation.TimeInterpolator
import android.animation.ValueAnimator
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PathMeasure
import android.graphics.PixelFormat
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.animation.LinearInterpolator
import android.view.animation.PathInterpolator
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import com.attentionstats.appearance.AppearanceOwner
import com.attentionstats.localization.BudgetCoverCopy
import com.attentionstats.localization.OpeningPauseCopy
import java.text.NumberFormat
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * A warm invitation out of short videos. Touches stay inside this window; the caller
 * leaves system navigation reachable. Every primary exit is immediate, including
 * during the optional celebration. Only the secondary action waits for the session.
 *
 * Breaks and opening pauses are a card over the paused app (frosted where Android composes
 * cross-window blur); blocks fill the window. Both are drawn in the person's own theme hue.
 */
internal class InterventionOverlay(
    context: Context,
    private val mode: Mode,
    private val headline: String,
    private val detail: String,
    private val waitSeconds: Int,
    private val primaryLabel: String,
    private val secondaryLabel: String,
    private val onPrimary: () -> Unit,
    private val onSecondary: () -> Unit,
    private val elapsedRealtime: () -> Long = SystemClock::elapsedRealtime,
    private val compact: Boolean = false,
    private val stats: Stats? = null,
    /** A "Do something real" choice: leaves for Home. Defaults to the primary action. */
    private val onChoice: () -> Unit = onPrimary,
    /**
     * Covers that grant time: the secondary action becomes one "− Allow 5 min +" control (ADR-122). Minus, plus or a
     * sideways swipe on the button change the minutes in steps of 5 (5 to 15); tapping the button allows them.
     */
    private val onAllow: ((Int) -> Unit)? = null,
    private val openingCopy: OpeningPauseCopy? = null,
    private val budgetCopy: BudgetCoverCopy? = null,
) : FrameLayout(context) {
    enum class Mode { BREAK, BLOCK, ENTRY }
    data class Stats(val sessionVideos: Long, val todayVideos: Long, val sessionMinutes: Int)

    /**
     * A deep, calm scene in the hue of the person's own accent (or custom colour), so a cover always belongs to the
     * theme they chose; neutral accents such as Graphite get a quiet slate. [deep] and [mid] stay at or below 19%
     * lightness, so white text keeps well over 4.5:1 everywhere. Each break turns the hue a few degrees.
     */
    private data class Scene(val deep: Int, val mid: Int, val glow: Int, val warm: Int, val ink: Int)
    private fun themedScene(visual: Int): Scene {
        val hsl = FloatArray(3)
        ColorUtils.colorToHSL(AppearanceOwner.palette(context).accent, hsl)
        val neutral = hsl[1] < .18f
        val hue = (if (neutral) 224f else hsl[0]) + listOf(0f, 12f, -10f, 22f)[visual.mod(4)]
        val saturation = if (neutral) .24f else hsl[1].coerceIn(.35f, .7f)
        fun color(h: Float, s: Float, l: Float) = ColorUtils.HSLToColor(floatArrayOf((h + 720f) % 360f, s.coerceIn(0f, 1f), l))
        return Scene(deep = color(hue, saturation * .62f, .065f), mid = color(hue + 14f, saturation * .9f, .185f),
            glow = color(hue, maxOf(saturation, if (neutral) .34f else .55f), .76f),
            warm = color(hue + 40f, maxOf(saturation, if (neutral) .3f else .5f), .68f),
            ink = color(hue, saturation * .9f, .17f))
    }
    private val ink = Color.WHITE
    private val inkSoft = alpha(Color.WHITE, 196)
    private val inkFaint = alpha(Color.WHITE, 156)
    private val density = resources.displayMetrics.density
    /**
     * Fit to the window like viewport units: every size below is multiplied by [scale], chosen (with [trim],
     * how many optional lines are left out) so the whole screen and its buttons fit without scrolling.
     */
    private var scale = 1f
    private var trim = 0
    private var fitted = 0L
    private fun dp(value: Int) = (value * density * scale).toInt()
    /** Unscaled, for outer margins and minimum touch targets. */
    private fun px(value: Int) = (value * density).toInt()
    private fun motion() = AppearanceOwner.motion(context)
    private val handler = Handler(Looper.getMainLooper())
    private val animators = mutableListOf<ValueAnimator>()
    private val template = run {
        val prefs = context.getSharedPreferences("break-presentations", Context.MODE_PRIVATE)
        val next = prefs.getInt("next", 0).coerceAtLeast(0)
        prefs.edit().putInt("next", (next + 1) % BreakTemplates.all.size).apply()
        BreakTemplates.all[next % BreakTemplates.all.size]
    }
    private val choices = context.getSharedPreferences("real-life-choices", Context.MODE_PRIVATE)
    private val localizedNumbers = (openingCopy?.locale ?: budgetCopy?.locale)?.let(NumberFormat::getIntegerInstance)
    private val scene = themedScene(template.visual)
    private val floating = mode != Mode.BLOCK
    /** Frosted glass behind the floating card where the device composes cross-window blur (Android 12+). */
    val blursBehind: Boolean = floating && !compact && Build.VERSION.SDK_INT >= 31 &&
        context.getSystemService(WindowManager::class.java)?.isCrossWindowBlurEnabled == true
    // Breaks and pauses guide the breath; a block shows a slow halo around its count.
    private val orb = BreathingOrb(context, floating, scene.glow, scene.warm)
    private val column = LinearLayout(context)
    private val scroll = ScrollView(context)
    private val drift = DriftingBackground(context)
    private var card: FrameLayout? = null
    private lateinit var secondary: Button
    private var countdown: Capsule? = null
    private var allowMinutes = ALLOW_STEP
    private var fewer: Button? = null
    private var more: Button? = null
    private var hero: TextView? = null
    private var phaseLabel: TextView? = null
    private var breathDots: BreathDots? = null
    private val waitMs = if (compact) 0L else waitSeconds * 1000L
    private val session = org.attentionstats.protection.InterventionSession(waitMs)
    private var startedAt = 0L
    private var entered = false
    private var finished = false
    private var celebrating = false

    init {
        isClickable = true // Consume empty space as well as controls.
        isFocusable = true
        column.orientation = LinearLayout.VERTICAL
        column.gravity = Gravity.CENTER
        scroll.isFillViewport = true
        scroll.isClickable = true
        scroll.isVerticalScrollBarEnabled = false
        scroll.overScrollMode = OVER_SCROLL_NEVER
        scroll.addView(column, FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
        if (floating) {
            // A calm card over the paused video, with even margins on every side.
            setBackgroundColor(alpha(Color.BLACK, if (blursBehind) 104 else 158))
            val surface = FrameLayout(context).apply {
                background = Capsule(scene.deep, px(30).toFloat())
                foreground = Capsule(Color.TRANSPARENT, px(30).toFloat(), alpha(Color.WHITE, 26), density)
                outlineProvider = android.view.ViewOutlineProvider.BACKGROUND
                clipToOutline = true
                elevation = px(24).toFloat()
            }
            surface.addView(drift, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
            surface.addView(scroll, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER))
            // Phone width on phones; a readable column on tablets and unfolded screens.
            val widthDp = resources.displayMetrics.widthPixels / density
            addView(surface, LayoutParams(if (widthDp > 560) px(460) else LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT,
                Gravity.CENTER).apply {
                val side = px(16); marginStart = side; marginEnd = side; topMargin = px(16); bottomMargin = px(16)
            })
            card = surface
        } else {
            setBackgroundColor(scene.deep)
            addView(drift, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
            addView(scroll, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT, Gravity.CENTER))
        }
        orb.onPhase = ::showPhase
        orb.onBreath = { breathDots?.completed = it }
        build()
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
    }

    /** (Re)creates the content at the current [scale] and [trim]; the orb, scene and session carry over. */
    private fun build() {
        column.removeAllViews()
        (orb.parent as? ViewGroup)?.removeView(orb)
        hero = null; phaseLabel = null; breathDots = null; countdown = null
        column.setPadding(dp(24), dp(if (compact) 22 else 30), dp(24), dp(if (compact) 20 else if (floating) 24 else 28))
        // A block keeps its actions at the bottom, within reach of the thumb, and centres the rest above them.
        val pinned = !floating && !compact
        if (pinned) column.addView(View(context), LinearLayout.LayoutParams(0, 0, 1f))
        if (floating) {
            // A smaller guide on shorter screens keeps both actions in view without scrolling.
            val heightDp = resources.displayMetrics.heightPixels / density
            val size = if (compact) 116 else (heightDp * .17f).toInt().coerceIn(124, 196)
            orb.importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
            orb.contentDescription = openingCopy?.breathingDescription
                ?: "Breathing guide: breathe in for 4 seconds, hold for 2, breathe out for 6."
            column.addView(orb, LinearLayout.LayoutParams(dp(size), dp(size)).apply { gravity = Gravity.CENTER_HORIZONTAL })
            val steps = openingCopy?.breathingSteps ?: "In for 4\nHold for 2\nOut for 6"
            phaseLabel = text(if (motion()) breathingLabel(orb.phase) else steps, if (compact) 17f else 19f,
                ink, weight = 500).apply { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO }
            column.addView(phaseLabel, wrap(14))
            if (motion()) breathDots = BreathDots(context).also {
                it.completed = orb.breaths
                column.addView(it, LinearLayout.LayoutParams(dp(40), maxOf(dp(6), px(5))).apply {
                    gravity = Gravity.CENTER_HORIZONTAL; topMargin = dp(10)
                })
            }
            if (trim < 3 && mode == Mode.BREAK) column.addView(text("Follow the circle for three slow breaths", 14f, inkFaint), wrap(10))
        } else if (!compact) {
            val size = 176
            val frame = FrameLayout(context)
            orb.importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
            frame.addView(orb, LayoutParams(dp(size), dp(size), Gravity.CENTER))
            val value = stats
            if (value != null) {
                hero = text(formatCount(value.sessionVideos), 56f, ink, weight = 600).apply {
                    // Announce the final value, never every frame of the animation.
                    contentDescription = formatCount(value.sessionVideos)
                    fontFeatureSettings = "tnum"
                    letterSpacing = -.02f
                }
                frame.addView(hero, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER))
            } else frame.addView(ImageView(context).apply {
                setImageResource(com.attentionstats.R.drawable.ic_focus_tile)
                imageTintList = ColorStateList.valueOf(ink)
                importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
            }, LayoutParams(dp(40), dp(40), Gravity.CENTER))
            column.addView(frame, LinearLayout.LayoutParams(dp(size), dp(size)).apply { gravity = Gravity.CENTER_HORIZONTAL })
            stats?.let {
                val minutes = if (it.sessionMinutes > 0) "\n${it.sessionMinutes} min of video time" else ""
                column.addView(text(budgetCopy?.visitCount ?: "short videos since you unlocked$minutes", 14f, inkFaint), wrap(6))
            }
        }
        column.addView(text(headline, if (compact) 22f else 28f, ink, weight = 600).apply {
            letterSpacing = -.01f
            contentDescription = headline
            accessibilityLiveRegion = ACCESSIBILITY_LIVE_REGION_POLITE
        }, wrap(if (floating) 18 else 22))
        column.addView(text(detail, 16f, inkSoft), wrap(8))
        if (!compact && trim < 2) stats?.let { value ->
            Perspective.distance(value.todayVideos)?.let {
                pill(it.text)
            }
            if (value.sessionMinutes >= 5) {
                Perspective.achievements(value.sessionMinutes * 60_000L, 1, System.currentTimeMillis() / 86_400_000L)
                    .firstOrNull()?.let { pill("In those ${value.sessionMinutes} minutes you could have ${it.text}.") }
            }
        }
        if (!compact) addChoices()
        if (!compact && trim < 1) column.addView(text(openingCopy?.prompt ?: template.prompt, 15f, inkFaint), wrap(18))
        if (pinned) column.addView(View(context), LinearLayout.LayoutParams(0, 0, 1f))
        column.addView(button(primaryLabel, Look.PRIMARY, action = ::choosePrimary), wrap(if (compact) 18 else 24))
        val allow = onAllow
        if (allow == null) {
            fewer = null; more = null
            secondary = button(secondaryLabel, Look.GLASS) {
                if (session.choose(elapsedRealtime(), waitRequired = true)) { finish(); onSecondary() }
            }
            countdown = secondary.background as? Capsule
            column.addView(secondary, wrap(10))
        } else column.addView(allowControl(allow), wrap(10))
    }

    /** One row: minus, the allow button that carries the minutes, plus. Never a second step. */
    @android.annotation.SuppressLint("ClickableViewAccessibility") // Taps still reach performClick; ± are the accessible path.
    private fun allowControl(allow: (Int) -> Unit) = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        isBaselineAligned = false // The larger − and + glyphs would otherwise push the middle pill down.
        // One fixed height for all three, with round ends, so no edge is clipped by the row.
        val side = maxOf(px(48), dp(54))
        fun round(view: Button) = view.apply { minHeight = side; minimumHeight = side; setPadding(dp(8), 0, dp(8), 0) }
        fun step(delta: Int) {
            val next = (allowMinutes + delta).coerceIn(ALLOW_STEP, ALLOW_MAX)
            if (next == allowMinutes) return
            allowMinutes = next; tick(schedule = false) // The button is a polite live region: the new minutes are read out.
        }
        fewer = button("−", Look.GLASS) { step(-ALLOW_STEP) }.apply {
            contentDescription = budgetCopy?.fewer ?: "Fewer minutes"
            textSize = 22f * scale.coerceAtLeast(.85f)
            typeface = face(400)
        }
        more = button("+", Look.GLASS) { step(ALLOW_STEP) }.apply {
            contentDescription = budgetCopy?.more ?: "More minutes"
            textSize = 22f * scale.coerceAtLeast(.85f)
            typeface = face(400)
        }
        secondary = button(allowText(), Look.GLASS) {
            if (session.choose(elapsedRealtime(), waitRequired = true)) { finish(); allow(allowMinutes) }
        }
        countdown = secondary.background as? Capsule
        secondary.accessibilityLiveRegion = ACCESSIBILITY_LIVE_REGION_POLITE
        // A sideways swipe on the button changes the minutes too; a tap still allows them.
        var downX = 0f; var downY = 0f
        secondary.setOnTouchListener { view, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> { downX = event.x; downY = event.y; false }
                MotionEvent.ACTION_UP -> {
                    val dx = event.x - downX
                    if (kotlin.math.abs(dx) > px(36) && kotlin.math.abs(dx) > 1.5f * kotlin.math.abs(event.y - downY)) {
                        val cancel = MotionEvent.obtain(event).apply { action = MotionEvent.ACTION_CANCEL }
                        try { view.onTouchEvent(cancel) } finally { cancel.recycle() }
                        step(if (dx > 0) ALLOW_STEP else -ALLOW_STEP); true
                    } else false
                }
                else -> false
            }
        }
        listOf(fewer!!, secondary, more!!).forEach(::round)
        addView(fewer, LinearLayout.LayoutParams(side, side))
        addView(secondary, LinearLayout.LayoutParams(0, side, 1f).apply { marginStart = dp(8); marginEnd = dp(8) })
        addView(more, LinearLayout.LayoutParams(side, side))
    }
    private fun allowanceText(template: String?, fallback: String) =
        template?.replace("{minutes}", formatCount(allowMinutes.toLong())) ?: fallback

    private fun allowText() = allowanceText(budgetCopy?.allow, "Allow $allowMinutes min")

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        val key = (w.toLong() shl 32) or h.toLong()
        if (w > 0 && h > 0 && key != fitted) { fitted = key; post { fit(w, h) } }
    }

    /**
     * Leaves out optional lines first (the closing prompt, the comparison pills, the small helper lines), then
     * shrinks every size in steps until the content fits the window. Scrolling stays only as a last resort.
     */
    private fun fit(w: Int, h: Int) {
        if (finished || celebrating || !isAttachedToWindow) return
        val cardWidth = card?.layoutParams?.width?.takeIf { it > 0 } ?: Int.MAX_VALUE
        val width = if (floating) minOf(w - px(32), cardWidth) else w
        val height = if (floating) h - px(32) else h
        // trim 4 keeps one row of real-life choices, trim 5 leaves them out; the two actions always stay.
        val steps = listOf(0 to 1f, 1 to 1f, 2 to 1f, 3 to 1f, 3 to .92f, 3 to .85f, 4 to .85f, 4 to .78f, 4 to .72f,
            5 to .72f, 5 to .66f, 5 to .6f)
        for ((t, s) in steps) {
            trim = t; scale = s
            build(); tick(schedule = false)
            column.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED))
            if (column.measuredHeight <= height) break
        }
        scroll.scrollTo(0, 0)
        if (!entered) { entered = true; cascade() }
    }

    /** The content settles in from top to bottom once, after the first fitting. */
    private fun cascade() {
        if (!motion()) return
        for (index in 0 until column.childCount) {
            val child = column.getChildAt(index)
            child.alpha = 0f
            child.animate().alpha(1f).setStartDelay(minOf(index * 28L, 300L)).setDuration(260).setInterpolator(SETTLE).start()
        }
    }

    private fun formatCount(value: Long) = (localizedNumbers ?: NumberFormat.getIntegerInstance()).format(value)

    private enum class BreathPhase { IN, HOLD, OUT }

    private fun breathingLabel(phase: BreathPhase): String = when (phase) {
        BreathPhase.IN -> openingCopy?.inhale ?: "Breathe in"
        BreathPhase.HOLD -> openingCopy?.hold ?: "Hold"
        BreathPhase.OUT -> openingCopy?.exhale ?: "Breathe out"
    }

    /** The guide's words cross-fade with a slight lift, in time with the circle. */
    private fun showPhase(phase: BreathPhase) {
        val label = phaseLabel ?: return
        val next = breathingLabel(phase)
        if (label.text.toString() == next) return
        label.animate().cancel()
        if (!motion()) { label.text = next; label.alpha = 1f; label.translationY = 0f; return }
        val lift = dp(5).toFloat()
        label.animate().alpha(0f).translationY(-lift).setStartDelay(0).setDuration(170).setInterpolator(SETTLE).withEndAction {
            label.text = next; label.translationY = lift
            label.animate().alpha(1f).translationY(0f).setDuration(360).setInterpolator(SETTLE).start()
        }.start()
    }

    private fun pill(value: String) {
        column.addView(text(value, 15f, alpha(Color.WHITE, 230)).apply {
            background = Capsule(alpha(Color.WHITE, 20), dp(18).toFloat(), alpha(Color.WHITE, 24), density)
            setPadding(dp(16), dp(12), dp(16), dp(12))
        }, wrap(12))
    }

    private fun addChoices() {
        if (trim >= 5) return
        column.addView(text(openingCopy?.choicesTitle ?: "Do Something Real", 17f, ink, weight = 600), wrap(22))
        val count = choices.getLong("count", 0)
        if (count >= 1 && trim < 3) {
            val amount = formatCount(count)
            val caption = openingCopy?.choicesCount?.replace("{count}", amount)
                ?: if (count == 1L) "You've chosen real life once" else "You've chosen real life $amount times"
            column.addView(text(caption, 13f, inkFaint), wrap(4))
        }
        val labels = listOf("Walk", "Read", "Drink water", "Stretch", "Call someone", "Step outside")
        val names = listOf("walk", "read", "drink water", "stretch", "call someone", "step outside")
        val icons = listOf(com.attentionstats.R.drawable.ic_real_walk, com.attentionstats.R.drawable.ic_real_read,
            com.attentionstats.R.drawable.ic_real_water, com.attentionstats.R.drawable.ic_real_stretch,
            com.attentionstats.R.drawable.ic_real_call, com.attentionstats.R.drawable.ic_real_outside)
        val responses = listOf("Ten minutes outside clears the head.", "One chapter. Your mind will thank you.",
            "Water first. Then the next good thing.", "Loosen the shoulders, straighten the back.",
            "A real voice beats a hundred videos.", "Fresh air and daylight reset your focus.")
        for (rowIndex in 0..(if (trim >= 4) 0 else 1)) {
            val row = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
            for (col in 0..2) {
                val index = rowIndex * 3 + col
                val activity = openingCopy?.activities?.get(index)
                val label = activity?.label ?: labels[index]
                row.addView(button(label, Look.TILE) { celebrate(activity?.response ?: responses[index]) }.apply {
                    textSize = 13.5f * scale
                    contentDescription = openingCopy?.choiceDescription?.replace("{choice}", label)
                        ?: "Choose ${names[index]}, leaves short videos"
                    // A Lucide line icon above the label, tinted like the text.
                    val icon = context.getDrawable(icons[index])?.mutate()?.apply {
                        setTint(ink); setBounds(0, 0, dp(22), dp(22))
                    }
                    setCompoundDrawablesRelative(null, icon, null, null)
                    compoundDrawablePadding = dp(7)
                    setPadding(dp(6), dp(14), dp(6), dp(12))
                }, LinearLayout.LayoutParams(0, LayoutParams.MATCH_PARENT, 1f).apply {
                    if (col > 0) marginStart = dp(8)
                })
            }
            column.addView(row, wrap(if (rowIndex == 0) 12 else 8))
        }
    }

    private fun choosePrimary() {
        if (finished) return
        if (celebrating || session.choose(elapsedRealtime(), waitRequired = false)) {
            finish()
            if (celebrating) onChoice() else onPrimary()
        }
    }

    private fun celebrate(response: String) {
        if (finished || celebrating || !session.choose(elapsedRealtime(), waitRequired = false)) return
        celebrating = true
        val count = choices.getLong("count", 0).coerceAtLeast(0)
        choices.edit().putLong("count", if (count == Long.MAX_VALUE) count else count + 1).apply()
        if (!motion()) { choosePrimary(); return }
        // The choice has already passed the immediate session gate. Keep an immediate exit
        // visible throughout the celebration rather than making the animation a new gate.
        cancelContentAnimations()
        // The card eases to its new, shorter height instead of jumping.
        val resize = { group: ViewGroup ->
            group.layoutTransition = android.animation.LayoutTransition().apply {
                disableTransitionType(android.animation.LayoutTransition.APPEARING)
                disableTransitionType(android.animation.LayoutTransition.DISAPPEARING)
                disableTransitionType(android.animation.LayoutTransition.CHANGE_APPEARING)
                disableTransitionType(android.animation.LayoutTransition.CHANGE_DISAPPEARING)
                enableTransitionType(android.animation.LayoutTransition.CHANGING)
                setDuration(android.animation.LayoutTransition.CHANGING, 340)
                setInterpolator(android.animation.LayoutTransition.CHANGING, SETTLE)
            }
        }
        card?.let { resize(this); resize(it); resize(scroll) }
        column.removeAllViews()
        val check = CheckMark(context)
        column.addView(check, LinearLayout.LayoutParams(dp(76), dp(76)).apply { gravity = Gravity.CENTER_HORIZONTAL })
        val headline = openingCopy?.celebration ?: "Go for it."
        column.addView(text(headline, 32f, ink, weight = 600).apply {
            letterSpacing = -.01f
            accessibilityLiveRegion = ACCESSIBILITY_LIVE_REGION_POLITE
            contentDescription = "$headline $response"
        }, wrap(20))
        column.addView(text(response, 18f, inkSoft), wrap(10))
        column.addView(button(primaryLabel, Look.PRIMARY, action = ::choosePrimary), wrap(28))
        scroll.scrollTo(0, 0)
        animateValue(300, SETTLE) {
            column.alpha = it
            column.scaleX = .95f + .05f * it
            column.scaleY = .95f + .05f * it
        }
        animateValue(620, LinearInterpolator()) { check.progress = it }
        handler.postDelayed({ if (!finished) choosePrimary() }, 1_300)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (finished) return
        startedAt = elapsedRealtime()
        session.start(startedAt)
        scroll.post { scroll.scrollTo(0, 0) } // Start at the breathing guide, not a focused button.
        tick()
        orb.start()
        drift.start()
        val surface = card
        if (surface != null) animateValue(380, SETTLE) {
            // The card rises and settles like a sheet over the dimmed app.
            surface.alpha = minOf(1f, it * 1.8f)
            surface.scaleX = .95f + .05f * it
            surface.scaleY = .95f + .05f * it
            surface.translationY = dp(24) * (1f - it)
        } else animateValue(320, SETTLE) {
            column.alpha = it
            column.translationY = dp(16) * (1f - it)
        }
        val value = stats
        if (hero != null && value != null) animateValue(900, SETTLE) {
            hero?.text = formatCount(if (it >= 1f) value.sessionVideos else (value.sessionVideos * it.toDouble()).toLong())
        }
    }

    /** All finite animations reach their final state immediately when motion is disabled. */
    private fun animateValue(durationMs: Long, easing: TimeInterpolator, frame: (Float) -> Unit) {
        if (!motion()) { frame(1f); return }
        frame(0f)
        val animator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = durationMs
            interpolator = easing
            addUpdateListener {
                if (!motion()) { cancel(); frame(1f) }
                else frame(it.animatedValue as Float)
            }
        }
        animators.add(animator)
        animator.start()
    }

    private fun cancelContentAnimations() {
        animators.forEach { it.cancel() }
        animators.clear()
        column.animate().cancel()
        column.alpha = 1f
        column.translationY = 0f
        column.scaleX = 1f
        column.scaleY = 1f
        for (index in 0 until column.childCount) column.getChildAt(index).apply { animate().cancel(); alpha = 1f }
        card?.apply { alpha = 1f; scaleX = 1f; scaleY = 1f; translationY = 0f }
    }

    private fun wrap(top: Int) = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }

    private fun face(weight: Int): Typeface = if (Build.VERSION.SDK_INT >= 28) Typeface.create(Typeface.DEFAULT, weight, false)
        else if (weight >= 600) Typeface.DEFAULT_BOLD
        else if (weight >= 500) Typeface.create("sans-serif-medium", Typeface.NORMAL) else Typeface.DEFAULT

    /**
     * Centred copy: balanced line breaks (no single orphaned word) and, for short multi-sentence text,
     * one sentence per line so the block reads evenly.
     */
    private fun text(value: String, size: Float, color: Int, weight: Int = 400) = TextView(context).apply {
        text = if (value.length <= 160) value.replace(Regex("([.?!]) (?=[A-Z0-9])"), "$1\n") else value
        textSize = size * scale; setTextColor(color); gravity = Gravity.CENTER
        breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED
        hyphenationFrequency = android.text.Layout.HYPHENATION_FREQUENCY_NONE
        typeface = face(weight)
        setLineSpacing(0f, if (size >= 24f) 1.08f else 1.2f)
    }

    private enum class Look { PRIMARY, GLASS, TILE }

    /** Capsule buttons: a solid white primary, frosted secondaries and tiles; all sink slightly under the finger. */
    private fun button(label: String, look: Look, action: () -> Unit) = Button(context).apply {
        text = label; textSize = 16f * scale.coerceAtLeast(.85f); gravity = Gravity.CENTER
        breakStrategy = android.graphics.text.LineBreaker.BREAK_STRATEGY_BALANCED
        isAllCaps = false
        // Touch targets never shrink below 44 dp, however short the screen.
        minHeight = maxOf(px(44), dp(54))
        minimumHeight = maxOf(px(44), dp(54))
        minWidth = 0
        minimumWidth = 0
        setPadding(dp(12), dp(12), dp(12), dp(12))
        typeface = face(if (look == Look.PRIMARY) 600 else 500)
        setTextColor(if (look == Look.PRIMARY) scene.ink else ink)
        backgroundTintList = null
        background = when (look) {
            Look.PRIMARY -> Capsule(Color.WHITE, null)
            Look.GLASS -> Capsule(alpha(Color.WHITE, 30), null, alpha(Color.WHITE, 30), density)
            Look.TILE -> Capsule(alpha(Color.WHITE, 22), dp(20).toFloat(), alpha(Color.WHITE, 26), density)
        }
        stateListAnimator = if (motion()) press(this) else null
        setOnClickListener { performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY); action() }
    }

    private fun press(view: View) = StateListAnimator().apply {
        fun to(value: Float, ms: Long) = AnimatorSet().apply {
            playTogether(ObjectAnimator.ofFloat(view, View.SCALE_X, value), ObjectAnimator.ofFloat(view, View.SCALE_Y, value))
            duration = ms; interpolator = SETTLE
        }
        addState(intArrayOf(android.R.attr.state_pressed, android.R.attr.state_enabled), to(.96f, 110))
        addState(intArrayOf(), to(1f, 260))
    }

    private fun tick(schedule: Boolean = true) {
        if (finished) return
        val now = elapsedRealtime()
        val remaining = session.remainingSeconds(now)
        val label = if (onAllow != null) allowText() else secondaryLabel
        val shown = if (remaining > 0) (openingCopy?.countdown ?: budgetCopy?.countdown)
            ?.replace("{count}", formatCount(remaining.toLong()))?.replace("{action}", label) ?: "$label (${remaining}s)" else label
        if (secondary.text.toString() != shown) secondary.text = shown
        secondary.contentDescription = if (onAllow != null)
            allowanceText(budgetCopy?.allowSpoken, "Allow $allowMinutes more minutes") else null
        fewer?.apply { isEnabled = allowMinutes > ALLOW_STEP; alpha = if (isEnabled) 1f else .4f }
        more?.apply { isEnabled = allowMinutes < ALLOW_MAX; alpha = if (isEnabled) 1f else .4f }
        // The waiting button fills from the left as its wait runs out.
        countdown?.progress = if (remaining > 0 && waitMs > 0 && startedAt > 0)
            ((now - startedAt).toFloat() / waitMs).coerceIn(0f, 1f) else -1f
        secondary.alpha = if (remaining > 0) .6f else 1f
        secondary.isEnabled = remaining <= 0
        // Also stop a caller's entrance animator if reduced motion changes while visible.
        if (!motion()) {
            animate().cancel()
            alpha = 1f
            if (celebrating) { choosePrimary(); return }
        }
        if (schedule) handler.postDelayed({ tick() }, if (remaining > 0 && motion()) 32 else 250)
    }

    fun finish() {
        finished = true
        session.finish()
        handler.removeCallbacksAndMessages(null)
        cancelContentAnimations()
        animate().cancel()
        orb.stop()
        drift.stop()
    }

    override fun onDetachedFromWindow() { finish(); super.onDetachedFromWindow() }

    /** Two soft lights drifting slowly over a deep vertical wash, like a calm evening sky. */
    private inner class DriftingBackground(context: Context) : View(context) {
        private val base = Paint()
        private val first = Paint(Paint.ANTI_ALIAS_FLAG)
        private val second = Paint(Paint.ANTI_ALIAS_FLAG)
        private val unitFirst = RadialGradient(0f, 0f, 1f,
            intArrayOf(alpha(scene.glow, 84), alpha(scene.glow, 30), alpha(scene.glow, 0)), floatArrayOf(0f, .45f, 1f),
            Shader.TileMode.CLAMP)
        private val unitSecond = RadialGradient(0f, 0f, 1f, intArrayOf(alpha(scene.warm, 58), alpha(scene.warm, 0)),
            null, Shader.TileMode.CLAMP)
        private val matrix = Matrix()
        private var progress = 0f
        private var drawnAt = 0L
        private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = 26_000
            repeatCount = ValueAnimator.INFINITE
            interpolator = LinearInterpolator()
            addUpdateListener {
                if (!motion()) { stop(); progress = 0f; invalidate(); return@addUpdateListener }
                progress = it.animatedValue as Float
                // The light moves a few pixels a second: 30 frames a second is plenty and saves battery.
                val now = SystemClock.uptimeMillis()
                if (now - drawnAt >= 32) { drawnAt = now; invalidate() }
            }
        }
        init {
            importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
            first.shader = unitFirst; second.shader = unitSecond
        }
        // Never size a wrapping card; fill only the space its content (or the window) defines.
        override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) =
            setMeasuredDimension(resolveSize(0, widthMeasureSpec), resolveSize(0, heightMeasureSpec))
        override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
            base.shader = LinearGradient(0f, 0f, 0f, h.toFloat(),
                intArrayOf(scene.mid, ColorUtils.blendARGB(scene.mid, scene.deep, .55f), scene.deep), floatArrayOf(0f, .5f, 1f),
                Shader.TileMode.CLAMP)
        }
        fun start() { if (motion()) animator.start() }
        fun stop() { animator.cancel() }
        override fun onDraw(canvas: Canvas) {
            if (width == 0 || height == 0) return
            val w = width.toFloat(); val h = height.toFloat(); val big = maxOf(w, h)
            canvas.drawRect(0f, 0f, w, h, base)
            val a = (2 * PI * progress).toFloat()
            matrix.setScale(big * .6f, big * .6f)
            matrix.postTranslate(w * (.5f + .2f * sin(a)), h * (.2f + .05f * cos(a)))
            unitFirst.setLocalMatrix(matrix)
            canvas.drawRect(0f, 0f, w, h, first)
            matrix.setScale(big * .55f, big * .55f)
            matrix.postTranslate(w * (.5f - .28f * sin(a + 1.3f)), h * (.86f + .04f * sin(2 * a)))
            unitSecond.setLocalMatrix(matrix)
            canvas.drawRect(0f, 0f, w, h, second)
        }
    }

    /**
     * The breathing guide: six soft petals that open as you breathe in (4 s), rest while you hold (2 s) and gather
     * as you breathe out (6 s), five calm breaths a minute. A thin ring fills with each breath in and empties with
     * each breath out, so the timing is visible at a glance. A block uses the same light as a slow halo instead.
     */
    private class BreathingOrb(context: Context, private val breathe: Boolean, private val light: Int, private val warm: Int) :
        View(context) {
        var onPhase: ((BreathPhase) -> Unit)? = null
        var onBreath: ((Int) -> Unit)? = null
        var phase = BreathPhase.IN
            private set
        var breaths = 0
            private set
        private val petalA = RadialGradient(0f, 0f, 1f, intArrayOf(alpha(Color.WHITE, 120), alpha(light, 120), alpha(light, 70)),
            floatArrayOf(0f, .55f, 1f), Shader.TileMode.CLAMP)
        private val petalB = RadialGradient(0f, 0f, 1f, intArrayOf(alpha(Color.WHITE, 110), alpha(warm, 110), alpha(warm, 60)),
            floatArrayOf(0f, .55f, 1f), Shader.TileMode.CLAMP)
        private val halo = RadialGradient(0f, 0f, 1f, intArrayOf(alpha(light, 96), alpha(light, 34), alpha(light, 0)),
            floatArrayOf(0f, .5f, 1f), Shader.TileMode.CLAMP)
        private val ringGlow = RadialGradient(0f, 0f, 1f,
            intArrayOf(alpha(light, 0), alpha(light, 0), alpha(light, 92), alpha(light, 0)), floatArrayOf(0f, .52f, .76f, 1f),
            Shader.TileMode.CLAMP)
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = alpha(Color.WHITE, 34) }
        private val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; color = alpha(Color.WHITE, 235); strokeCap = Paint.Cap.ROUND
        }
        private val matrix = Matrix()
        private val oval = RectF()
        private var bloom = if (breathe) 0f else .5f
        private var within = 0f
        private var appear = 1f
        private var last = -1f
        private var startedAt = 0L
        private fun motion() = AppearanceOwner.motion(context)
        private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = if (breathe) 12_000 else 8_000
            repeatCount = ValueAnimator.INFINITE
            interpolator = LinearInterpolator()
            addUpdateListener {
                if (!motion()) { stop(); still(); return@addUpdateListener }
                val value = it.animatedValue as Float
                // Fade in over the first moment, so the guide never jumps into view.
                appear = ((SystemClock.uptimeMillis() - startedAt) / 700f).coerceIn(0f, 1f)
                if (!breathe) {
                    bloom = .5f - .5f * cos(2 * PI.toFloat() * value)
                    invalidate(); return@addUpdateListener
                }
                if (last >= 0f && value < last) { breaths++; onBreath?.invoke(breaths) }
                last = value
                val t = value * 12f
                val next = when {
                    t < 4f -> { within = t / 4f; bloom = ease(within); BreathPhase.IN }
                    t < 6f -> { within = (t - 4f) / 2f; bloom = 1f + .012f * sin(PI.toFloat() * within); BreathPhase.HOLD }
                    else -> { within = (t - 6f) / 6f; bloom = 1f - ease(within); BreathPhase.OUT }
                }
                if (next != phase) { phase = next; onPhase?.invoke(next) }
                invalidate()
            }
        }
        init { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO }
        private fun ease(x: Float) = (1 - cos(PI * x.coerceIn(0f, 1f)).toFloat()) / 2
        /** Reduced motion: an open, resting flower and a full ring; the words show all three steps. */
        private fun still() {
            bloom = if (breathe) .72f else .5f; within = 1f; phase = BreathPhase.HOLD; appear = 1f; invalidate()
        }
        fun start() {
            if (!motion()) { still(); return }
            appear = 0f; last = -1f; startedAt = SystemClock.uptimeMillis()
            animator.start()
        }
        fun stop() { animator.cancel() }
        private fun shade(shader: Shader, x: Float, y: Float, radius: Float) {
            matrix.setScale(radius, radius); matrix.postTranslate(x, y)
            shader.setLocalMatrix(matrix); fill.shader = shader
        }
        override fun onDraw(canvas: Canvas) {
            val cx = width / 2f; val cy = height / 2f; val max = minOf(width, height) / 2f
            if (max <= 0f) return
            val fade = (appear * 255).toInt().coerceIn(0, 255)
            if (!breathe) {
                // A slow halo whose brightest light sits around the count, never behind its digits.
                shade(ringGlow, cx, cy, max * (.94f + .06f * bloom)); fill.alpha = fade
                canvas.drawCircle(cx, cy, max, fill)
                track.strokeWidth = maxOf(1f, max * .012f); track.alpha = (40 + 40 * bloom).toInt() * fade / 255
                canvas.drawCircle(cx, cy, max * .7f, track)
                return
            }
            val ring = max - maxOf(2f, max * .03f)
            // Soft light behind the flower, brightest when it is open.
            shade(halo, cx, cy, ring * (.62f + .38f * bloom)); fill.alpha = fade
            canvas.drawCircle(cx, cy, ring, fill)
            // Six petals that overlap into one bud when gathered and part when open.
            val petal = ring * (.3f + .13f * bloom)
            val distance = ring * (.05f + .37f * bloom)
            val turn = (-PI / 6 * bloom).toFloat()
            for (i in 0 until 6) {
                val angle = turn + i * (PI / 3).toFloat()
                val x = cx + distance * cos(angle); val y = cy + distance * sin(angle)
                shade(if (i % 2 == 0) petalA else petalB, x, y, petal); fill.alpha = fade
                canvas.drawCircle(x, y, petal, fill)
            }
            fill.shader = null
            // The ring fills clockwise while breathing in, stays full while holding and empties while breathing out.
            val stroke = maxOf(2f, max * .022f)
            track.strokeWidth = stroke; arc.strokeWidth = stroke
            track.alpha = 34 * fade / 255; arc.alpha = 235 * fade / 255
            oval.set(cx - ring, cy - ring, cx + ring, cy + ring)
            canvas.drawCircle(cx, cy, ring, track)
            val sweep = when (phase) { BreathPhase.IN -> within; BreathPhase.HOLD -> 1f; BreathPhase.OUT -> 1f - within } * 360f
            if (sweep > .5f) canvas.drawArc(oval, -90f, sweep, false, arc)
        }
    }

    /** Three small dots under the guide: one fills with each completed breath. */
    private class BreathDots(context: Context) : View(context) {
        var completed = 0
            set(value) { if (field != value) { field = value; invalidate() } }
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        init { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO }
        override fun onDraw(canvas: Canvas) {
            val radius = height / 2f; val gap = width / 3f
            for (i in 0 until 3) {
                paint.color = alpha(Color.WHITE, when { i < completed -> 235; i == completed -> 120; else -> 46 })
                canvas.drawCircle(gap * (i + .5f), height / 2f, radius, paint)
            }
        }
    }

    /** A ring that draws itself, then a check: the moment someone chooses real life. */
    private class CheckMark(context: Context) : View(context) {
        var progress = 0f
            set(value) { field = value; invalidate() }
        private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; color = Color.WHITE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
        }
        private val disc = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
        private val path = Path()
        private val part = Path()
        private val oval = RectF()
        init { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO }
        override fun onDraw(canvas: Canvas) {
            val size = minOf(width, height).toFloat()
            if (size <= 0f) return
            val stroke = size * .055f; line.strokeWidth = stroke
            val r = size / 2f - stroke
            oval.set(width / 2f - r, height / 2f - r, width / 2f + r, height / 2f + r)
            val ring = (progress / .55f).coerceIn(0f, 1f)
            disc.alpha = (30 * ring).toInt()
            canvas.drawCircle(width / 2f, height / 2f, r, disc)
            canvas.drawArc(oval, -90f, 360f * ring, false, line)
            val tick = ((progress - .45f) / .55f).coerceIn(0f, 1f)
            if (tick <= 0f) return
            path.reset()
            path.moveTo(oval.left + r * .58f, oval.top + r * 1.04f)
            path.lineTo(oval.left + r * .88f, oval.top + r * 1.32f)
            path.lineTo(oval.left + r * 1.44f, oval.top + r * .72f)
            val measure = PathMeasure(path, false)
            part.reset(); measure.getSegment(0f, measure.length * tick, part, true)
            canvas.drawPath(part, line)
        }
    }

    /** A rounded or capsule fill with an optional hairline, and a left-to-right wash for a waiting button. */
    private class Capsule(color: Int, private val radius: Float?, stroke: Int = Color.TRANSPARENT, strokeWidth: Float = 0f) :
        Drawable() {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
        private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; this.color = stroke; this.strokeWidth = strokeWidth
        }
        private val wash = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = alpha(Color.WHITE, 30) }
        private val rect = RectF()
        var progress = -1f
            set(value) { if (field != value) { field = value; invalidateSelf() } }
        private fun corner() = radius ?: (bounds.height() / 2f)
        override fun draw(canvas: Canvas) {
            rect.set(bounds)
            val r = minOf(corner(), rect.height() / 2f)
            if (Color.alpha(paint.color) > 0) canvas.drawRoundRect(rect, r, r, paint)
            if (progress in 0f..1f) {
                val save = canvas.save()
                canvas.clipRect(rect.left, rect.top, rect.left + rect.width() * progress, rect.bottom)
                canvas.drawRoundRect(rect, r, r, wash)
                canvas.restoreToCount(save)
            }
            if (line.strokeWidth > 0f && Color.alpha(line.color) > 0) {
                val half = line.strokeWidth / 2f
                rect.inset(half, half)
                canvas.drawRoundRect(rect, r - half, r - half, line)
            }
        }
        override fun getOutline(outline: Outline) { outline.setRoundRect(bounds, minOf(corner(), bounds.height() / 2f)) }
        override fun setAlpha(alpha: Int) { paint.alpha = alpha; invalidateSelf() }
        override fun setColorFilter(colorFilter: ColorFilter?) { paint.colorFilter = colorFilter; invalidateSelf() }
        @Suppress("OVERRIDE_DEPRECATION")
        override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    private companion object {
        const val ALLOW_STEP = 5
        const val ALLOW_MAX = 15
        /** An ease-out that responds at once and settles long and soft. */
        val SETTLE = PathInterpolator(.2f, .9f, .25f, 1f)
        fun alpha(color: Int, value: Int) = (color and 0x00FFFFFF) or (value.coerceIn(0, 255) shl 24)
    }
}
