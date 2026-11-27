package com.attentionstats.qualification

import android.app.Instrumentation
import android.content.Context
import android.content.ContextWrapper
import android.os.SystemClock
import android.provider.Settings
import com.attentionstats.protection.ScheduleOwner
import com.attentionstats.storage.HistoryStore
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.UUID
import org.attentionstats.protection.AppGroup
import org.attentionstats.protection.AppEntryPause
import org.attentionstats.protection.BlockWindow
import org.attentionstats.protection.BlockScope
import org.attentionstats.protection.FocusSession
import org.attentionstats.protection.SchedulePlan

/** Real encrypted owner/persistence, isolated from the user's rules/history; no rendered blocks. */
internal object FocusVerification {
    enum class Scenario { OWNER, BOOT_RECOVERY, CIVIL_TIME }

    fun run(instrumentation: Instrumentation, scenario: Scenario = Scenario.OWNER): Int = runBlocking {
        val target = instrumentation.targetContext
        val folder = File(target.noBackupFilesDir, "focus-${UUID.randomUUID()}")
        check(folder.mkdir())
        val context = object : ContextWrapper(target) { override fun getNoBackupFilesDir() = folder }
        val alias = "attentionstats.focus.${UUID.randomUUID()}"
        var store: HistoryStore? = null
        var checks = 0
        fun expect(value: Boolean) { check(value) { "focus check ${checks + 1}" }; checks++ }
        try {
            var history = HistoryStore.open(context, alias).also { store = it }
            when (scenario) {
                Scenario.BOOT_RECOVERY -> return@runBlocking verifyBootRecovery(context, history)
                Scenario.CIVIL_TIME -> {
                    val fixture = saveCivilSchedule(context, history)
                    history.close(); store = null
                    history = HistoryStore.open(context, alias).also { store = it }
                    return@runBlocking verifyCivilSchedule(context, history, fixture)
                }
                Scenario.OWNER -> Unit
            }
            val owner = ScheduleOwner(context)
            owner.load(history)
            expect(owner.activeFocus() == null)
            val packages = setOf("com.example.focus")
            expect(owner.focus(history, packages, 1, 0, null))
            val focus = checkNotNull(owner.activeFocus())
            expect(focus.packages == packages && owner.revision == 1L)
            expect(owner.decision(packages.first(), SystemClock.elapsedRealtime()).size == 1)
            expect(owner.targets() == packages)
            expect(owner.decision("com.android.settings", SystemClock.elapsedRealtime()).isEmpty())
            expect(ScheduleOwner.decode(ScheduleOwner.encode(owner.plan).toString()) == owner.plan)
            expect(!owner.focus(history, packages, 1, 0, null))
            expect(runCatching { owner.focus(history, packages, 1, 1, null) }.isFailure)
            expect(runCatching { owner.focus(history, null, 0, 1, "stale-id") }.isFailure)
            expect(owner.save(history, "{\"groups\":[],\"windows\":[]}", 1))
            expect(owner.activeFocus()?.id == focus.id) // Schedule edits cannot erase focus.
            history.close(); store = null
            history = HistoryStore.open(context, alias).also { store = it }
            val reopened = ScheduleOwner(context)
            reopened.load(history)
            expect(reopened.activeFocus()?.id == focus.id)
            expect(reopened.decision(packages.first(), SystemClock.elapsedRealtime()).size == 1)
            reopened.allow(packages.first(), SystemClock.elapsedRealtime())
            expect(reopened.decision(packages.first(), SystemClock.elapsedRealtime()).isEmpty())
            val snapshot = JSONObject(reopened.snapshot(false)).getJSONObject("focus")
            expect(snapshot.getString("id") == focus.id && snapshot.getString("remainingMs").toLong() in 1..60_000)
            expect(reopened.focus(history, null, 0, 2, focus.id))
            expect(reopened.activeFocus() == null && reopened.targets().isEmpty())
            expect(reopened.decision(packages.first(), SystemClock.elapsedRealtime()).isEmpty())
            expect(JSONObject(reopened.snapshot(true)).isNull("focus"))
            expect(runCatching { reopened.focus(history, setOf("com.android.settings"), 1, 3, null) }.isFailure)
            expect(runCatching { reopened.focus(history, packages, 181, 3, null) }.isFailure)
            expect(reopened.revision == 3L && reopened.plan.groups.isEmpty() && reopened.plan.windows.isEmpty())
            val launchable = target.packageManager.queryIntentActivities(android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_LAUNCHER), 0)
                .map { it.activityInfo.packageName }.filter { it !in reopened.excluded }.distinct()
            check(launchable.size >= 2)
            val allowed = launchable.first(); val blocked = launchable[1]
            expect(reopened.focus(history, setOf(allowed), 1, 3, null, true))
            val allowing = checkNotNull(reopened.activeFocus())
            expect(allowing.allowOnly && allowing.packages == setOf(allowed))
            expect(reopened.decision(allowed, SystemClock.elapsedRealtime()).isEmpty())
            expect(reopened.decision(blocked, SystemClock.elapsedRealtime()).isNotEmpty())
            expect(reopened.decision("com.android.settings", SystemClock.elapsedRealtime()).isEmpty())
            expect(JSONObject(reopened.snapshot(true)).getJSONObject("focus").getBoolean("allowOnly"))
            val again = ScheduleOwner(context); again.load(history)
            expect(again.activeFocus()?.allowOnly == true && again.activeFocus()?.id == allowing.id)
            expect(again.decision(blocked, SystemClock.elapsedRealtime()).isNotEmpty())
            again.allow(blocked, SystemClock.elapsedRealtime())
            expect(again.decision(blocked, SystemClock.elapsedRealtime()).isEmpty())
            expect(again.focus(history, null, 0, 4, allowing.id))
            expect(again.activeFocus() == null && again.targets().isEmpty())

            // Persist overlapping rules in this UUID-owned store only. Decision-time
            // arguments exercise allowance boundaries; the device clock never changes.
            val overlap = SchedulePlan(listOf(
                AppGroup("both", "Synthetic overlap", setOf(allowed, blocked)),
                AppGroup("blocked", "Synthetic second rule", setOf(blocked))
            ), listOf(
                BlockWindow("a", "both", 127, 0, 0, true, allDay = true),
                BlockWindow("b", "blocked", 127, 0, 0, true, allDay = true)
            ))
            expect(again.save(history, ScheduleOwner.encode(overlap).toString(), 5))
            expect(again.focus(history, setOf(blocked), 1, 6, null))
            val overlappingFocus = checkNotNull(again.activeFocus())
            val now = SystemClock.elapsedRealtime()
            expect(again.decision(blocked, now).map { it.id } == listOf("focus", "a", "b"))
            expect(again.decision(allowed, now).map { it.id } == listOf("a"))
            expect(again.decision(blocked, now, BlockScope.SHORT_VIDEOS).isEmpty())
            expect(again.decision(target.packageName, now).isEmpty() &&
                again.decision("com.android.settings", now).isEmpty())
            again.allow(blocked, now)
            expect(again.decision(blocked, now).isEmpty())
            expect(again.decision(allowed, now).map { it.id } == listOf("a"))
            expect(again.decision(blocked, now + 299_999).isEmpty())
            expect(again.decision(blocked, now + 300_000).map { it.id } == listOf("focus", "a", "b"))
            expect(again.decision(blocked, now + 300_001).size == 3)
            expect(again.plan.groups == overlap.groups && again.plan.windows == overlap.windows &&
                again.activeFocus()?.id == overlappingFocus.id)
            expect(!again.focus(history, null, 0, 6, overlappingFocus.id))
            expect(again.activeFocus()?.id == overlappingFocus.id)
            expect(again.focus(history, null, 0, 7, overlappingFocus.id))
            expect(again.activeFocus() == null && again.decision(blocked, now).map { it.id } == listOf("a", "b"))
            expect(again.plan.groups == overlap.groups && again.plan.windows == overlap.windows)

            // Allow Only membership must not waive an independent schedule.
            expect(again.focus(history, setOf(allowed), 1, 8, null, true))
            val inverseFocus = checkNotNull(again.activeFocus())
            expect(again.decision(allowed, now).map { it.id } == listOf("a"))
            expect(again.decision(blocked, now).map { it.id } == listOf("focus", "a", "b"))
            again.allow(blocked, now)
            expect(again.decision(blocked, now + 299_999).isEmpty())
            expect(again.decision(allowed, now).map { it.id } == listOf("a"))
            expect(again.decision(blocked, now + 300_000).size == 3)
            val persisted = ScheduleOwner(context); persisted.load(history)
            expect(persisted.activeFocus()?.id == inverseFocus.id && persisted.plan.groups == overlap.groups &&
                persisted.plan.windows == overlap.windows)
            expect(persisted.decision(blocked, now).size == 3) // Transient allowances do not survive reopening.
            expect(persisted.decision(allowed, now).map { it.id } == listOf("a"))
            expect(persisted.focus(history, null, 0, 9, inverseFocus.id))
            expect(persisted.decision(blocked, now).map { it.id } == listOf("a", "b") &&
                persisted.decision(allowed, now).map { it.id } == listOf("a"))
            expect(persisted.plan.focus == null && persisted.plan.groups == overlap.groups &&
                persisted.plan.windows == overlap.windows && persisted.revision == 10L)

            val pause = AppEntryPause("com.google.android.youtube", 5)
            expect(persisted.plan.entryPauses.isEmpty())
            expect(persisted.configureEntryPauses(history, listOf(pause), 10))
            expect(!persisted.configureEntryPauses(history, emptyList(), 10))
            expect(runCatching {
                persisted.configureEntryPauses(history, listOf(AppEntryPause("com.android.settings")), 11)
            }.isFailure)
            expect(runCatching {
                persisted.configureEntryPauses(history, listOf(pause, pause), 11)
            }.isFailure)
            expect(persisted.save(history, ScheduleOwner.encode(overlap).toString(), 11))
            val reloaded = ScheduleOwner(context)
            reloaded.load(history)
            expect(reloaded.plan.entryPauses == listOf(pause))
            expect(reloaded.plan.groups == overlap.groups && reloaded.plan.windows == overlap.windows)
            expect(JSONObject(reloaded.snapshot(false)).getJSONArray("entryPauses").length() == 1)
            expect(reloaded.configureEntryPauses(history, emptyList(), 12))
            expect(reloaded.plan.entryPauses.isEmpty() && reloaded.plan.windows == overlap.windows)
            checks
        } finally {
            store?.close()
            val keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            if (keys.containsAlias(alias)) keys.deleteEntry(alias)
            check(folder.deleteRecursively())
        }
    }

    private val civilTarget = org.attentionstats.reels.ReelApp.YOUTUBE.packages.single()

    private suspend fun saveCivilSchedule(context: Context, history: HistoryStore): SchedulePlan {
        val fixture = SchedulePlan(listOf(AppGroup("civil", "Synthetic civil schedule", setOf(civilTarget))), listOf(
            BlockWindow("overnight", "civil", days = 32, startMinute = 23 * 60, endMinute = 3 * 60 + 30, enabled = true),
            BlockWindow("repeat", "civil", days = 64, startMinute = 75, endMinute = 105,
                enabled = true, scope = BlockScope.SHORT_VIDEOS),
            BlockWindow("disabled", "civil", days = 127, startMinute = 0, endMinute = 0, allDay = true),
        ))
        val owner = ScheduleOwner(context)
        owner.load(history)
        check(owner.save(history, ScheduleOwner.encode(fixture).toString(), owner.revision))
        return fixture
    }

    private suspend fun verifyCivilSchedule(context: Context, history: HistoryStore, fixture: SchedulePlan): Int {
        val owner = ScheduleOwner(context)
        owner.load(history)
        val plan = owner.plan
        var checks = 0
        fun expect(value: Boolean, detail: String) { check(value) { detail }; checks++ }
        fun matching(at: ZonedDateTime, scope: BlockScope = BlockScope.APP) =
            plan.matching(civilTarget, at, owner.excluded, scope).map { it.id }
        fun at(iso: String) = ZonedDateTime.parse("$iso[America/New_York]")

        expect(plan == fixture, "Civil schedule should survive reopening the encrypted database")
        expect(matching(at("2026-03-07T22:59:59-05:00")).isEmpty(), "Before the Saturday window starts")
        expect(matching(at("2026-03-07T23:00:00-05:00")) == listOf("overnight"), "Inclusive Saturday start")
        expect(matching(at("2026-03-08T01:59:59-05:00")) == listOf("overnight"), "Before the spring clock jump")
        expect(matching(at("2026-03-08T03:00:00-04:00")) == listOf("overnight"), "After the spring clock jump")
        expect(matching(at("2026-03-08T03:30:00-04:00")).isEmpty(), "Exclusive overnight end after the clock jump")

        for (offset in listOf("-04:00", "-05:00")) {
            val start = at("2026-11-01T01:15:00$offset")
            val end = at("2026-11-01T01:45:00$offset")
            expect(matching(start, BlockScope.SHORT_VIDEOS) == listOf("repeat"), "Repeated-hour start at $offset")
            expect(matching(end, BlockScope.SHORT_VIDEOS).isEmpty(), "Repeated-hour end at $offset")
            expect(matching(start) == listOf("overnight"), "Short-video scope stays independent at $offset")
        }

        val east = at("2026-01-10T23:30:00-05:00")
        val west = east.withZoneSameInstant(ZoneId.of("America/Los_Angeles"))
        expect(matching(east) == listOf("overnight") && matching(west).isEmpty(), "The same instant follows each zone's local clock")
        expect(owner.revision == 1L && owner.plan == fixture, "Evaluation does not rewrite the persisted schedule")
        return checks
    }

    private suspend fun verifyBootRecovery(context: Context, history: HistoryStore): Int {
        val boot = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1)
        check(boot > 0) { "A phone with a readable positive boot count is required" }
        val target = "com.example.focus"
        val wall = System.currentTimeMillis()
        val elapsed = SystemClock.elapsedRealtime()
        val duration = 300_000L
        val fromEarlierBoot = FocusSession("prior-boot", setOf(target), wall - 120_000,
            wall + 180_000, elapsed + 60_000, elapsed + 60_000 + duration, boot - 1)
        var checks = 0
        fun expect(value: Boolean, detail: String) { check(value) { detail }; checks++ }

        suspend fun load(focus: FocusSession): ScheduleOwner {
            val dao = history.database.data()
            val row = checkNotNull(dao.protection())
            dao.putProtection(row.copy(revision = row.revision + 1,
                document = ScheduleOwner.encode(SchedulePlan(focus = focus)).toString()))
            return ScheduleOwner(context).also { it.load(history) }
        }

        val owner = ScheduleOwner(context)
        owner.load(history)
        // Use the usual owner write to establish the row before replacing its isolated fixture.
        check(owner.focus(history, setOf(target), 5, owner.revision, null))

        val resumed = load(fromEarlierBoot)
        expect(resumed.activeFocus() == fromEarlierBoot, "An earlier-boot focus should resume by wall deadline")
        expect(resumed.targets() == setOf(target), "The resumed session should keep its originally selected targets")
        expect(resumed.decision(target, SystemClock.elapsedRealtime()).map { it.id } == listOf("focus"),
            "The owner should publish the resumed decision")
        val before = System.currentTimeMillis()
        val snapshot = JSONObject(resumed.snapshot(false)).getJSONObject("focus")
        val after = System.currentTimeMillis()
        expect(snapshot.getString("remainingMs").toLong() in (fromEarlierBoot.deadlineMs - after)..(fromEarlierBoot.deadlineMs - before),
            "The UI remaining time should come from the saved wall deadline")
        expect(snapshot.getString("durationMs").toLong() == duration, "Boot recovery should keep the selected duration")

        val elapsedOnly = load(fromEarlierBoot.copy(boot = boot, startedMs = wall - 600_000, deadlineMs = wall - 300_000,
            elapsedStart = elapsed, elapsedDeadline = elapsed + duration))
        expect(elapsedOnly.activeFocus() != null, "Same-boot focus should use elapsed time despite an expired wall deadline")

        val inactive = listOf(
            "expired earlier boot" to fromEarlierBoot.copy(startedMs = wall - 600_000, deadlineMs = wall - 300_000),
            "rolled-back wall clock" to fromEarlierBoot.copy(startedMs = wall + 60_000, deadlineMs = wall + 360_000),
            "future boot count" to fromEarlierBoot.copy(boot = boot + 1),
            "same-boot elapsed rollback" to fromEarlierBoot.copy(boot = boot),
        )
        for ((reason, focus) in inactive) {
            val stopped = load(focus)
            expect(stopped.activeFocus() == null && stopped.targets().isEmpty(), "$reason should leave no active focus targets")
            expect(stopped.decision(target, SystemClock.elapsedRealtime()).isEmpty() && JSONObject(stopped.snapshot(false)).isNull("focus"),
                "$reason should publish no blocking decision or active timer")
        }
        return checks
    }
}
