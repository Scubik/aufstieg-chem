package com.aufchem.aufstieg.data

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.util.LruCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.zip.Inflater

class InorganicDatabase(private val context: Context) {

    companion object {
        private const val ASSET_DB_NAME = "inorganic.db"
        private const val DB_FILE_NAME = "inorganic.db"
        private const val PREFS_NAME = "inorganic_db_meta"
        private const val KEY_INSTALLED_SIZE = "installed_asset_size"
        private val OMEGA_PERCENT_SUFFIX_REGEX = Regex(
            """\s*(?:,\s*%|\(\s*%\s*\)|,\s*мас\.\s*%)\s*$""",
            RegexOption.IGNORE_CASE,
        )
    }

    @Volatile
    private var db: SQLiteDatabase? = null

    private val chainCache = LruCache<String, InorganicChainDetail>(12)

    suspend fun ensureDatabaseReady() = withContext(Dispatchers.IO) {
        val dbFile = context.getDatabasePath(DB_FILE_NAME)
        dbFile.parentFile?.mkdirs()

        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val expectedSize = try {
            context.assets.openFd(ASSET_DB_NAME).use { it.length }
        } catch (_: Exception) {
            -1L
        }

        val alreadyInstalled = dbFile.exists() &&
            dbFile.length() > 100_000L &&
            (expectedSize <= 0L || (dbFile.length() == expectedSize && prefs.getLong(KEY_INSTALLED_SIZE, -1L) == expectedSize))

        if (!alreadyInstalled) {
            val tmpFile = File(dbFile.parentFile, "$DB_FILE_NAME.tmp")
            if (tmpFile.exists()) tmpFile.delete()

            context.assets.open(ASSET_DB_NAME).use { input ->
                FileOutputStream(tmpFile).use { output ->
                    val buffer = ByteArray(128 * 1024)
                    while (true) {
                        val read = input.read(buffer)
                        if (read <= 0) break
                        output.write(buffer, 0, read)
                    }
                    output.fd.sync()
                }
            }

            if (dbFile.exists()) dbFile.delete()
            if (!tmpFile.renameTo(dbFile)) {
                throw IllegalStateException("Не удалось сохранить базу неорганических цепочек.")
            }
            prefs.edit().putLong(KEY_INSTALLED_SIZE, dbFile.length()).apply()
        }

        openDb(dbFile)
    }

    @Synchronized
    private fun openDb(dbFile: File): SQLiteDatabase {
        db?.let { if (it.isOpen) return it }
        val opened = SQLiteDatabase.openDatabase(
            dbFile.absolutePath,
            null,
            SQLiteDatabase.OPEN_READONLY or SQLiteDatabase.NO_LOCALIZED_COLLATORS,
        )
        db = opened
        return opened
    }

    suspend fun loadChains(): List<InorganicChainMeta> = withContext(Dispatchers.IO) {
        val database = db ?: openDb(context.getDatabasePath(DB_FILE_NAME))
        val items = ArrayList<InorganicChainMeta>(80)
        database.rawQuery(
            "SELECT id, group_num, group_title, element, title, book_page, x_count FROM chains ORDER BY sort_order ASC, id ASC",
            null,
        ).use { c ->
            while (c.moveToNext()) {
                items.add(
                    InorganicChainMeta(
                        id = c.getString(0) ?: "",
                        groupNum = c.getInt(1),
                        groupTitle = c.getString(2) ?: "",
                        element = c.getString(3) ?: "",
                        title = c.getString(4) ?: "",
                        bookPage = if (c.isNull(5)) null else c.getInt(5),
                        xCount = c.getInt(6),
                    )
                )
            }
        }
        items
    }

