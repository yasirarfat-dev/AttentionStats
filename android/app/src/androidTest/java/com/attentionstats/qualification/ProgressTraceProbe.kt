package com.attentionstats.qualification

import android.app.Instrumentation
import android.app.UiAutomation
import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import com.attentionstats.detection.SnapshotReader
import org.attentionstats.detection.AdapterRegistry
import org.attentionstats.reels.ReelApp

/**
 * No-action operator trace of the player reading the service samples: elapsed time, normalized progress,
 * clock position/duration and a per-run item ordinal. Identities and labels never leave the probe.
 */
internal object ProgressTraceProbe {
    fun run(instrumentation: Instrumentation, key: String, samples: Int): String {
        val app = checkNotNull(ReelApp.byKey(key))
        val automation = instrumentation.getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
        automation.serviceInfo = automation.serviceInfo.apply {
            flags = flags or android.accessibilityservice.AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS or
                android.accessibilityservice.AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS or
                android.accessibilityservice.AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
        }
        fun sourceRoot(): AccessibilityNodeInfo? {
            for (window in automation.windows) {
                if (window.type != AccessibilityWindowInfo.TYPE_APPLICATION) continue
                val candidate = window.root ?: continue
                if (app.owns(candidate.packageName?.toString())) return candidate
                SnapshotReader.recycle(candidate)
            }
            return null
        }
        val items = mutableMapOf<Long, Int>()
        val lines = StringBuilder()
        val start = SystemClock.elapsedRealtime()
        repeat(samples.coerceIn(1, 1_500)) {
            val at = SystemClock.elapsedRealtime() - start
            val root = sourceRoot()
            if (root == null) lines.append(at).append(" none\n") else try {
                val snapshot = SnapshotReader.read(root, app.packages, refreshPlayerClock = app == ReelApp.YOUTUBE)
                val frame = AdapterRegistry.of(app).read(snapshot)
                val item = frame.identity?.let { items.getOrPut(it) { items.size + 1 } } ?: 0
                lines.append(at).append(' ').append(frame.surface.name.take(3)).append(' ').append(frame.mediaKind.take(1))
                    .append(" i").append(item).append(" p").append(frame.progress?.let { "%.4f".format(it) } ?: "-")
                    .append(" t").append(frame.positionMs ?: "-").append('/').append(frame.durationMs ?: "-").append('\n')
            } finally { SnapshotReader.recycle(root) }
            SystemClock.sleep(400)
        }
        return lines.toString()
    }
}
