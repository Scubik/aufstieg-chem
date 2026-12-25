package com.aufchem.aufstieg.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import org.json.JSONObject
import java.text.Normalizer
import kotlin.math.ceil
import kotlin.math.max

data class NamedReactionMeta(
    val id: String,
    val short: String,
    val ru: String,
    val statsCount: Int,
    val normalizedForms: List<String>,
)

data class ChainReactions(
    val rxns: List<String>,
    val steps: Map<Int, List<String>>,
)

data class ReactionSearchResult(
    val ids: Set<String>,
    val exact: Boolean,
)

/**
 * Loads the bundled 381-reaction metadata + CbyD step index from assets,
 * mirroring web/src/data/namedReactions.ts (same colors, search, and pills).
 */
class NamedReactionsRepository(private val context: Context) {
    @Volatile
    var metaById: Map<String, NamedReactionMeta> = emptyMap()
        private set

    @Volatile
    var chains: Map<String, ChainReactions> = emptyMap()
        private set

    @Volatile
    private var entries: List<NamedReactionMeta> = emptyList()

    @Volatile
    private var loaded = false

    fun ensureLoaded() {
        if (loaded) return
        synchronized(this) {
            if (loaded) return
            val metaList = mutableListOf<NamedReactionMeta>()
            val metaMap = mutableMapOf<String, NamedReactionMeta>()
            try {
                val raw = context.assets.open("named_reactions_meta.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
                val root = JSONObject(raw)
                val arr = root.optJSONArray("reactions")
                if (arr != null) {
                    for (i in 0 until arr.length()) {
                        val o = arr.optJSONObject(i) ?: continue
                        val id = o.optString("id")
                        if (id.isBlank()) continue
                        val short = o.optString("short", id)
                        val ru = o.optString("ru", id)
                        val statsCount = o.optInt("statsCount", 0)
                        val forms = mutableListOf(normalizeQuery(id), normalizeQuery(short), normalizeQuery(ru))
                        val al = o.optJSONArray("aliases")
                        if (al != null) {
                            for (j in 0 until al.length()) {
                                val v = al.optString(j)
                                if (v.isNotBlank()) forms.add(normalizeQuery(v))
                            }
                        }
                        val meta = NamedReactionMeta(id, short, ru, statsCount, forms.distinct())
                        metaList.add(meta)
                        metaMap[id] = meta
                    }
                }
            } catch (_: Exception) {
                // Keep empty on error
            }

            val chainMap = mutableMapOf<String, ChainReactions>()
            try {
                val raw = context.assets.open("named_reactions_index.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
                val root = JSONObject(raw)
                val chObj = root.optJSONObject("chains")
                if (chObj != null) {
                    val keys = chObj.keys()
                    while (keys.hasNext()) {
                        val path = keys.next()
                        val entry = chObj.optJSONObject(path) ?: continue
                        val rxnsArr = entry.optJSONArray("rxns")
                        val rxns = mutableListOf<String>()
                        if (rxnsArr != null) {
                            for (i in 0 until rxnsArr.length()) {
                                val n = rxnsArr.optString(i)
                                if (n.isNotBlank()) rxns.add(n)
                            }
                        }
                        val stepsObj = entry.optJSONObject("steps")
                        val stepsMap = mutableMapOf<Int, List<String>>()
                        if (stepsObj != null) {
                            val sKeys = stepsObj.keys()
                            while (sKeys.hasNext()) {
                                val sk = sKeys.next()
                                val si = sk.toIntOrNull() ?: continue
                                val sa = stepsObj.optJSONArray(sk) ?: continue
                                val sl = mutableListOf<String>()
                                for (i in 0 until sa.length()) {
                                    val n = sa.optString(i)
                                    if (n.isNotBlank()) sl.add(n)
                                }
                                if (sl.isNotEmpty()) stepsMap[si] = sl
                            }
                        }
                        chainMap[path] = ChainReactions(rxns, stepsMap)
                    }
                }
            } catch (_: Exception) {
                // Keep empty on error
            }

            entries = metaList
            metaById = metaMap
            chains = chainMap
            loaded = true
        }
    }

    fun stepsFor(path: String): Map<Int, List<String>>? = chains[path]?.steps?.takeIf { it.isNotEmpty() }

    fun countFor(path: String): Int = chains[path]?.rxns?.size ?: 0

    fun search(query: String): ReactionSearchResult {
        val q = normalizeQuery(query)
        if (q.length < 2) return ReactionSearchResult(emptySet(), false)
        val exact = entries.filter { it.normalizedForms.contains(q) }
        if (exact.isNotEmpty()) {
            return ReactionSearchResult(exact.map { it.id }.toSet(), true)
        }
        if (q.length < 3) return ReactionSearchResult(emptySet(), false)
        val partial = entries.filter { m -> m.normalizedForms.any { it.contains(q) } }
        return ReactionSearchResult(partial.map { it.id }.toSet(), false)
    }

    fun shortLabel(id: String): String = metaById[id]?.short ?: id
    fun ruLabel(id: String): String = metaById[id]?.ru ?: id

    companion object {
        private val LIGHT_PALETTE = intArrayOf(
            Color.parseColor("#1d4ed8"), Color.parseColor("#0f766e"), Color.parseColor("#b45309"),
            Color.parseColor("#be123c"), Color.parseColor("#6d28d9"), Color.parseColor("#0369a1"),
            Color.parseColor("#15803d"), Color.parseColor("#c2410c"), Color.parseColor("#a21caf"),
            Color.parseColor("#4338ca"), Color.parseColor("#0e7490"), Color.parseColor("#9f1239"),
            Color.parseColor("#4d7c0f"), Color.parseColor("#b91c1c"), Color.parseColor("#7c2d12"),
            Color.parseColor("#1e40af"),
        )
        private val DARK_PALETTE = intArrayOf(
            Color.parseColor("#60a5fa"), Color.parseColor("#2dd4bf"), Color.parseColor("#fbbf24"),
            Color.parseColor("#fb7185"), Color.parseColor("#a78bfa"), Color.parseColor("#38bdf8"),
            Color.parseColor("#4ade80"), Color.parseColor("#fb923c"), Color.parseColor("#e879f9"),
            Color.parseColor("#818cf8"), Color.parseColor("#22d3ee"), Color.parseColor("#fda4af"),
            Color.parseColor("#a3e635"), Color.parseColor("#f87171"), Color.parseColor("#fdba74"),
            Color.parseColor("#93c5fd"),
        )

        fun hashId(id: String): Long {
            var h = 2166136261L
            for (ch in id) {
                h = h xor ch.code.toLong()
                h = (h * 16777619L) and 0xFFFFFFFFL
            }
            return h
        }

        fun colorIntForId(id: String, dark: Boolean = false): Int {
            val pal = if (dark) DARK_PALETTE else LIGHT_PALETTE
            return pal[(hashId(id) % pal.size.toLong()).toInt()]
        }

        fun normalizeQuery(text: String): String {
            val replaced = text.lowercase()
                .replace('й', 'и')
                .replace('ё', 'е')
                .replace('ø', 'o')
                .replace("β", "beta")
            val nfd = Normalizer.normalize(replaced, Normalizer.Form.NFD)
                .replace(Regex("[\\u0300-\\u036f]"), "")
            return Normalizer.normalize(nfd, Normalizer.Form.NFC)
                .replace(Regex("[^а-яa-z0-9]+"), " ")
                .trim()
        }

        /**
         * Builds a reagent ChemBitmap with reserved vertical space above it for named-reaction pill(s).
         * When [revealed] is false, draws a neutral dashed "Реакция" pill in the exact same reserved height
         * so toggling never shifts the layout.
         */
        fun captionedReagent(
            original: ChemBitmap?,
            names: List<String>,
            shortLabelOf: (String) -> String,
            revealed: Boolean,
            dark: Boolean,
            pillHeight: Int = 56,
            gap: Int = 16,
            fontSize: Float = 33f,
        ): ChemBitmap {
            val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = fontSize
                textAlign = Paint.Align.CENTER
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            }
            val hiddenText = if (names.size > 1) "Реакции (${names.size})" else "Реакция"
            val maxLineW = max(
                ceil(textPaint.measureText(hiddenText)).toInt() + 48,
                names.maxOf { ceil(textPaint.measureText(shortLabelOf(it))).toInt() + 50 },
            )
            val width = max(original?.width ?: 0, maxLineW) + 8
            val maxLines = max(1, names.size)
            val topPad = maxLines * (pillHeight + gap)
            val height = topPad + (original?.height ?: 0)

            val bmp = Bitmap.createBitmap(max(1, width), max(1, height), Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)

            val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
            val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 3f
            }

            if (revealed) {
                names.forEachIndexed { i, id ->
                    val lbl = shortLabelOf(id)
                    val col = colorIntForId(id, dark)
                    val pw = ceil(textPaint.measureText(lbl)).toInt() + 50
                    val px = (width - pw) / 2f
                    val py = i * (pillHeight + gap) + 2f
                    val rect = RectF(px + 2f, py, px + pw - 2f, py + pillHeight - 4f)
                    bgPaint.color = if (dark) Color.parseColor("#0D1117") else Color.WHITE
                    canvas.drawRoundRect(rect, 18f, 18f, bgPaint)
                    strokePaint.color = col
                    strokePaint.pathEffect = null
                    canvas.drawRoundRect(rect, 18f, 18f, strokePaint)
                    textPaint.color = col
                    val fm = textPaint.fontMetrics
                    val cy = rect.centerY() - (fm.ascent + fm.descent) / 2f
                    canvas.drawText(lbl, rect.centerX(), cy, textPaint)
                }
            } else {
                val pw = ceil(textPaint.measureText(hiddenText)).toInt() + 48
                val px = (width - pw) / 2f
                val py = (maxLines - 1) * (pillHeight + gap) + 2f
                val rect = RectF(px + 2f, py, px + pw - 2f, py + pillHeight - 4f)
                bgPaint.color = if (dark) Color.parseColor("#1E293B") else Color.parseColor("#F1F5F9")
                canvas.drawRoundRect(rect, 18f, 18f, bgPaint)
                strokePaint.color = if (dark) Color.parseColor("#475569") else Color.parseColor("#94A3B8")
                strokePaint.pathEffect = DashPathEffect(floatArrayOf(10f, 7f), 0f)
                canvas.drawRoundRect(rect, 18f, 18f, strokePaint)
                textPaint.color = if (dark) Color.parseColor("#94A3B8") else Color.parseColor("#64748B")
                val fm = textPaint.fontMetrics
                val cy = rect.centerY() - (fm.ascent + fm.descent) / 2f
                canvas.drawText(hiddenText, rect.centerX(), cy, textPaint)
            }

            if (original != null) {
                val ox = (width - original.width) / 2f
                canvas.drawBitmap(original.bitmap, ox, topPad.toFloat(), Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
            }
            return ChemBitmap(bmp, isColored = true)
        }
    }
}
