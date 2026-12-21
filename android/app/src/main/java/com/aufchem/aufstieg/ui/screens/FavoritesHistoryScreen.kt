package com.aufchem.aufstieg.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircleOutline
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aufchem.aufstieg.data.CatalogItem
import com.aufchem.aufstieg.data.ChemBitmap
import com.aufchem.aufstieg.data.HistoryEntry
import com.aufchem.aufstieg.data.InorganicChainMeta

@Composable
fun FavoritesHistoryScreen(
    itemsByPath: Map<String, CatalogItem>,
    inorganicById: Map<String, InorganicChainMeta>,
    favorites: Set<String>,
    completed: Set<String>,
    inorganicFavorites: Set<String>,
    inorganicCompleted: Set<String>,
    history: List<HistoryEntry>,
    onToggleFavorite: (String) -> Unit,
    onToggleCompleted: (String) -> Unit,
    onToggleInorganicFavorite: (String) -> Unit,
    onToggleInorganicCompleted: (String) -> Unit,
    getCachedPreview: (String) -> ChemBitmap?,
    loadPreview: suspend (String) -> ChemBitmap?,
    onClearHistory: () -> Unit,
    onOpenItem: (CatalogItem) -> Unit,
    onOpenInorganicChain: (InorganicChainMeta) -> Unit,
    modifier: Modifier = Modifier,
) {
    var selectedTab by remember { mutableIntStateOf(0) }

    val favoriteItems = remember(favorites, itemsByPath) {
        favorites.mapNotNull { itemsByPath[it] }.sortedBy { it.displayTitle.lowercase() }
    }
    val completedItems = remember(completed, itemsByPath) {
        completed.mapNotNull { itemsByPath[it] }.sortedBy { it.displayTitle.lowercase() }
    }
    val favoriteInorganic = remember(inorganicFavorites, inorganicById) {
        inorganicFavorites.mapNotNull { inorganicById[it] }.sortedBy { it.title.lowercase() }
    }
    val completedInorganic = remember(inorganicCompleted, inorganicById) {
        inorganicCompleted.mapNotNull { inorganicById[it] }.sortedBy { it.title.lowercase() }
    }
    val favTotal = favoriteItems.size + favoriteInorganic.size
    val compTotal = completedItems.size + completedInorganic.size

    Column(
        modifier = modifier
            .fillMaxSize()
            .statusBarsPadding(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = "Коллекция",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onBackground,
            )
            if (selectedTab == 2 && history.isNotEmpty()) {
                TextButton(onClick = onClearHistory) {
                    Icon(Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.size(4.dp))
                    Text("Очистить")
                }
            }
        }

        SingleChoiceSegmentedButtonRow(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
        ) {
            SegmentedButton(
                selected = selectedTab == 0,
                onClick = { selectedTab = 0 },
                shape = SegmentedButtonDefaults.itemShape(0, 3, RoundedCornerShape(12.dp)),
                label = {
                    Text(
                        "Избранное ($favTotal)",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
            )
            SegmentedButton(
                selected = selectedTab == 1,
                onClick = { selectedTab = 1 },
                shape = SegmentedButtonDefaults.itemShape(1, 3, RoundedCornerShape(12.dp)),
                label = {
                    Text(
                        "Сделано ($compTotal)",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
            )
            SegmentedButton(
                selected = selectedTab == 2,
                onClick = { selectedTab = 2 },
                shape = SegmentedButtonDefaults.itemShape(2, 3, RoundedCornerShape(12.dp)),
                label = {
                    Text(
                        "История (${history.size})",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
            )
        }

        Spacer(Modifier.height(12.dp))

        when (selectedTab) {
            0 -> {
                if (favTotal == 0) {
                    EmptyCollectionState(
                        icon = Icons.Rounded.FavoriteBorder,
                        title = "Пока нет избранных",
                        subtitle = "Нажмите на сердечко рядом с любым синтезом или цепочкой, чтобы быстро возвращаться к ним",
                    )
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        if (favoriteInorganic.isNotEmpty()) {
                            if (favoriteItems.isNotEmpty()) {
                                item(key = "fav_inorg_hdr") {
                                    CollectionSectionHeader("Цепочки Мещерякова")
                                }
                            }
                            items(favoriteInorganic, key = { "inorg_${it.id}" }) { chain ->
                                InorganicChainCard(
                                    item = chain,
                                    isFavorite = true,
                                    isCompleted = inorganicCompleted.contains(chain.id),
                                    onToggleFavorite = { onToggleInorganicFavorite(chain.id) },
                                    onToggleCompleted = { onToggleInorganicCompleted(chain.id) },
                                    onClick = { onOpenInorganicChain(chain) },
                                )
                            }
                        }
                        if (favoriteItems.isNotEmpty()) {
                            if (favoriteInorganic.isNotEmpty()) {
                                item(key = "fav_org_hdr") {
                                    CollectionSectionHeader("Органические синтезы")
                                }
                            }
                            items(favoriteItems, key = { it.path }) { item ->
                                SynthesisCatalogCard(
                                    item = item,
                                    isFavorite = true,
                                    isCompleted = completed.contains(item.path),
                                    onToggleFavorite = { onToggleFavorite(item.path) },
                                    onToggleCompleted = { onToggleCompleted(item.path) },
                                    getCachedPreview = getCachedPreview,
                                    loadPreview = loadPreview,
                                    onClick = { onOpenItem(item) },
                                )
                            }
                        }
                        item { Spacer(Modifier.height(16.dp)) }
                    }
                }
            }

            1 -> {
                if (compTotal == 0) {
                    EmptyCollectionState(
                        icon = Icons.Rounded.CheckCircleOutline,
                        title = "Пока нет изученных",
                        subtitle = "Нажмите на галочку рядом с лайком, чтобы отмечать пройденные синтезы и цепочки",
                    )
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        if (completedInorganic.isNotEmpty()) {
                            if (completedItems.isNotEmpty()) {
                                item(key = "comp_inorg_hdr") {
                                    CollectionSectionHeader("Цепочки Мещерякова")
                                }
                            }
                            items(completedInorganic, key = { "inorg_${it.id}" }) { chain ->
                                InorganicChainCard(
                                    item = chain,
                                    isFavorite = inorganicFavorites.contains(chain.id),
                                    isCompleted = true,
                                    onToggleFavorite = { onToggleInorganicFavorite(chain.id) },
                                    onToggleCompleted = { onToggleInorganicCompleted(chain.id) },
                                    onClick = { onOpenInorganicChain(chain) },
                                )
                            }
                        }
                        if (completedItems.isNotEmpty()) {
                            if (completedInorganic.isNotEmpty()) {
                                item(key = "comp_org_hdr") {
                                    CollectionSectionHeader("Органические синтезы")
                                }
                            }
                            items(completedItems, key = { it.path }) { item ->
                                SynthesisCatalogCard(
                                    item = item,
                                    isFavorite = favorites.contains(item.path),
                                    isCompleted = true,
                                    onToggleFavorite = { onToggleFavorite(item.path) },
                                    onToggleCompleted = { onToggleCompleted(item.path) },
                                    getCachedPreview = getCachedPreview,
                                    loadPreview = loadPreview,
                                    onClick = { onOpenItem(item) },
                                )
                            }
                        }
                        item { Spacer(Modifier.height(16.dp)) }
                    }
                }
            }

            else -> {
                val historyItems = remember(history, itemsByPath) {
                    history.mapNotNull { h -> itemsByPath[h.path]?.let { it to h } }
                }
                if (historyItems.isEmpty()) {
                    EmptyCollectionState(
                        icon = Icons.Rounded.History,
                        title = "История пуста",
                        subtitle = "Здесь будут появляться синтезы, которые вы недавно открывали",
                    )
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(historyItems, key = { it.first.path }) { (item, entry) ->
                            val badge = if (entry.totalSteps > 0) {
                                "Шаг ${entry.lastStep + 1}/${entry.totalSteps}"
                            } else null
                            SynthesisCatalogCard(
                                item = item,
                                isFavorite = favorites.contains(item.path),
                                isCompleted = completed.contains(item.path),
                                onToggleFavorite = { onToggleFavorite(item.path) },
                                onToggleCompleted = { onToggleCompleted(item.path) },
                                getCachedPreview = getCachedPreview,
                                loadPreview = loadPreview,
                                onClick = { onOpenItem(item) },
                                trailingBadge = badge,
                            )
                        }
                        item { Spacer(Modifier.height(16.dp)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun CollectionSectionHeader(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.labelLarge,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(top = 6.dp, bottom = 2.dp),
    )
}

@Composable
private fun EmptyCollectionState(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    subtitle: String,
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(32.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(52.dp),
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f),
            )
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            )
        }
    }
}
