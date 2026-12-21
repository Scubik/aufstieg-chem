package com.aufchem.aufstieg.ui.screens

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CheckCircleOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.FitScreen
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.BaselineShift
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.aufchem.aufstieg.InorganicChainUiState
import com.aufchem.aufstieg.data.InorganicChainDetail
import com.aufchem.aufstieg.ui.theme.LocalChemDiagramTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

private val XML_DECL_REGEX = Regex(
    """^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!DOCTYPE[^>]*>\s*)?""",
    RegexOption.IGNORE_CASE,
)
private val SVG_OPEN_REGEX = Regex("""<svg\b[^>]*>""", RegexOption.IGNORE_CASE)
private val VIEWBOX_ATTR_REGEX = Regex("""viewBox\s*=\s*["']([^"']+)["']""", RegexOption.IGNORE_CASE)

@Composable
fun InorganicChainScreen(
    state: InorganicChainUiState,
    isFavorite: Boolean,
    isCompleted: Boolean,
    onBack: () -> Unit,
    onToggleFavorite: () -> Unit,
    onToggleCompleted: () -> Unit,
) {
    val meta = state.meta ?: return
    val detail = state.detail
    val diagTheme = LocalChemDiagramTheme.current

    val compoundKeys = remember(detail) {
        detail?.sortedCompoundKeys ?: emptyList()
    }

    var selectedX by remember(detail?.id) { mutableStateOf(compoundKeys.firstOrNull()) }
    var revealedKeys by remember(detail?.id) { mutableStateOf<Set<Int>>(emptySet()) }
    var focusRequestNonce by remember(detail?.id) { mutableStateOf(0) }
    var showNotesDialog by remember { mutableStateOf(false) }

    val webViewRef = remember { mutableStateOf<WebView?>(null) }
    val pillListState = rememberLazyListState()

    LaunchedEffect(selectedX, compoundKeys) {
        val x = selectedX ?: return@LaunchedEffect
        val idx = compoundKeys.indexOf(x)
        if (idx >= 0) {
            pillListState.animateScrollToItem(idx)
        }
    }

    LaunchedEffect(selectedX, focusRequestNonce, detail?.id) {
        val wv = webViewRef.value ?: return@LaunchedEffect
        val xJs = selectedX?.toString() ?: "null"
        val focusJs = if (focusRequestNonce > 0) "true" else "false"
        wv.evaluateJavascript("window.setHighlight && window.setHighlight($xJs, $focusJs);", null)
    }

    LaunchedEffect(revealedKeys, detail?.id) {
        val wv = webViewRef.value ?: return@LaunchedEffect
        val arr = JSONArray(revealedKeys.toList()).toString()
        wv.evaluateJavascript("window.setRevealed && window.setRevealed($arr);", null)
    }

    LaunchedEffect(diagTheme.isDark, diagTheme.adaptiveDark, detail?.id) {
        val wv = webViewRef.value ?: return@LaunchedEffect
        wv.evaluateJavascript(
            "window.setTheme && window.setTheme(${diagTheme.isDark}, ${diagTheme.adaptiveDark});",
            null,
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
    ) {
        // Top bar
        Surface(
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 1.dp,
        ) {
            Column {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = onBack) {
                        Icon(
                            Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = "Назад",
                        )
                    }

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(end = 4.dp),
                    ) {
                        Text(
                            text = detail?.title ?: meta.title,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        val subtitle = buildString {
                            append(meta.galaxy.label)
                            if (meta.groupTitle.isNotBlank()) {
                                append(" · ")
                                append(meta.groupTitle)
                            }
                            if (meta.bookPage != null) {
                                append(" · стр. ")
                                append(meta.bookPage)
                            }
                        }
                        Text(
                            text = subtitle,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }

                    if (compoundKeys.isNotEmpty()) {
                        val allRevealed = revealedKeys.size >= compoundKeys.size
                        IconButton(
                            onClick = {
                                revealedKeys = if (allRevealed) emptySet() else compoundKeys.toSet()
                            },
                        ) {
                            Icon(
                                imageVector = if (allRevealed) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = if (allRevealed) "Скрыть все" else "Открыть все",
                            )
                        }
                    }

                    IconButton(onClick = onToggleFavorite) {
                        Icon(
                            imageVector = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                            contentDescription = "Избранное",
                            tint = if (isFavorite) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }

                    IconButton(onClick = onToggleCompleted) {
                        Icon(
                            imageVector = if (isCompleted) Icons.Rounded.CheckCircle else Icons.Rounded.CheckCircleOutline,
                            contentDescription = "Изучено",
                            tint = if (isCompleted) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
        }

        // Main content
        when {
            state.isLoading -> {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        CircularProgressIndicator()
                        Text(
                            text = "Загрузка схемы элемента...",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            state.error != null || detail == null -> {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(24.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Text(
                            text = state.error ?: "Цепочка не найдена",
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.error,
                        )
                        Button(onClick = onBack) {
                            Text("Назад")
                        }
                    }
                }
            }

            else -> {
                // Interactive SVG Canvas
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                ) {
                    InorganicSvgWebView(
                        detail = detail,
                        isDark = diagTheme.isDark,
                        adaptiveDark = diagTheme.adaptiveDark,
                        onWebViewReady = { wv ->
                            webViewRef.value = wv
                            val xJs = selectedX?.toString() ?: "null"
                            val revJs = JSONArray(revealedKeys.toList()).toString()
                            wv.evaluateJavascript(
                                "window.setTheme && window.setTheme(${diagTheme.isDark}, ${diagTheme.adaptiveDark});" +
                                    "window.setRevealed && window.setRevealed($revJs);" +
                                    "window.setHighlight && window.setHighlight($xJs, false);",
                                null,
                            )
                        },
                        onSelectCompound = { xNum ->
                            selectedX = xNum
                        },
                        modifier = Modifier.fillMaxSize(),
                    )

                    // Floating zoom controls
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.92f),
                        tonalElevation = 2.dp,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(12.dp),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp),
                        ) {
                            IconButton(
                                onClick = { webViewRef.value?.evaluateJavascript("window.zoomOut && window.zoomOut();", null) },
                                modifier = Modifier.size(36.dp),
                            ) {
                                Icon(Icons.Rounded.Remove, contentDescription = "Уменьшить", modifier = Modifier.size(18.dp))
                            }
                            IconButton(
                                onClick = { webViewRef.value?.evaluateJavascript("window.resetFit && window.resetFit();", null) },
                                modifier = Modifier.size(36.dp),
                            ) {
                                Icon(Icons.Rounded.FitScreen, contentDescription = "По экрану", modifier = Modifier.size(18.dp))
                            }
                            IconButton(
                                onClick = { webViewRef.value?.evaluateJavascript("window.zoomIn && window.zoomIn();", null) },
                                modifier = Modifier.size(36.dp),
                            ) {
                                Icon(Icons.Rounded.Add, contentDescription = "Увеличить", modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }

                // Bottom Compound Inspector
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    tonalElevation = 2.dp,
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding(),
                    ) {
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                        // Header row + notes button
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(start = 16.dp, end = 8.dp, top = 8.dp, bottom = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    text = "Соединения X",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                                Text(
                                    text = "${revealedKeys.size} / ${compoundKeys.size} открыто",
                                    style = MaterialTheme.typography.labelMedium.copy(fontFamily = FontFamily.Monospace),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }

                            if (detail.notes.isNotBlank()) {
                                TextButton(
                                    onClick = { showNotesDialog = true },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                ) {
                                    Icon(
                                        Icons.Rounded.Info,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp),
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text("Примечания", style = MaterialTheme.typography.labelLarge)
                                }
                            }
                        }

                        // X1..Xn pills row
                        LazyRow(
                            state = pillListState,
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            items(compoundKeys, key = { it }) { xKey ->
                                val isActive = selectedX == xKey
                                val isRev = revealedKeys.contains(xKey)
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = when {
                                        isActive -> MaterialTheme.colorScheme.primary
                                        isRev -> MaterialTheme.colorScheme.secondaryContainer
                                        else -> MaterialTheme.colorScheme.surfaceContainerHigh
                                    },
                                    border = if (isActive) {
                                        null
                                    } else if (isRev) {
                                        BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.5f))
                                    } else {
                                        null
                                    },
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .clickable {
                                            selectedX = xKey
                                            focusRequestNonce += 1
                                        },
                                ) {
                                    Text(
                                        text = "X$xKey",
                                        style = MaterialTheme.typography.labelLarge.copy(
                                            fontFamily = FontFamily.Monospace,
                                            fontWeight = FontWeight.SemiBold,
                                        ),
                                        color = when {
                                            isActive -> MaterialTheme.colorScheme.onPrimary
                                            isRev -> MaterialTheme.colorScheme.onSecondaryContainer
                                            else -> MaterialTheme.colorScheme.onSurface
                                        },
                                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
                                    )
                                }
                            }
                        }

                        // Selected compound detail card
                        val activeComp = selectedX?.let { detail.compounds[it] }
                        if (selectedX != null && activeComp != null) {
                            val isRevealed = revealedKeys.contains(selectedX)
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surfaceContainerLow,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(start = 16.dp, end = 16.dp, top = 6.dp, bottom = 12.dp),
                            ) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(8.dp),
                                            color = MaterialTheme.colorScheme.primaryContainer,
                                        ) {
                                            Text(
                                                text = "Вещество X$selectedX",
                                                style = MaterialTheme.typography.labelLarge,
                                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                                            )
                                        }

                                        TextButton(
                                            onClick = {
                                                val key = selectedX ?: return@TextButton
                                                revealedKeys = if (isRevealed) {
                                                    revealedKeys - key
                                                } else {
                                                    revealedKeys + key
                                                }
                                            },
                                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                        ) {
                                            Text(
                                                text = if (isRevealed) "Скрыть" else "Открыть ответ",
                                                style = MaterialTheme.typography.labelLarge,
                                            )
                                        }
                                    }

                                    if (isRevealed) {
                                        val formulaAnnotated = remember(activeComp.formulaHtml, activeComp.formulaPlain) {
                                            val src = activeComp.formulaHtml.ifBlank { activeComp.formulaPlain }
                                            parseChemFormulaHtml(src)
                                        }
                                        Text(
                                            text = formulaAnnotated,
                                            style = MaterialTheme.typography.titleLarge.copy(
                                                fontSize = 20.sp,
                                                fontWeight = FontWeight.Bold,
                                            ),
                                            color = MaterialTheme.colorScheme.onSurface,
                                        )

                                        if (activeComp.trivial.isNotBlank()) {
                                            CompoundPropertyRow("Тривиальное название", activeComp.trivial)
                                        }
                                        if (activeComp.color.isNotBlank()) {
                                            CompoundPropertyRow("Цвет / вид", activeComp.color)
                                        }
                                        if (activeComp.omega.isNotBlank()) {
                                            CompoundPropertyRow("${detail.omegaLabel}, %", "${activeComp.omega}%")
                                        }
                                        if (activeComp.sources.isNotBlank()) {
                                            CompoundPropertyRow("Источники", activeComp.sources)
                                        }
                                    } else {
                                        if (activeComp.omega.isNotBlank()) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            ) {
                                                Text(
                                                    text = "${detail.omegaLabel}, %:",
                                                    style = MaterialTheme.typography.bodyMedium,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                )
                                                Text(
                                                    text = "${activeComp.omega}%",
                                                    style = MaterialTheme.typography.titleMedium.copy(
                                                        fontFamily = FontFamily.Monospace,
                                                        fontWeight = FontWeight.Bold,
                                                    ),
                                                    color = MaterialTheme.colorScheme.primary,
                                                )
                                            }
                                        }
                                        Text(
                                            text = "Нажмите «Открыть ответ», чтобы увидеть формулу и свойства.",
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        } else {
                            Text(
                                text = "Нажмите на вещество X на схеме или выберите номер выше.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                            )
                        }
                    }
                }
            }
        }
    }

    if (showNotesDialog && detail != null) {
        AlertDialog(
            onDismissRequest = { showNotesDialog = false },
            title = { Text("Примечания к схеме") },
            text = {
                Text(
                    text = detail.notes,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                )
            },
            confirmButton = {
                TextButton(onClick = { showNotesDialog = false }) {
                    Text("Закрыть")
                }
            },
        )
    }
}

