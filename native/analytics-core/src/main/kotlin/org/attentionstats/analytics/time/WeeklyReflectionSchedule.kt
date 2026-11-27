package org.attentionstats.analytics.time

import java.time.DayOfWeek
import java.time.LocalTime
import java.time.ZonedDateTime
import java.time.temporal.TemporalAdjusters

/** Civil-time schedule for the optional on-device reflection reminder. */
object WeeklyReflectionSchedule {
    private val evening = LocalTime.of(19, 0)

    fun next(now: ZonedDateTime): ZonedDateTime {
        val sunday = now.toLocalDate().with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))
        val due = sunday.atTime(evening).atZone(now.zone)
        return if (now.isBefore(due)) due else sunday.plusWeeks(1).atTime(evening).atZone(now.zone)
    }

    fun isDeliveryWindow(now: ZonedDateTime): Boolean =
        now.dayOfWeek == DayOfWeek.SUNDAY && !now.toLocalTime().isBefore(evening)

    fun shouldDeliver(now: ZonedDateTime, scheduledDay: String?, lastDeliveredDay: String?): Boolean {
        val today = now.toLocalDate().toString()
        return isDeliveryWindow(now) && scheduledDay == today &&
            (lastDeliveredDay == null || lastDeliveredDay < today)
    }
}
