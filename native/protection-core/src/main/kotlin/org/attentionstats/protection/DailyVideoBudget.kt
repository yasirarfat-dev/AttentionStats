package org.attentionstats.protection

import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

/** A boundary on recorded encounters, not watch time or a statement of complete collection. */
data class DailyVideoBudget(val enabled: Boolean = false, val count: Int = 100) {
    init { require(count in 1..1000) }
    fun reached(recorded: Long): Boolean {
        require(recorded >= 0)
        return enabled && recorded >= count
    }
}

/** A cached aggregate must never enforce yesterday's budget or a different civil time zone. */
data class DailyVideoTotal(val day: LocalDate, val zone: ZoneId, val count: Long) {
    init { require(count >= 0) }
    fun reached(budget: DailyVideoBudget, now: ZonedDateTime): Boolean =
        zone == now.zone && day == now.toLocalDate() && budget.reached(count)
}