@Composable
private fun CompoundPropertyRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(
            text = "$label:",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
            color = MaterialTheme.colorScheme.onSurface,
        )
    }
}

private class InorganicJsBridge(
    private val onSelect: (Int) -> Unit,
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun onSelectCompound(xNum: Int) {
        mainHandler.post {
            onSelect(xNum)
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun InorganicSvgWebView(
    detail: InorganicChainDetail,
    isDark: Boolean,
    adaptiveDark: Boolean,
    onWebViewReady: (WebView) -> Unit,
    onSelectCompound: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val htmlFileState = produceState<File?>(initialValue = null, key1 = detail.id) {
        value = withContext(Dispatchers.IO) {
            val html = buildChainHtml(detail, initialDark = isDark, initialAdaptiveDark = adaptiveDark)
            val file = File(context.cacheDir, "inorganic_chain_${detail.id}.html")
            file.writeText(html, Charsets.UTF_8)
            file
        }
    }

    var createdWebView by remember(detail.id) { mutableStateOf<WebView?>(null) }

    DisposableEffect(detail.id) {
        onDispose {
            createdWebView?.apply {
                stopLoading()
                removeJavascriptInterface("AndroidBridge")
                destroy()
            }
            createdWebView = null
            File(context.cacheDir, "inorganic_chain_${detail.id}.html").delete()
        }
    }

    val htmlFile = htmlFileState.value
    if (htmlFile == null) {
        Box(
            modifier = modifier,
            contentAlignment = Alignment.Center,
        ) {
            CircularProgressIndicator()
        }
        return
    }

    val bgColor = if (isDark) 0xFF0D1117.toInt() else 0xFFEEF1F5.toInt()

    AndroidView(
        factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT,
                )
                setBackgroundColor(bgColor)
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = false
                    allowFileAccess = true
                    allowContentAccess = false
                    setSupportZoom(false)
                    builtInZoomControls = false
                    displayZoomControls = false
                    useWideViewPort = false
                    loadWithOverviewMode = false
                    cacheMode = WebSettings.LOAD_NO_CACHE
                }
                webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView?, url: String?) {
                        if (view != null) {
                            onWebViewReady(view)
                        }
                    }
                }
                addJavascriptInterface(InorganicJsBridge(onSelectCompound), "AndroidBridge")
                loadUrl(Uri.fromFile(htmlFile).toString())
                createdWebView = this
            }
        },
        update = { wv ->
            wv.setBackgroundColor(bgColor)
            wv.evaluateJavascript(
                "window.setTheme && window.setTheme($isDark, $adaptiveDark);",
                null,
            )
        },
        modifier = modifier,
    )
}

