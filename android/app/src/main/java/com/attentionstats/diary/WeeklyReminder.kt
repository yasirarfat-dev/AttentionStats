package com.attentionstats.diary

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.attentionstats.MainActivity
import com.attentionstats.R
import com.attentionstats.localization.AppLanguage
import org.attentionstats.analytics.time.WeeklyReflectionSchedule
import java.time.LocalDate
import java.time.ZonedDateTime

/** A device-only opt-in and a single inexact alarm. This path never opens history. */
internal object WeeklyReminder {
    private const val CHANNEL = "weekly-reflection"
    private const val ID = 813
    private const val DUE = "com.attentionstats.action.WEEKLY_REFLECTION"
    private const val DAY = "scheduledDay"
    private fun prefs(context: Context) = context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE)
    fun enabled(context: Context) = prefs(context).getBoolean("enabled", false)
    fun available(context: Context): Boolean {
        if (Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
        val notifications = context.getSystemService(NotificationManager::class.java)
        return Build.VERSION.SDK_INT < 26 ||
            notifications.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
    }

    @Synchronized fun configure(context: Context, enabled: Boolean): Boolean {
        if (enabled && !available(context)) return false
        val settings = prefs(context).edit().putBoolean("enabled", enabled)
        if (!enabled) settings.remove("lastDay")
        if (!settings.commit()) return false
        refresh(context)
        return true
    }

    private fun alarm(context: Context, flags: Int, day: LocalDate? = null) =
        PendingIntent.getBroadcast(context, ID, Intent(context, WeeklyReminderReceiver::class.java)
            .setAction(DUE).putExtra(DAY, day?.toString()), flags or PendingIntent.FLAG_IMMUTABLE)

    @Synchronized fun refresh(context: Context) {
        val manager = context.getSystemService(AlarmManager::class.java)
        val existing = alarm(context, PendingIntent.FLAG_NO_CREATE)
        if (!enabled(context) || !available(context)) {
            existing?.let { manager.cancel(it); it.cancel() }
            context.getSystemService(NotificationManager::class.java).cancel(ID)
            return
        }
        val now = ZonedDateTime.now()
        // Re-opening the app on a pending Sunday evening must not postpone the due alarm.
        if (existing != null && WeeklyReflectionSchedule.isDeliveryWindow(now)) return
        val next = WeeklyReflectionSchedule.next(now)
        val operation = checkNotNull(alarm(context, PendingIntent.FLAG_UPDATE_CURRENT, next.toLocalDate()))
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toInstant().toEpochMilli(), operation)
    }

    @Synchronized fun receive(context: Context, intent: Intent) {
        if (intent.action != DUE) {
            if (intent.action in setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED)) {
                // Discard a stale PendingIntent before recalculating the civil-time target.
                alarm(context, PendingIntent.FLAG_NO_CREATE)?.let {
                    context.getSystemService(AlarmManager::class.java).cancel(it)
                    it.cancel()
                }
                refresh(context)
            }
            return
        }
        alarm(context, PendingIntent.FLAG_NO_CREATE)?.cancel()
        val now = ZonedDateTime.now()
        val today = now.toLocalDate().toString()
        if (enabled(context) && available(context) && WeeklyReflectionSchedule.shouldDeliver(
                now, intent.getStringExtra(DAY), prefs(context).getString("lastDay", null),
            )) {
            val manager = context.getSystemService(NotificationManager::class.java)
            val copy = AppLanguage.reminderCopy(context)
            if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(
                NotificationChannel(CHANNEL, copy.title, NotificationManager.IMPORTANCE_LOW))
            val open = PendingIntent.getActivity(context, ID, Intent(Intent.ACTION_VIEW,
                Uri.parse("attentionstats://insights"), context, MainActivity::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            if (prefs(context).edit().putString("lastDay", today).commit()) {
                try {
                    manager.notify(ID, NotificationCompat.Builder(context, CHANNEL)
                        .setSmallIcon(R.drawable.ic_focus_tile)
                        .setContentTitle(copy.title)
                        .setContentText(copy.message)
                        .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                        .setPriority(NotificationCompat.PRIORITY_LOW)
                        .setAutoCancel(true).setContentIntent(open).build())
                } catch (_: SecurityException) { /* Android can revoke notification access during delivery. */ }
            }
        }
        refresh(context)
    }
}

class WeeklyReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = WeeklyReminder.receive(context, intent)
}
