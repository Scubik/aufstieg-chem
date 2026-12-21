package com.aufchem.aufstieg.data

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.aufchem.aufstieg.R
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.tasks.await

enum class SyncStatus { IDLE, SYNCING, SYNCED, ERROR, OFFLINE }

data class AuthUserInfo(
    val uid: String,
    val email: String,
    val displayName: String,
    val photoUrl: String?,
)

data class AuthUiState(
    val user: AuthUserInfo? = null,
    val isBusy: Boolean = false,
    val syncStatus: SyncStatus = SyncStatus.IDLE,
    val syncError: String? = null,
)

data class UserSyncData(
    val favorites: Set<String>,
    val completed: Set<String>,
    val inorganicFavorites: Set<String>,
    val inorganicCompleted: Set<String>,
    val history: List<HistoryEntry>,
    val themeMode: AppThemeMode,
    val adaptiveDark: Boolean,
    val defaultViewMode: ViewMode,
)

class CloudSyncManager(
    context: Context,
    private val getLocalData: () -> UserSyncData,
    private val onMergedOrRemote: (UserSyncData) -> Unit,
) {
    private val appContext = context.applicationContext
    private val auth: FirebaseAuth? = try {
        if (FirebaseApp.getApps(appContext).isNotEmpty()) FirebaseAuth.getInstance() else null
    } catch (e: Exception) {
        Log.w(TAG, "FirebaseAuth init failed", e)
        null
    }

    private val db: FirebaseFirestore? = try {
        if (FirebaseApp.getApps(appContext).isNotEmpty()) FirebaseFirestore.getInstance() else null
    } catch (e: Exception) {
        Log.w(TAG, "Firestore init failed", e)
        null
    }

    private val _state = MutableStateFlow(
        AuthUiState(
            user = auth?.currentUser?.toInfo(),
            syncStatus = if (auth == null || db == null) SyncStatus.OFFLINE else SyncStatus.IDLE,
        )
    )
    val state: StateFlow<AuthUiState> = _state.asStateFlow()

    private var snapshotRegistration: ListenerRegistration? = null
    private var countedSessionUid: String? = null

    private val authListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        val user = firebaseAuth.currentUser
        _state.value = _state.value.copy(user = user?.toInfo())
        if (user != null) {
            startSyncListener(user)
        } else {
            stopSyncListener()
            _state.value = _state.value.copy(
                syncStatus = if (db == null) SyncStatus.OFFLINE else SyncStatus.IDLE,
                syncError = null,
            )
        }
    }

    init {
        auth?.addAuthStateListener(authListener)
    }

    suspend fun signInWithGoogle(activity: Activity): Result<AuthUserInfo> {
        val firebaseAuth = auth ?: return Result.failure(
            IllegalStateException("Firebase не настроен в этой сборке.")
        )
        val serverClientId = runCatching {
            activity.getString(R.string.default_web_client_id)
        }.getOrNull()?.trim().orEmpty()
        if (serverClientId.isEmpty()) {
            return Result.failure(
                IllegalStateException("Не найден default_web_client_id в конфигурации Firebase.")
            )
        }

        _state.value = _state.value.copy(isBusy = true, syncError = null)
        return try {
            val credentialManager = CredentialManager.create(activity)
            val idToken = requestGoogleIdToken(activity, credentialManager, serverClientId)
            val firebaseCred = GoogleAuthProvider.getCredential(idToken, null)
            val result = firebaseAuth.signInWithCredential(firebaseCred).await()
            val user = result.user ?: throw IllegalStateException("Не удалось получить профиль Google.")
            val info = user.toInfo()
            _state.value = _state.value.copy(user = info, isBusy = false, syncError = null)
            Result.success(info)
        } catch (_: GetCredentialCancellationException) {
            _state.value = _state.value.copy(isBusy = false)
            Result.failure(IllegalStateException("Вход отменён"))
        } catch (e: GoogleIdTokenParsingException) {
            Log.w(TAG, "Invalid Google ID token", e)
            _state.value = _state.value.copy(isBusy = false)
            Result.failure(IllegalStateException("Ошибка проверки токена Google"))
        } catch (e: GetCredentialException) {
            Log.w(TAG, "CredentialManager error", e)
            _state.value = _state.value.copy(isBusy = false)
            val msg = e.message?.takeIf { it.isNotBlank() } ?: "Не удалось войти через Google"
            Result.failure(IllegalStateException(msg))
        } catch (e: Exception) {
            Log.w(TAG, "Google sign-in failed", e)
            _state.value = _state.value.copy(isBusy = false)
            val msg = e.message?.takeIf { it.isNotBlank() } ?: "Не удалось выполнить вход через Google"
            Result.failure(IllegalStateException(msg))
        }
    }

    private suspend fun requestGoogleIdToken(
        activity: Activity,
        credentialManager: CredentialManager,
        serverClientId: String,
    ): String {
        val signInOption = GetSignInWithGoogleOption.Builder(serverClientId).build()
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(serverClientId)
            .setAutoSelectEnabled(false)
            .build()

        val response = try {
            credentialManager.getCredential(
                context = activity,
                request = GetCredentialRequest.Builder()
                    .addCredentialOption(googleIdOption)
                    .build(),
            )
        } catch (_: NoCredentialException) {
            credentialManager.getCredential(
                context = activity,
                request = GetCredentialRequest.Builder()
                    .addCredentialOption(signInOption)
                    .build(),
            )
        }

        val credential = response.credential
        if (credential is CustomCredential &&
            credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
        ) {
            return GoogleIdTokenCredential.createFrom(credential.data).idToken
        }
        throw IllegalStateException("Получен неподдерживаемый тип учётных данных.")
    }

    suspend fun signOut() {
        _state.value = _state.value.copy(isBusy = true)
        try {
            stopSyncListener()
            countedSessionUid = null
            auth?.signOut()
            runCatching {
                CredentialManager.create(appContext)
                    .clearCredentialState(ClearCredentialStateRequest())
            }
        } finally {
            _state.value = _state.value.copy(
                user = null,
                isBusy = false,
                syncStatus = if (db == null) SyncStatus.OFFLINE else SyncStatus.IDLE,
                syncError = null,
            )
        }
    }

    fun pushLocalData(data: UserSyncData = getLocalData()) {
        val uid = auth?.currentUser?.uid ?: return
        val firestore = db ?: return
        _state.value = _state.value.copy(syncStatus = SyncStatus.SYNCING, syncError = null)
        val payload = buildSyncPayload(data)
        firestore.collection("users").document(uid)
            .set(payload, SetOptions.merge())
            .addOnSuccessListener {
                _state.value = _state.value.copy(syncStatus = SyncStatus.SYNCED, syncError = null)
            }
            .addOnFailureListener { e ->
                Log.w(TAG, "pushLocalData failed", e)
                _state.value = _state.value.copy(
                    syncStatus = SyncStatus.ERROR,
                    syncError = e.message ?: "Ошибка синхронизации",
                )
            }
    }

    fun incrementStat(field: String) {
        val uid = auth?.currentUser?.uid ?: return
        val firestore = db ?: return
        if (field !in ALLOWED_STAT_FIELDS) return
        val patch = mapOf(
            field to FieldValue.increment(1),
            "lastSeenAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp(),
        )
        firestore.collection("users").document(uid)
            .set(patch, SetOptions.merge())
    }

    private fun startSyncListener(user: FirebaseUser) {
        stopSyncListener()
        val firestore = db ?: return
        val uid = user.uid
        val docRef = firestore.collection("users").document(uid)
        var isFirstSnapshot = true
        _state.value = _state.value.copy(syncStatus = SyncStatus.SYNCING, syncError = null)

        snapshotRegistration = docRef.addSnapshotListener { snap, error ->
            if (error != null) {
                Log.w(TAG, "Firestore listener error", error)
                _state.value = _state.value.copy(
                    syncStatus = SyncStatus.ERROR,
                    syncError = error.message ?: "Нет доступа к Firestore",
                )
                return@addSnapshotListener
            }
            if (snap == null) return@addSnapshotListener

            if (isFirstSnapshot) {
                isFirstSnapshot = false
                val local = getLocalData()
                val profilePatch = mutableMapOf<String, Any>(
                    "email" to (user.email ?: "").take(256),
                    "displayName" to (user.displayName ?: "").take(128),
                    "photoURL" to (user.photoUrl?.toString() ?: "").take(512),
                    "lastSeenAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp(),
                )
                if (countedSessionUid != uid) {
                    countedSessionUid = uid
                    profilePatch["sessionsCount"] = FieldValue.increment(1)
                }

                if (!snap.exists()) {
                    val initial = profilePatch.toMutableMap().apply {
                        put("createdAt", FieldValue.serverTimestamp())
                        putAll(buildSyncPayload(local))
                    }
                    docRef.set(initial, SetOptions.merge())
                        .addOnSuccessListener {
                            _state.value = _state.value.copy(syncStatus = SyncStatus.SYNCED, syncError = null)
                        }
                        .addOnFailureListener { e ->
                            _state.value = _state.value.copy(syncStatus = SyncStatus.ERROR, syncError = e.message)
                        }
                    return@addSnapshotListener
                }

                val remote = parseRemoteData(snap)
                val merged = mergeSyncData(local, remote)
                onMergedOrRemote(merged)

                val update = profilePatch.toMutableMap()
                if (snap.get("createdAt") == null) {
                    update["createdAt"] = FieldValue.serverTimestamp()
                }
                if (!sameSyncPayload(merged, remote)) {
                    update.putAll(buildSyncPayload(merged))
                }
                docRef.set(update, SetOptions.merge())
                    .addOnSuccessListener {
                        _state.value = _state.value.copy(syncStatus = SyncStatus.SYNCED, syncError = null)
                    }
                    .addOnFailureListener { e ->
                        _state.value = _state.value.copy(syncStatus = SyncStatus.ERROR, syncError = e.message)
                    }
                return@addSnapshotListener
            }

            if (snap.metadata.hasPendingWrites()) return@addSnapshotListener

            val remote = parseRemoteData(snap)
            val merged = mergeSyncData(getLocalData(), remote)
            onMergedOrRemote(
                merged.copy(
                    favorites = remote.favorites ?: merged.favorites,
                    completed = remote.completed ?: merged.completed,
                    inorganicFavorites = remote.inorganicFavorites ?: merged.inorganicFavorites,
                    inorganicCompleted = remote.inorganicCompleted ?: merged.inorganicCompleted,
                    history = remote.history ?: merged.history,
                    themeMode = remote.themeMode ?: merged.themeMode,
                    adaptiveDark = remote.adaptiveDark ?: merged.adaptiveDark,
                    defaultViewMode = remote.defaultViewMode ?: merged.defaultViewMode,
                )
            )
            _state.value = _state.value.copy(syncStatus = SyncStatus.SYNCED, syncError = null)
        }
    }

    private fun stopSyncListener() {
        snapshotRegistration?.remove()
        snapshotRegistration = null
    }

    fun dispose() {
        stopSyncListener()
        auth?.removeAuthStateListener(authListener)
    }

    private data class PartialRemoteData(
        val favorites: Set<String>? = null,
        val completed: Set<String>? = null,
        val inorganicFavorites: Set<String>? = null,
        val inorganicCompleted: Set<String>? = null,
        val history: List<HistoryEntry>? = null,
        val themeMode: AppThemeMode? = null,
        val adaptiveDark: Boolean? = null,
        val defaultViewMode: ViewMode? = null,
    )

    private fun parseRemoteData(snap: DocumentSnapshot): PartialRemoteData {
        val favorites = (snap.get("favorites") as? List<*>)?.let { sanitizeIdList(it).toSet() }
        val completed = (snap.get("completed") as? List<*>)?.let { sanitizeIdList(it).toSet() }
        val inorgFav = (snap.get("inorganicFavorites") as? List<*>)?.let { sanitizeIdList(it).toSet() }
        val inorgComp = (snap.get("inorganicCompleted") as? List<*>)?.let { sanitizeIdList(it).toSet() }
        val history = (snap.get("history") as? List<*>)?.let { sanitizeHistoryRaw(it) }
        val themeMode = when (snap.getString("themeMode")) {
            "system" -> AppThemeMode.SYSTEM
            "light" -> AppThemeMode.LIGHT
            "dark" -> AppThemeMode.DARK
            else -> null
        }
        val adaptiveDark = snap.getBoolean("adaptiveDark")
        val defaultViewMode = when (snap.getString("defaultViewMode")) {
            "feed" -> ViewMode.FEED
            "canvas" -> ViewMode.CANVAS
            else -> null
        }
        return PartialRemoteData(
            favorites = favorites,
            completed = completed,
            inorganicFavorites = inorgFav,
            inorganicCompleted = inorgComp,
            history = history,
            themeMode = themeMode,
            adaptiveDark = adaptiveDark,
            defaultViewMode = defaultViewMode,
        )
    }

    private fun mergeSyncData(local: UserSyncData, remote: PartialRemoteData): UserSyncData {
        return UserSyncData(
            favorites = ((remote.favorites ?: emptySet()) + local.favorites).let { sanitizeIdSet(it) },
            completed = ((remote.completed ?: emptySet()) + local.completed).let { sanitizeIdSet(it) },
            inorganicFavorites = ((remote.inorganicFavorites ?: emptySet()) + local.inorganicFavorites).let { sanitizeIdSet(it) },
            inorganicCompleted = ((remote.inorganicCompleted ?: emptySet()) + local.inorganicCompleted).let { sanitizeIdSet(it) },
            history = sanitizeHistory((remote.history ?: emptyList()) + local.history),
            themeMode = remote.themeMode ?: local.themeMode,
            adaptiveDark = remote.adaptiveDark ?: local.adaptiveDark,
            defaultViewMode = remote.defaultViewMode ?: local.defaultViewMode,
        )
    }

    private fun sameSyncPayload(a: UserSyncData, b: PartialRemoteData): Boolean {
        return a.favorites == (b.favorites ?: emptySet<String>()) &&
            a.completed == (b.completed ?: emptySet<String>()) &&
            a.inorganicFavorites == (b.inorganicFavorites ?: emptySet<String>()) &&
            a.inorganicCompleted == (b.inorganicCompleted ?: emptySet<String>()) &&
            a.history == (b.history ?: emptyList<HistoryEntry>()) &&
            a.themeMode == b.themeMode &&
            a.adaptiveDark == b.adaptiveDark &&
            a.defaultViewMode == b.defaultViewMode
    }

    private fun buildSyncPayload(data: UserSyncData): Map<String, Any> {
        val historyMaps = sanitizeHistory(data.history).map { entry ->
            val total = entry.totalSteps.coerceIn(0, 10000)
            val last = entry.lastStep.coerceIn(0, total)
            mapOf(
                "path" to entry.path.take(512),
                "lastStep" to last,
                "totalSteps" to total,
                "timestamp" to entry.timestamp.coerceAtLeast(0L),
            )
        }
        return mapOf(
            "favorites" to sanitizeIdSet(data.favorites).toList(),
            "completed" to sanitizeIdSet(data.completed).toList(),
            "inorganicFavorites" to sanitizeIdSet(data.inorganicFavorites).toList(),
            "inorganicCompleted" to sanitizeIdSet(data.inorganicCompleted).toList(),
            "history" to historyMaps,
            "themeMode" to data.themeMode.name.lowercase(),
            "adaptiveDark" to data.adaptiveDark,
            "defaultViewMode" to data.defaultViewMode.name.lowercase(),
            "lastSeenAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp(),
        )
    }

    private fun sanitizeIdList(raw: List<*>): List<String> {
        val seen = LinkedHashSet<String>()
        for (item in raw) {
            val s = (item as? String)?.take(512) ?: continue
            if (s.isEmpty()) continue
            seen.add(s)
            if (seen.size >= 2000) break
        }
        return seen.toList()
    }

    private fun sanitizeIdSet(items: Set<String>): Set<String> {
        val out = LinkedHashSet<String>()
        for (item in items) {
            val s = item.take(512)
            if (s.isEmpty()) continue
            out.add(s)
            if (out.size >= 2000) break
        }
        return out
    }

    private fun sanitizeHistoryRaw(raw: List<*>): List<HistoryEntry> {
        val parsed = ArrayList<HistoryEntry>(raw.size)
        for (entry in raw) {
            val map = entry as? Map<*, *> ?: continue
            val path = (map["path"] as? String)?.take(512) ?: continue
            if (path.isEmpty()) continue
            val total = ((map["totalSteps"] as? Number)?.toInt() ?: 0).coerceIn(0, 10000)
            val last = ((map["lastStep"] as? Number)?.toInt() ?: 0).coerceIn(0, total)
            val ts = ((map["timestamp"] as? Number)?.toLong() ?: 0L).coerceAtLeast(0L)
            parsed.add(HistoryEntry(path = path, lastStep = last, totalSteps = total, timestamp = ts))
        }
        return sanitizeHistory(parsed)
    }

    private fun sanitizeHistory(entries: List<HistoryEntry>): List<HistoryEntry> {
        val byPath = LinkedHashMap<String, HistoryEntry>()
        for (entry in entries) {
            val path = entry.path.take(512)
            if (path.isEmpty()) continue
            val total = entry.totalSteps.coerceIn(0, 10000)
            val last = entry.lastStep.coerceIn(0, total)
            val ts = entry.timestamp.coerceAtLeast(0L)
            val normalized = HistoryEntry(path = path, lastStep = last, totalSteps = total, timestamp = ts)
            val prev = byPath[path]
            if (prev == null || normalized.timestamp > prev.timestamp) {
                byPath[path] = normalized
            }
        }
        return byPath.values
            .sortedByDescending { it.timestamp }
            .take(60)
    }

    private fun FirebaseUser.toInfo(): AuthUserInfo = AuthUserInfo(
        uid = uid,
        email = email.orEmpty(),
        displayName = displayName.orEmpty(),
        photoUrl = photoUrl?.toString(),
    )

    companion object {
        private const val TAG = "CloudSyncManager"
        private val ALLOWED_STAT_FIELDS = setOf(
            "organicOpenedCount",
            "inorganicOpenedCount",
            "inorganicRevealsCount",
            "pdfExportsCount",
        )
    }
}