private fun parseViewBox(rawViewBox: String, svg: String): String {
    val trimmed = rawViewBox.trim()
    val candidate = trimmed.ifEmpty {
        VIEWBOX_ATTR_REGEX.find(svg)?.groupValues?.getOrNull(1)?.trim().orEmpty()
    }
    val nums = candidate.split(Regex("""[\s,]+""")).mapNotNull { it.toDoubleOrNull() }
    return if (nums.size == 4 && nums[2] > 0 && nums[3] > 0) {
        "${nums[0]} ${nums[1]} ${nums[2]} ${nums[3]}"
    } else {
        "0 0 475 700"
    }
}

private fun prepareSvg(svg: String, viewBox: String): String {
    val cleaned = XML_DECL_REGEX.replace(svg, "").trim()
    val openTag = """<svg id="scheme" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="$viewBox">"""
    return if (SVG_OPEN_REGEX.containsMatchIn(cleaned)) {
        SVG_OPEN_REGEX.replaceFirst(cleaned, openTag)
    } else {
        "$openTag$cleaned</svg>"
    }
}

private fun buildChainHtml(
    detail: InorganicChainDetail,
    initialDark: Boolean,
    initialAdaptiveDark: Boolean,
): String {
    val viewBox = parseViewBox(detail.viewbox, detail.svg)
    val preparedSvg = prepareSvg(detail.svg, viewBox)

    val boxesJson = JSONObject().apply {
        for ((xNum, comp) in detail.compounds) {
            val arr = JSONArray()
            for (b in comp.boxes) {
                arr.put(
                    JSONObject().apply {
                        put("x", b.x)
                        put("y", b.y)
                        put("w", b.w)
                        put("h", b.h)
                    }
                )
            }
            put(xNum.toString(), arr)
        }
    }.toString()

    val themeClasses = buildString {
        if (initialDark) append("dark ")
        if (initialAdaptiveDark) append("adaptive ")
    }.trim()

    return """<!doctype html>
<html lang="ru" class="$themeClasses">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
    background: #eef1f5;
    touch-action: none;
    user-select: none;
  }
  html.dark body { background: #0D1117; }
  #view {
    position: absolute; inset: 0; overflow: hidden; touch-action: none;
  }
  #board {
    position: absolute; left: 0; top: 0; transform-origin: 0 0;
    background: #ffffff;
    border-radius: 6px;
    box-shadow: 0 6px 28px rgba(15, 23, 42, 0.12);
  }
  html.dark.adaptive #board {
    background: #161c28;
    box-shadow: 0 8px 34px rgba(0, 0, 0, 0.45);
  }
  html.dark:not(.adaptive) #board {
    background: #ffffff;
  }
  #svg-layer {
    width: 100%; height: 100%;
  }
  #svg-layer svg {
    width: 100%; height: 100%; display: block;
  }
  html.dark.adaptive #svg-layer {
    filter: invert(0.92) hue-rotate(180deg);
  }
  #hot-overlay {
    position: absolute; inset: 0; width: 100%; height: 100%;
  }
  #hot-overlay rect {
    fill: rgba(233, 237, 242, 0.45);
    stroke: #94a3b8;
    stroke-width: 0.6;
    stroke-dasharray: 1.5 1;
    rx: 1.5;
    cursor: pointer;
  }
  html.dark.adaptive #hot-overlay rect {
    fill: rgba(32, 42, 61, 0.52);
    stroke: #475569;
  }
  #hot-overlay rect.revealed {
    fill: rgba(46, 158, 91, 0.22);
    stroke: #2e9e5b;
    stroke-dasharray: none;
  }
  html.dark.adaptive #hot-overlay rect.revealed {
    fill: rgba(63, 185, 119, 0.28);
    stroke: #3fb977;
  }
  #hot-overlay rect.active {
    fill: rgba(37, 99, 235, 0.28);
    stroke: #2563eb;
    stroke-width: 1.2;
    stroke-dasharray: none;
  }
  html.dark.adaptive #hot-overlay rect.active {
    fill: rgba(96, 165, 250, 0.34);
    stroke: #60a5fa;
  }
</style>
</head>
<body>
<div id="view">
  <div id="board">
    <div id="svg-layer">$preparedSvg</div>
    <svg id="hot-overlay" viewBox="$viewBox" preserveAspectRatio="none"></svg>
  </div>
</div>
<script>
(function() {
  const BOXES = $boxesJson;
  const vbParts = "$viewBox".split(/[\s,]+/).map(Number);
  const vx = vbParts[0] || 0, vy = vbParts[1] || 0;
  const vw = vbParts[2] || 475, vh = vbParts[3] || 700;

  const view = document.getElementById('view');
  const board = document.getElementById('board');
  const hot = document.getElementById('hot-overlay');

  board.style.width = vw + 'px';
  board.style.height = vh + 'px';

  let scale = 1, fitScale = 1, tx = 0, ty = 0;
  let activeX = null;
  let revealedSet = new Set();
  const rectMap = new Map();
  let lastViewW = 0, lastViewH = 0;

  function applyTransform() {
    board.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
  }

  function clampTransform() {
    const pw = view.clientWidth || 360;
    const ph = view.clientHeight || 360;
    const bw = vw * scale;
    const bh = vh * scale;
    const keep = 64;
    const minX = Math.min(pw - keep, keep - bw);
    const maxX = Math.max(pw - keep, keep - bw);
    const minY = Math.min(ph - keep, keep - bh);
    const maxY = Math.max(ph - keep, keep - bh);
    tx = Math.max(minX, Math.min(maxX, tx));
    ty = Math.max(minY, Math.min(maxY, ty));
  }

  function fitBoard() {
    const pw = view.clientWidth;
    const ph = view.clientHeight;
    if (pw <= 0 || ph <= 0) return;
    lastViewW = pw;
    lastViewH = ph;
    const pad = 16;
    fitScale = Math.max(0.2, Math.min(4.0, Math.min((pw - pad * 2) / vw, (ph - pad * 2) / vh)));
    scale = fitScale;
    tx = (pw - vw * scale) / 2;
    ty = (ph - vh * scale) / 2;
    applyTransform();
  }

  function zoomBy(factor, cx, cy) {
    const pw = view.clientWidth || 360;
    const ph = view.clientHeight || 360;
    const px = cx !== undefined ? cx : pw / 2;
    const py = cy !== undefined ? cy : ph / 2;
    const nextScale = Math.max(fitScale * 0.5, Math.min(fitScale * 8, scale * factor));
    const ratio = nextScale / scale;
    scale = nextScale;
    tx = px - (px - tx) * ratio;
    ty = py - (py - ty) * ratio;
    clampTransform();
    applyTransform();
  }

  function renderHotspots() {
    const NS = 'http://www.w3.org/2000/svg';
    hot.innerHTML = '';
    rectMap.clear();
    Object.keys(BOXES).forEach(function(key) {
      const xNum = Number(key);
      const list = BOXES[key] || [];
      const rects = [];
      list.forEach(function(b) {
        const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', b.x);
        r.setAttribute('y', b.y);
        r.setAttribute('width', b.w);
        r.setAttribute('height', b.h);
        r.setAttribute('rx', '1.5');
        r.dataset.xnum = key;
        hot.appendChild(r);
        rects.push(r);
      });
      rectMap.set(xNum, rects);
    });
    refreshClasses();
  }

  function refreshClasses() {
    rectMap.forEach(function(rects, xNum) {
      const isAct = activeX === xNum;
      const isRev = revealedSet.has(xNum);
      rects.forEach(function(r) {
        r.classList.toggle('active', isAct);
        r.classList.toggle('revealed', isRev);
      });
    });
  }

  function focusOn(xNum) {
    const list = BOXES[String(xNum)];
    if (!list || !list.length) return;
    const b = list[0];
    const pw = view.clientWidth || 360;
    const ph = view.clientHeight || 360;
    const bx = b.x + b.w / 2 - vx;
    const by = b.y + b.h / 2 - vy;
    const sx = tx + bx * scale;
    const sy = ty + by * scale;
    const margin = 48;
    if (sx < margin || sx > pw - margin || sy < margin || sy > ph - margin) {
      tx = pw / 2 - bx * scale;
      ty = ph / 2 - by * scale;
      clampTransform();
      applyTransform();
    }
  }

  window.setHighlight = function(xNum, shouldFocus) {
    activeX = xNum;
    refreshClasses();
    if (shouldFocus && xNum !== null) {
      focusOn(xNum);
    }
  };

  window.setRevealed = function(arr) {
    revealedSet = new Set((arr || []).map(Number));
    refreshClasses();
  };

  window.setTheme = function(isDark, adaptiveDark) {
    document.documentElement.classList.toggle('dark', !!isDark);
    document.documentElement.classList.toggle('adaptive', !!adaptiveDark);
  };

  window.zoomIn = function() { zoomBy(1.3); };
  window.zoomOut = function() { zoomBy(1 / 1.3); };
  window.resetFit = function() { fitBoard(); };

  const pointers = new Map();
  let dragStart = null;
  let pinchStart = null;
  let moved = false;
  let lastTapTime = 0;

  view.addEventListener('pointerdown', function(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      moved = false;
      dragStart = { x: e.clientX, y: e.clientY, ox: tx, oy: ty };
      pinchStart = null;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const rect = view.getBoundingClientRect();
      pinchStart = {
        dist: Math.max(1, dist),
        scale: scale,
        mx: (pts[0].x + pts[1].x) / 2 - rect.left,
        my: (pts[0].y + pts[1].y) / 2 - rect.top,
        ox: tx,
        oy: ty,
      };
      dragStart = null;
      moved = true;
    }
  });

  view.addEventListener('pointermove', function(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinchStart) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextScale = Math.max(fitScale * 0.5, Math.min(fitScale * 8, pinchStart.scale * (dist / pinchStart.dist)));
      const ratio = nextScale / pinchStart.scale;
      scale = nextScale;
      tx = pinchStart.mx - (pinchStart.mx - pinchStart.ox) * ratio;
      ty = pinchStart.my - (pinchStart.my - pinchStart.oy) * ratio;
      clampTransform();
      applyTransform();
    } else if (pointers.size === 1 && dragStart) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true;
      }
      if (moved) {
        tx = dragStart.ox + dx;
        ty = dragStart.oy + dy;
        clampTransform();
        applyTransform();
      }
    }
  });

  function onPointerEnd(e) {
    const wasSingleTap = !moved && pointers.size === 1 && pointers.has(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) dragStart = null;

    if (wasSingleTap) {
      const targetRect = e.target && e.target.closest ? e.target.closest('#hot-overlay rect') : null;
      if (targetRect && targetRect.dataset.xnum) {
        const xNum = Number(targetRect.dataset.xnum);
        if (window.AndroidBridge && window.AndroidBridge.onSelectCompound) {
          window.AndroidBridge.onSelectCompound(xNum);
        }
        return;
      }
      const now = Date.now();
      if (now - lastTapTime < 300) {
        lastTapTime = 0;
        if (scale > fitScale * 1.25) {
          fitBoard();
        } else {
          const rect = view.getBoundingClientRect();
          zoomBy(2, e.clientX - rect.left, e.clientY - rect.top);
        }
      } else {
        lastTapTime = now;
      }
    }
  }

  view.addEventListener('pointerup', onPointerEnd);
  view.addEventListener('pointercancel', onPointerEnd);
  window.addEventListener('resize', fitBoard);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(function() {
      const pw = view.clientWidth;
      const ph = view.clientHeight;
      if (pw > 0 && ph > 0 && (pw !== lastViewW || ph !== lastViewH)) {
        fitBoard();
      }
    }).observe(view);
  }

  renderHotspots();
  fitBoard();
  requestAnimationFrame(fitBoard);
  setTimeout(fitBoard, 120);
})();
</script>
</body>
</html>"""
}

