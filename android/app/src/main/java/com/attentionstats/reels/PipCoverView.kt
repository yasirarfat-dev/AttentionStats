package com.attentionstats.reels

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import com.attentionstats.appearance.AppearanceOwner

/**
 * Covers a picture-in-picture window that a rule or the person's own choice paused (ADR-152). It takes the touches
 * inside the window so its play control cannot be reached; everything outside the window stays usable.
 */
@SuppressLint("ViewConstructor")
internal class PipCoverView(context: Context) : LinearLayout(context) {
    private val density = resources.displayMetrics.density
    private fun dp(value: Int) = (value * density).toInt()

    init {
        val palette = AppearanceOwner.palette(context)
        orientation = VERTICAL
        gravity = Gravity.CENTER
        setPadding(dp(10), dp(10), dp(10), dp(10))
        background = GradientDrawable().apply {
            setColor(palette.surface); cornerRadius = dp(12).toFloat()
            setStroke(dp(1), ColorUtils.blendARGB(palette.border, palette.text, .24f))
        }
        clipToOutline = true
        contentDescription = "Video paused by Attention Stats"
        addView(TextView(context).apply {
            text = "Paused"; textSize = 15f; setTextColor(palette.text); gravity = Gravity.CENTER
            importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
        })
        addView(TextView(context).apply {
            text = "by Attention Stats"; textSize = 11f; setTextColor(palette.muted); gravity = Gravity.CENTER
            importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
        })
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean = true
}
