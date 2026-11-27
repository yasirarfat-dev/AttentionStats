package com.attentionstats.qualification

import android.app.Instrumentation
import android.content.ContextWrapper
import com.attentionstats.backup.LogicalArchive
import com.attentionstats.diary.DiaryEngine
import com.attentionstats.storage.Exposure
import com.attentionstats.storage.CoverageInterval
import com.attentionstats.storage.HistoryStore
import com.attentionstats.storage.LOCAL_ACCESSIBILITY_NOTE
import com.attentionstats.storage.SurfaceEpisode
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.security.KeyStore
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

/** Production queries and archive handling in isolated encrypted stores; never opens live history. */
internal object DailyBudgetVerification {
    fun run(instrumentation: Instrumentation): String = runBlocking {
        val target = instrumentation.targetContext
        val root = File(target.noBackupFilesDir, "daily-budget-${UUID.randomUUID()}")
        check(root.mkdir())
        val stores = mutableListOf<HistoryStore>()
        val aliases = mutableListOf<String>()
        val buffers = mutableListOf<ByteArray>()
        val keystore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        var checks = 0
        fun expect(value: Boolean, label: String) { check(value) { "daily budget: $label" }; checks++ }
        fun context(name: String) = object : ContextWrapper(target) {
            private val folder = File(root, name).also { check(it.mkdir()) }
            override fun getNoBackupFilesDir() = folder
        }
        suspend fun open(context: ContextWrapper): HistoryStore {
            val alias = "attentionstats.daily-budget.${UUID.randomUUID()}".also { aliases.add(it) }
            return HistoryStore.open(context, alias).also { stores.add(it) }
        }
        fun rewrite(raw: ByteArray, change: (Int, JSONObject) -> Unit): ByteArray {
            val input = DataInputStream(ByteArrayInputStream(raw))
            val output = ByteArrayOutputStream()
            val stream = DataOutputStream(output)
            while (input.available() > 0) {
                val kind = input.readUnsignedByte()
                val bytes = ByteArray(input.readInt()).also { input.readFully(it) }
                val row = JSONObject(bytes.toString(Charsets.UTF_8))
                change(kind, row)
                val encoded = row.toString().toByteArray()
                stream.writeByte(kind); stream.writeInt(encoded.size); stream.write(encoded)
            }
            return output.toByteArray().also { buffers.add(it) }
        }
        try {
            val sourceContext = context("source")
            val source = open(sourceContext)
            val dao = source.database.data()
            val engine = DiaryEngine(sourceContext)
            engine.loadChoices(source)
            expect(!engine.budget.enabled && engine.budget.count == 100, "fresh budget off")
            val start = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
            for ((index, category) in listOf("reel", "reel", "ad", "photo", "reel", "reel").withIndex()) {
                val app = if (index == 1) "tiktok" else if (index == 4) "synthetic.unsupported" else "instagram"
                val id = "synthetic-budget-$index"
                dao.insertEpisode(SurfaceEpisode(id, app, "viewer", start + index, start + index + 1, 1, "synthetic"))
                dao.insertExposure(Exposure(id, id, app, start + index, start + index, index + 1L,
                    1, "synthetic", 1, id, ZoneId.systemDefault().id, 0, category,
                    mediaKind = if (category == "photo") "photo" else "video", revisit = index == 5))
            }
            fun budget(raw: String) = JSONObject(raw).getJSONObject("budget")
            expect(budget(engine.snapshot(source, 1)).getString("todayCount") == "3", "cross-source total excludes photo, revisits and unknown sources, includes chosen ads")
            val initial = checkNotNull(dao.diary()).revision
            expect(engine.configure(source, "budget", true, 2, 15, initial), "save reviewed budget")
            expect(!engine.configure(source, "budget", false, 100, 15, initial), "stale revision rejected")
            expect(engine.budget.enabled && engine.budget.count == 2, "conflict preserves rule")
            val revision = checkNotNull(dao.diary()).revision
            expect(engine.configure(source, "ads", false, 30, 15, revision), "change ad display choice")
            expect(budget(engine.snapshot(source, 1)).getString("todayCount") == "2", "ad choice is shared with budget")
            expect(!budget(engine.snapshot(source, 1)).getBoolean("available"), "missing source consent does not imply availability")
            val ordinaryCoverage = CoverageInterval("synthetic-coverage", "instagram", start, start + 500,
                "partial", "synthetic", 0)
            dao.insertCoverage(ordinaryCoverage)
            dao.updateLatestCoverageEnd(LOCAL_ACCESSIBILITY_NOTE, start + 100)
            expect(dao.coverageById(LOCAL_ACCESSIBILITY_NOTE) == null, "a teardown before consent cannot create a note")
            dao.insertCoverage(CoverageInterval(LOCAL_ACCESSIBILITY_NOTE, LOCAL_ACCESSIBILITY_NOTE, start, null,
                "consented", "synthetic", 0))
            dao.updateLatestCoverageEnd(LOCAL_ACCESSIBILITY_NOTE, start - 1)
            expect(dao.coverageById(LOCAL_ACCESSIBILITY_NOTE)?.let { it.endMs == null } == true,
                "a queued teardown before consent leaves the new note empty")
            dao.updateLatestCoverageEnd(LOCAL_ACCESSIBILITY_NOTE, start + 200)
            dao.updateLatestCoverageEnd(LOCAL_ACCESSIBILITY_NOTE, start + 100)
            expect(dao.coverageById(LOCAL_ACCESSIBILITY_NOTE)?.endMs == start + 200, "only latest observed disconnection persists")
            val encoded = LogicalArchive.export(source) {}.also { buffers.add(it) }
            val staged = open(context("staged"))
            LogicalArchive.stage(staged, encoded) {}
            val stagedDao = staged.database.data()
            expect(stagedDao.coverageById(LOCAL_ACCESSIBILITY_NOTE) == null, "local disconnection note is excluded from archives")
            expect(stagedDao.coverageById(ordinaryCoverage.id) == ordinaryCoverage, "ordinary coverage still round trips")
            expect(stagedDao.diary()?.let { it.budgetEnabled && it.budgetCount == 2 } == true, "schema-10 choices round trip")
            for (field in listOf("id", "sourceId")) {
                val invalid = rewrite(encoded) { kind, row ->
                    if (kind == 2 && row.getString("table") == "CoverageInterval")
                        row.getJSONObject("values").put(field, LOCAL_ACCESSIBILITY_NOTE)
                }
                expect(runCatching { LogicalArchive.stage(staged, invalid) {} }.isFailure,
                    "import rejects the local note marker in $field")
                expect(stagedDao.coverageById(LOCAL_ACCESSIBILITY_NOTE) == null &&
                    stagedDao.coverageById(ordinaryCoverage.id) == ordinaryCoverage,
                    "rejecting the note marker in $field preserves previously staged coverage")
            }
            val legacy = rewrite(encoded) { kind, row ->
                if (kind == 1) row.put("schema", "9")
                if (kind == 2 && row.getString("table") == "DiaryConfiguration") {
                    row.getJSONObject("values").apply { remove("budgetEnabled"); remove("budgetCount") }
                }
            }
            LogicalArchive.stage(staged, legacy) {}
            expect(staged.database.data().diary()?.let { !it.budgetEnabled && it.budgetCount == 100 } == true, "schema-9 import defaults off")
            expect(staged.database.data().dayCount("instagram", start, start + 10) == 3L, "legacy facts preserved")
            for (bad in listOf("0", "1001", "1.5", "-1")) {
                val hostile = rewrite(encoded) { kind, row ->
                    if (kind == 2 && row.getString("table") == "DiaryConfiguration") row.getJSONObject("values").put("budgetCount", bad)
                }
                expect(runCatching { LogicalArchive.stage(staged, hostile) {} }.isFailure, "invalid budget rejected")
                expect(staged.database.data().diary()?.budgetEnabled == false, "failed stage rolls back choices")
                expect(staged.database.data().dayCount("instagram", start, start + 10) == 3L, "failed stage rolls back history")
            }
            val mislabeled = rewrite(encoded) { kind, row -> if (kind == 1) row.put("schema", "9") }
            expect(runCatching { LogicalArchive.stage(staged, mislabeled) {} }.isFailure, "schema-9 extra columns rejected")
            expect(dao.coverageById(LOCAL_ACCESSIBILITY_NOTE)?.endMs == start + 200, "local note survives an export")
            LogicalArchive.replace(source, staged) {}
            expect(dao.coverageById(LOCAL_ACCESSIBILITY_NOTE) == null, "applying a restore clears the previous local note")
            expect(dao.coverageById(ordinaryCoverage.id) == ordinaryCoverage, "applying a restore preserves portable coverage")
            dao.updateLatestCoverageEnd(LOCAL_ACCESSIBILITY_NOTE, start + 600)
            expect(dao.coverageById(LOCAL_ACCESSIBILITY_NOTE) == null, "teardown after restore requires fresh consent")
            "PASS: $checks isolated daily budget and local note checks; production queries, schema-9/10 archives, restore and rollback; no live protection or history changes"
        } finally {
            buffers.forEach { it.fill(0) }
            stores.asReversed().forEach { it.close() }
            aliases.forEach { if (keystore.containsAlias(it)) keystore.deleteEntry(it) }
            check(aliases.none { keystore.containsAlias(it) })
            check(root.parentFile!!.canonicalFile == target.noBackupFilesDir.canonicalFile)
            check(root.deleteRecursively() && !root.exists())
        }
    }
}