private fun parseChemFormulaHtml(raw: String): AnnotatedString {
    if (raw.isEmpty()) return AnnotatedString("")
    return buildAnnotatedString {
        var i = 0
        var subDepth = 0
        var supDepth = 0
        var italicDepth = 0
        var boldDepth = 0

        fun activeStyle(): SpanStyle? {
            if (subDepth == 0 && supDepth == 0 && italicDepth == 0 && boldDepth == 0) return null
            return SpanStyle(
                fontSize = if (subDepth > 0 || supDepth > 0) 13.sp else androidx.compose.ui.unit.TextUnit.Unspecified,
                baselineShift = when {
                    subDepth > 0 -> BaselineShift.Subscript
                    supDepth > 0 -> BaselineShift.Superscript
                    else -> null
                },
                fontStyle = if (italicDepth > 0) FontStyle.Italic else null,
                fontWeight = if (boldDepth > 0) FontWeight.Bold else null,
            )
        }

        while (i < raw.length) {
            when (raw[i]) {
                '<' -> {
                    val close = raw.indexOf('>', i + 1)
                    if (close == -1) {
                        append('<')
                        i++
                    } else {
                        val tag = raw.substring(i + 1, close).trim().lowercase()
                        when {
                            tag == "sub" -> subDepth++
                            tag == "/sub" -> subDepth = (subDepth - 1).coerceAtLeast(0)
                            tag == "sup" -> supDepth++
                            tag == "/sup" -> supDepth = (supDepth - 1).coerceAtLeast(0)
                            tag == "i" || tag == "em" -> italicDepth++
                            tag == "/i" || tag == "/em" -> italicDepth = (italicDepth - 1).coerceAtLeast(0)
                            tag == "b" || tag == "strong" -> boldDepth++
                            tag == "/b" || tag == "/strong" -> boldDepth = (boldDepth - 1).coerceAtLeast(0)
                            tag.startsWith("br") -> append('\n')
                        }
                        i = close + 1
                    }
                }
                '&' -> {
                    val semi = raw.indexOf(';', i + 1)
                    if (semi == -1 || semi - i > 10) {
                        append('&')
                        i++
                    } else {
                        val entity = raw.substring(i + 1, semi)
                        val decoded = when (entity.lowercase()) {
                            "middot" -> "·"
                            "minus" -> "−"
                            "ndash" -> "–"
                            "mdash" -> "—"
                            "amp" -> "&"
                            "lt" -> "<"
                            "gt" -> ">"
                            "nbsp" -> "\u00A0"
                            "quot" -> "\""
                            "#39" -> "'"
                            else -> null
                        }
                        val text = decoded ?: raw.substring(i, semi + 1)
                        val style = activeStyle()
                        if (style != null) {
                            pushStyle(style)
                            append(text)
                            pop()
                        } else {
                            append(text)
                        }
                        i = semi + 1
                    }
                }
                else -> {
                    val nextSpecial = raw.indexOfAny(charArrayOf('<', '&'), i)
                    val end = if (nextSpecial == -1) raw.length else nextSpecial
                    val chunk = raw.substring(i, end)
                    val style = activeStyle()
                    if (style != null) {
                        pushStyle(style)
                        append(chunk)
                        pop()
                    } else {
                        append(chunk)
                    }
                    i = end
                }
            }
        }
    }
}