    suspend fun loadChain(chainId: String): InorganicChainDetail? {
        chainCache.get(chainId)?.let { return it }

        val raw = withContext(Dispatchers.IO) {
            val database = db ?: openDb(context.getDatabasePath(DB_FILE_NAME))
            val chainRow = database.rawQuery(
                """
                SELECT id, group_num, group_title, element, title, book_page,
                       viewbox, omega_label, notes, svg_zlib
                FROM chains
                WHERE id = ?
                """.trimIndent(),
                arrayOf(chainId),
            ).use { c ->
                if (!c.moveToFirst()) return@withContext null
                RawChainRow(
                    id = c.getString(0) ?: chainId,
                    groupNum = c.getInt(1),
                    groupTitle = c.getString(2) ?: "",
                    element = c.getString(3) ?: "",
                    title = c.getString(4) ?: "",
                    bookPage = if (c.isNull(5)) null else c.getInt(5),
                    viewbox = c.getString(6) ?: "",
                    omegaLabel = c.getString(7) ?: "",
                    notes = c.getString(8) ?: "",
                    svgZlib = c.getBlob(9),
                )
            }

            val compRows = ArrayList<RawCompoundRow>()
            database.rawQuery(
                """
                SELECT x_num, formula_html, formula_plain, color, omega, sources, trivial, boxes_json
                FROM compounds
                WHERE chain_id = ?
                ORDER BY x_num ASC
                """.trimIndent(),
                arrayOf(chainId),
            ).use { c ->
                while (c.moveToNext()) {
                    compRows.add(
                        RawCompoundRow(
                            xNum = c.getInt(0),
                            formulaHtml = c.getString(1) ?: "",
                            formulaPlain = c.getString(2) ?: "",
                            color = c.getString(3) ?: "",
                            omega = c.getString(4) ?: "",
                            sources = c.getString(5) ?: "",
                            trivial = c.getString(6) ?: "",
                            boxesJson = c.getString(7) ?: "[]",
                        )
                    )
                }
            }
            chainRow to compRows
        } ?: return null

        val detail = withContext(Dispatchers.Default) {
            val (row, compRows) = raw
            val svg = if (row.svgZlib != null && row.svgZlib.isNotEmpty()) {
                decompressZlib(row.svgZlib)
            } else {
                ""
            }

            val compounds = LinkedHashMap<Int, InorganicCompound>(compRows.size)
            for (cr in compRows) {
                compounds[cr.xNum] = InorganicCompound(
                    xNum = cr.xNum,
                    formulaHtml = cr.formulaHtml,
                    formulaPlain = cr.formulaPlain,
                    color = cr.color,
                    omega = cr.omega,
                    sources = cr.sources,
                    trivial = cr.trivial,
                    boxes = parseBoxes(cr.boxesJson),
                )
            }

            InorganicChainDetail(
                id = row.id,
                groupNum = row.groupNum,
                groupTitle = row.groupTitle,
                element = row.element,
                title = row.title,
                bookPage = row.bookPage,
                viewbox = row.viewbox,
                omegaLabel = normalizeOmegaLabel(row.omegaLabel, row.element),
                notes = row.notes,
                svg = svg,
                compounds = compounds,
            )
        }

        chainCache.put(chainId, detail)
        return detail
    }

    fun close() {
        chainCache.evictAll()
        db?.close()
        db = null
    }

    private fun decompressZlib(compressed: ByteArray): String {
        val inflater = Inflater()
        return try {
            inflater.setInput(compressed)
            val out = ByteArrayOutputStream(compressed.size * 3)
            val buffer = ByteArray(16 * 1024)
            while (!inflater.finished()) {
                val count = inflater.inflate(buffer)
                if (count == 0) {
                    if (inflater.needsInput() || inflater.needsDictionary()) break
                } else {
                    out.write(buffer, 0, count)
                }
            }
            out.toString(Charsets.UTF_8.name())
        } finally {
            inflater.end()
        }
    }

    private fun parseBoxes(boxesJson: String): List<InorganicCompoundBox> {
        if (boxesJson.isBlank()) return emptyList()
        return try {
            val arr = JSONArray(boxesJson)
            buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    add(
                        InorganicCompoundBox(
                            x = obj.optDouble("x", 0.0),
                            y = obj.optDouble("y", 0.0),
                            w = obj.optDouble("w", 0.0),
                            h = obj.optDouble("h", 0.0),
                            color = obj.optString("color", ""),
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun normalizeOmegaLabel(rawLabel: String, element: String): String {
        val cleaned = OMEGA_PERCENT_SUFFIX_REGEX.replace(rawLabel.trim(), "").trim()
        if (cleaned.isNotEmpty()) return cleaned
        val el = element.trim()
        return if (el.isNotEmpty()) "ω($el)" else "ω"
    }

    private data class RawChainRow(
        val id: String,
        val groupNum: Int,
        val groupTitle: String,
        val element: String,
        val title: String,
        val bookPage: Int?,
        val viewbox: String,
        val omegaLabel: String,
        val notes: String,
        val svgZlib: ByteArray?,
    )

    private data class RawCompoundRow(
        val xNum: Int,
        val formulaHtml: String,
        val formulaPlain: String,
        val color: String,
        val omega: String,
        val sources: String,
        val trivial: String,
        val boxesJson: String,
    )
}
