package com.attentionstats.reels

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import com.attentionstats.appearance.AppearanceOwner

/**
 * Drop target shown near the bottom while the counter is dragged. Dropping the counter on it hides the counter
 * for this visit, the same as "Hide for this session". It never takes touches itself.
 */
internal class HudDismissTarget(context: Context) : LinearLayout(context) {
    private val density = resources.displayMetrics.density
    private fun dp(value: Int) = (value * density).toInt()
    private val palette = AppearanceOwner.palette(context)
    private val motion = AppearanceOwner.motion(context)
    var armed = false
        private set
    /** Drawn scale of the circle; the view itself is sized for the armed scale so nothing is clipped. */
    private var drawScale = 1f
    private var scaleAnimator: android.animation.ValueAnimator? = null

    private val circle = object : View(context) {
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 1.5f * density }
        private val cross = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 2f * density; strokeCap = Paint.Cap.ROUND
        }
        override fun onDraw(canvas: Canvas) {
            val cx = width / 2f; val cy = height / 2f
            // The view reserves room for the armed size; the resting circle is drawn smaller inside it.
            val radius = (minOf(cx, cy) - ring.strokeWidth) / ARMED_SCALE * drawScale
            fill.color = if (armed) palette.accentFill else palette.surface
            ring.color = if (armed) palette.accent else palette.border
            cross.color = if (armed) palette.onAccent else palette.text
            canvas.drawCircle(cx, cy, radius, fill)
            canvas.drawCircle(cx, cy, radius, ring)
            val arm = radius * 0.32f
            canvas.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, cross)
            canvas.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, cross)
        }
    }
    private val label = TextView(context).apply {
        text = "Drop to hide"; textSize = 13f; setTextColor(palette.text); gravity = Gravity.CENTER
        includeFontPadding = false
        // Wide enough for either label, so the overlay window keeps its size while the text changes.
        minWidth = (paint.measureText("Release to hide") + 0.5f).toInt() + dp(20)
        // Its own backing keeps the label readable over an app's busy bottom bar.
        setPadding(dp(10), dp(4), dp(10), dp(4))
        background = android.graphics.drawable.GradientDrawable().apply {
            setColor(androidx.core.graphics.ColorUtils.setAlphaComponent(palette.surface, 225))
            cornerRadius = dp(12).toFloat()
        }
    }

    init {
        orientation = VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
        importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        val size = (TARGET_DP * ARMED_SCALE * density).toInt() + 2
        addView(circle, LayoutParams(size, size))
        addView(label, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply { topMargin = dp(2) })
        alpha = 0f
    }

    fun appear() {
        if (!motion) alpha = 1f else animate().alpha(1f).setDuration(160).start()
    }

    /** Arms the target while the finger is over it; one haptic tick on entry. */
    fun arm(value: Boolean) {
        if (value == armed) return
        armed = value
        label.text = if (value) "Release to hide" else "Drop to hide"
        val scale = if (value) ARMED_SCALE else 1f
        scaleAnimator?.cancel()
        if (!motion) { drawScale = scale; circle.invalidate() }
        else scaleAnimator = android.animation.ValueAnimator.ofFloat(drawScale, scale).apply {
            duration = 120
            addUpdateListener { drawScale = it.animatedValue as Float; circle.invalidate() }
            start()
        }
        if (value) performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
        circle.invalidate()
    }

    /** Whether a finger at screen position ([rawX], [rawY]) is over the target, with a generous margin. */
    fun contains(rawX: Float, rawY: Float): Boolean {
        if (!isAttachedToWindow || width == 0) return false
        val location = IntArray(2)
        circle.getLocationOnScreen(location)
        val margin = dp(36)
        return rawX >= location[0] - margin && rawX <= location[0] + circle.width + margin &&
            rawY >= location[1] - margin && rawY <= location[1] + circle.height + margin
    }

    companion object {
        const val TARGET_DP = 64
        private const val ARMED_SCALE = 1.18f
    }
}
