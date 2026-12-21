package com.aufchem.aufstieg.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.graphics.BitmapFactory
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.CloudSync
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Forum
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aufchem.aufstieg.BuildConfig
import com.aufchem.aufstieg.data.AppThemeMode
import com.aufchem.aufstieg.data.AuthUiState
import com.aufchem.aufstieg.data.SyncStatus
import com.aufchem.aufstieg.data.ViewMode
import com.aufchem.aufstieg.ui.components.AufstiegChairLogo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL

@Composable
fun ContactsScreen(
    themeMode: AppThemeMode,
    adaptiveDarkDiagrams: Boolean,
    defaultViewMode: ViewMode,
    authState: AuthUiState,
    onSignInGoogle: () -> Unit,
    onSignOut: () -> Unit,
    onThemeModeChange: (AppThemeMode) -> Unit,
    onAdaptiveDarkChange: (Boolean) -> Unit,
    onDefaultViewModeChange: (ViewMode) -> Unit,
    onShowMessage: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current

    fun openUrl(url: String) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            context.startActivity(intent)
        } catch (_: Exception) {
            onShowMessage("Не удалось открыть ссылку")
        }
    }

    fun copyText(text: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("Aufstieg", text))
        onShowMessage("Скопировано: $text")
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            text = "Контакты и настройки",
            style = MaterialTheme.typography.headlineSmall,
            color = MaterialTheme.colorScheme.onBackground,
        )

        // Hero Aufstieg brand card
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(
                    Brush.linearGradient(
                        colors = listOf(
                            Color(0xFF1E3A8A),
                            Color(0xFF2563EB),
                            Color(0xFF1D4ED8),
                        )
                    )
                )
                .padding(20.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Color.White.copy(alpha = 0.14f),
                    modifier = Modifier.size(64.dp),
                ) {
                    AufstiegChairLogo(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(10.dp),
                        strokeColor = Color.White,
                        flagColor = Color(0xFF93C5FD),
                    )
                }
                Text(
                    text = "Aufstieg | Химия",
                    style = MaterialTheme.typography.headlineSmall,
                    color = Color.White,
                )
            }
        }

        // Section: Account & Cloud Sync
        SectionCard(title = "Аккаунт и облачная синхронизация") {
            val user = authState.user
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (user == null) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Icon(
                            Icons.Rounded.AccountCircle,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(36.dp),
                        )
                        Text(
                            text = "Войдите через Google-аккаунт, чтобы синхронизировать избранное, изученное, историю и настройки с сайтом.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    Button(
                        onClick = onSignInGoogle,
                        enabled = !authState.isBusy,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        if (authState.isBusy) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary,
                            )
                            Spacer(Modifier.width(10.dp))
                            Text("Вход…")
                        } else {
                            Icon(
                                Icons.AutoMirrored.Rounded.Login,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(Modifier.width(8.dp))
                            Text("Войти через Google")
                        }
                    }
                    if (!authState.syncError.isNullOrBlank()) {
                        Text(
                            text = authState.syncError,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                } else {
                    var avatarBitmap by remember(user.photoUrl) { mutableStateOf<ImageBitmap?>(null) }
                    LaunchedEffect(user.photoUrl) {
                        val urlStr = user.photoUrl
                        avatarBitmap = if (!urlStr.isNullOrBlank()) {
                            withContext(Dispatchers.IO) {
                                runCatching {
                                    URL(urlStr).openStream().use { stream ->
                                        BitmapFactory.decodeStream(stream)?.asImageBitmap()
                                    }
                                }.getOrNull()
                            }
                        } else {
                            null
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        val img = avatarBitmap
                        if (img != null) {
                            Image(
                                bitmap = img,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(CircleShape),
                            )
                        } else {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(CircleShape)
                                    .background(MaterialTheme.colorScheme.primaryContainer),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = (user.displayName.ifBlank { user.email }).take(1).uppercase().ifBlank { "G" },
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                                )
                            }
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = user.displayName.ifBlank { "Аккаунт Google" },
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (user.email.isNotBlank()) {
                                Text(
                                    text = user.email,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }

                    val (syncIcon, syncLabel, syncTint) = when (authState.syncStatus) {
                        SyncStatus.SYNCED -> Triple(Icons.Rounded.CloudDone, "Синхронизировано", Color(0xFF15803D))
                        SyncStatus.SYNCING -> Triple(Icons.Rounded.CloudSync, "Синхронизация…", MaterialTheme.colorScheme.primary)
                        SyncStatus.ERROR -> Triple(Icons.Rounded.CloudOff, "Ошибка синхронизации", MaterialTheme.colorScheme.error)
                        SyncStatus.OFFLINE -> Triple(Icons.Rounded.CloudOff, "Офлайн", MaterialTheme.colorScheme.onSurfaceVariant)
                        SyncStatus.IDLE -> Triple(Icons.Rounded.CloudSync, "Подключено", MaterialTheme.colorScheme.onSurfaceVariant)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Icon(
                                syncIcon,
                                contentDescription = null,
                                tint = syncTint,
                                modifier = Modifier.size(18.dp),
                            )
                            Text(
                                text = syncLabel,
                                style = MaterialTheme.typography.labelLarge,
                                color = syncTint,
                            )
                        }
                        OutlinedButton(
                            onClick = onSignOut,
                            enabled = !authState.isBusy,
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Icon(
                                Icons.AutoMirrored.Rounded.Logout,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text("Выйти")
                        }
                    }
                    if (!authState.syncError.isNullOrBlank()) {
                        Text(
                            text = authState.syncError,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                }
            }
        }

        // Section: Our Resources
        SectionCard(title = "Наши ресурсы") {
            ContactRow(
                icon = Icons.AutoMirrored.Rounded.Send,
                title = "Telegram-канал",
                subtitle = "t.me/Aufchem",
                onClick = { openUrl("https://t.me/Aufchem") },
                onCopy = { copyText("https://t.me/Aufchem") },
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
            ContactRow(
                icon = Icons.Rounded.Forum,
                title = "Группа ВКонтакте",
                subtitle = "vk.ru/Aufchem",
                onClick = { openUrl("https://vk.ru/Aufchem") },
                onCopy = { copyText("https://vk.ru/Aufchem") },
            )
        }

        // Section: Support
        SectionCard(title = "Поддержка и обратная связь") {
            Text(
                text = "Нашли ошибку или есть идея для улучшения — напишите нам в Telegram:",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            )
            ContactRow(
                icon = Icons.Rounded.PersonOutline,
                title = "@Eadweardik",
                subtitle = "t.me/Eadweardik",
                onClick = { openUrl("https://t.me/Eadweardik") },
                onCopy = { copyText("@Eadweardik") },
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
            ContactRow(
                icon = Icons.Rounded.PersonOutline,
                title = "@yasher2027",
                subtitle = "t.me/yasher2027",
                onClick = { openUrl("https://t.me/yasher2027") },
                onCopy = { copyText("@yasher2027") },
            )
        }

        // Section: Original Resource Attribution
        SectionCard(title = "Оригинальный ресурс") {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        Icons.Rounded.Science,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                    )
                    Column {
                        Text(
                            text = "Chemistry By Design",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(
                            text = "Prof. Jon T. Njardarson Group · University of Arizona",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                Text(
                    text = "База полных синтезов и реакционных схем основана на образовательном проекте Chemistry By Design Университета Аризоны.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
            ContactRow(
                icon = Icons.Rounded.Public,
                title = "Открыть Chemistry By Design",
                subtitle = "chemistrybydesign.oia.arizona.edu",
                onClick = { openUrl("https://chemistrybydesign.oia.arizona.edu/") },
                onCopy = { copyText("https://chemistrybydesign.oia.arizona.edu/") },
            )
        }

        // Section: Appearance & Preferences
        SectionCard(title = "Оформление и настройки") {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Тема приложения",
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                        val options = listOf(
                            AppThemeMode.SYSTEM to "Система",
                            AppThemeMode.LIGHT to "Светлая",
                            AppThemeMode.DARK to "Тёмная",
                        )
                        options.forEachIndexed { idx, (mode, label) ->
                            SegmentedButton(
                                selected = themeMode == mode,
                                onClick = { onThemeModeChange(mode) },
                                shape = SegmentedButtonDefaults.itemShape(idx, options.size, RoundedCornerShape(10.dp)),
                                label = { Text(label, maxLines = 1) },
                            )
                        }
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                        Text(
                            text = "Тёмный стиль формул",
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(
                            text = "В тёмной теме рисовать светлые формулы на тёмных карточках (выкл. — белая бумага)",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = adaptiveDarkDiagrams,
                        onCheckedChange = onAdaptiveDarkChange,
                    )
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Режим открытия синтеза",
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                        val modes = listOf(
                            ViewMode.FEED to "Лента",
                            ViewMode.CANVAS to "Схема",
                        )
                        modes.forEachIndexed { idx, (m, label) ->
                            SegmentedButton(
                                selected = defaultViewMode == m,
                                onClick = { onDefaultViewModeChange(m) },
                                shape = SegmentedButtonDefaults.itemShape(idx, modes.size, RoundedCornerShape(10.dp)),
                                label = { Text(label, maxLines = 1) },
                            )
                        }
                    }
                }
            }
        }

        Text(
            text = "Aufstieg | Химия · v${BuildConfig.VERSION_NAME}",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f),
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp, bottom = 12.dp),
        )
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.padding(start = 4.dp),
        )
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f)),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                content()
            }
        }
    }
}

@Composable
private fun ContactRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
    onCopy: () -> Unit,
    showOpenIcon: Boolean = true,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(start = 16.dp, end = 6.dp, top = 12.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(22.dp),
        )
        Spacer(Modifier.width(14.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        IconButton(onClick = onCopy) {
            Icon(
                Icons.Rounded.ContentCopy,
                contentDescription = "Скопировать",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(19.dp),
            )
        }
        if (showOpenIcon) {
            Icon(
                Icons.AutoMirrored.Rounded.OpenInNew,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f),
                modifier = Modifier
                    .padding(end = 10.dp)
                    .size(18.dp),
            )
        }
    }
}
