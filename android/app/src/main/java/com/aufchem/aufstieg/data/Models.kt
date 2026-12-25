package com.aufchem.aufstieg.data

import android.graphics.Bitmap

data class CatalogItem(
    val path: String,
    val full: String,
    val name: String,
    val author: String,
    val year: String,
    val drug: String,
) {
    val isDrug: Boolean = drug.isNotBlank()
    val yearInt: Int = year.toIntOrNull() ?: 0
    val displayTitle: String = name.ifBlank { full }
    val searchBlob: String = "$full $name $author $year $drug".lowercase()
}

data class ChemBitmap(
    val bitmap: Bitmap,
    val isColored: Boolean,
) {
    val width: Int get() = bitmap.width
    val height: Int get() = bitmap.height
}

data class ReactionParts(
    val reagent: ChemBitmap?,
    val conditions: ChemBitmap?,
    val combined: ChemBitmap,
)

data class StepModel(
    val stepIndex: Int,
    val reagentNum: Int,
    val substrate: ChemBitmap,
    val reaction: ReactionParts,
    val product: ChemBitmap,
    val namedReaction: ChemBitmap?,
    val subsequence: SequenceModel?,
)

data class SequenceModel(
    val name: String,
    val path: String,
    val doi: String,
    val start: ChemBitmap?,
    val citation: ChemBitmap?,
    val steps: List<StepModel>,
)

data class HistoryEntry(
    val path: String,
    val lastStep: Int,
    val totalSteps: Int,
    val timestamp: Long,
)

enum class AppThemeMode { SYSTEM, LIGHT, DARK }

enum class ViewMode { FEED, CANVAS }

enum class CatalogFilter { ALL, DRUGS, NATURAL }

enum class SortOption { NAME_ASC, NAMED_DESC, NAMED_ASC, YEAR_DESC, YEAR_ASC, AUTHOR_ASC }

sealed class DbInitState {
    data object Checking : DbInitState()
    data class Copying(val progress: Float, val copiedMb: Int, val totalMb: Int) : DbInitState()
    data object Ready : DbInitState()
    data class Error(val message: String) : DbInitState()
}

enum class ElementGalaxy(
    val id: String,
    val label: String,
    val darkColorHex: Long,
    val lightColorHex: Long,
) {
    S_BLOCK("s", "s-элементы", 0xFF38BDF8, 0xFF0284C7),
    P_BLOCK("p", "p-элементы", 0xFF22C55E, 0xFF15803D),
    NOBLE_GASES("noble-gases", "Благородные газы", 0xFF22D3EE, 0xFF0E7490),
    D_BLOCK("d", "d-элементы", 0xFF94A3B8, 0xFF334155),
    PLATINUM_NOBLE("platinum-noble", "Платиноиды и Au/Ag", 0xFF7DD3FC, 0xFF0369A1),
    F_BLOCK("f", "f-элементы", 0xFFF59E0B, 0xFFB45309);

    companion object {
        private val S_ELEMENTS = setOf(
            "li", "na", "k", "rb", "cs", "be", "mg", "ca", "sr", "ba", "h", "fr", "ra"
        )
        private val P_ELEMENTS = setOf(
            "b", "al", "ga", "in", "tl", "c", "si", "ge", "sn", "pb",
            "n", "p", "as", "sb", "bi", "o", "s", "se", "te", "f", "cl", "br", "i"
        )
        private val NOBLE_ELEMENTS = setOf("he", "ne", "ar", "kr", "xe", "rn")
        private val PLATINUM_ELEMENTS = setOf("ru", "rh", "pd", "os", "ir", "pt", "ag", "au")
        private val F_ELEMENTS = setOf(
            "ln", "ac", "th", "pa", "u", "np", "pu", "am", "ce", "nd", "eu", "gd", "yb", "cm"
        )

        fun fromElement(element: String): ElementGalaxy {
            return when (element.trim().lowercase()) {
                in S_ELEMENTS -> S_BLOCK
                in P_ELEMENTS -> P_BLOCK
                in NOBLE_ELEMENTS -> NOBLE_GASES
                in PLATINUM_ELEMENTS -> PLATINUM_NOBLE
                in F_ELEMENTS -> F_BLOCK
                else -> D_BLOCK
            }
        }
    }
}

data class InorganicChainMeta(
    val id: String,
    val groupNum: Int,
    val groupTitle: String,
    val element: String,
    val title: String,
    val bookPage: Int?,
    val xCount: Int,
) {
    val galaxy: ElementGalaxy = ElementGalaxy.fromElement(element)
    val searchBlob: String = "$id $element $title $groupTitle ${galaxy.label}".lowercase()
}

data class InorganicCompoundBox(
    val x: Double,
    val y: Double,
    val w: Double,
    val h: Double,
    val color: String = "",
)

data class InorganicCompound(
    val xNum: Int,
    val formulaHtml: String,
    val formulaPlain: String,
    val color: String,
    val omega: String,
    val sources: String,
    val trivial: String,
    val boxes: List<InorganicCompoundBox>,
)

data class InorganicChainDetail(
    val id: String,
    val groupNum: Int,
    val groupTitle: String,
    val element: String,
    val title: String,
    val bookPage: Int?,
    val viewbox: String,
    val omegaLabel: String,
    val notes: String,
    val svg: String,
    val compounds: Map<Int, InorganicCompound>,
) {
    val galaxy: ElementGalaxy = ElementGalaxy.fromElement(element)
    val sortedCompoundKeys: List<Int> = compounds.keys.sorted()
}
