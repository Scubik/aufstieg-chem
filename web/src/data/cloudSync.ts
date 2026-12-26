import { choice } from './traffic';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  increment,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';
import type {
  AdminUserStatsRow,
  AppThemeMode,
  HistoryEntry,
  ViewMode,
} from '../types/models';

export interface UserSyncData {
  favorites: string[];
  completed: string[];
  inorganicFavorites: string[];
  inorganicCompleted: string[];
  inorganicRevealed: string[];
  history: HistoryEntry[];
  themeMode: AppThemeMode;
  adaptiveDark: boolean;
  defaultViewMode: ViewMode;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'offline';

export type StatCounterField =
  | 'sessionsCount'
  | 'organicOpenedCount'
  | 'inorganicOpenedCount'
  | 'inorganicRevealsCount'
  | 'pdfExportsCount';

function uniqueStrings(items: string[], max = 2000): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (typeof item !== 'string' || !item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

function uniqueRevealed(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (typeof item !== 'string' || !item || item.length > 128 || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= 5000) break;
  }
  return out;
}

function sanitizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const byPath = new Map<string, HistoryEntry>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.path !== 'string' || !e.path) continue;
    const totalSteps =
      typeof e.totalSteps === 'number' && Number.isFinite(e.totalSteps)
        ? Math.max(0, Math.min(10000, Math.trunc(e.totalSteps)))
        : 0;
    const lastStepRaw =
      typeof e.lastStep === 'number' && Number.isFinite(e.lastStep)
        ? Math.max(0, Math.min(10000, Math.trunc(e.lastStep)))
        : 0;
    const item: HistoryEntry = {
      path: e.path.slice(0, 512),
      lastStep: Math.min(lastStepRaw, totalSteps),
      totalSteps,
      timestamp:
        typeof e.timestamp === 'number' && Number.isFinite(e.timestamp)
          ? Math.max(0, Math.trunc(e.timestamp))
          : 0,
    };
    const prev = byPath.get(item.path);
    if (!prev || item.timestamp > prev.timestamp) {
      byPath.set(item.path, item);
    }
  }
  return Array.from(byPath.values())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 60);
}

function toMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function toNonNegInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.trunc(val)) : 0;
}

function parseRemoteData(data: DocumentData | undefined): Partial<UserSyncData> | null {
  if (!data) return null;
  const parsed: Partial<UserSyncData> = {};
  if (Array.isArray(data.favorites)) {
    parsed.favorites = uniqueStrings(data.favorites);
  }
  if (Array.isArray(data.completed)) {
    parsed.completed = uniqueStrings(data.completed);
  }
  if (Array.isArray(data.inorganicFavorites)) {
    parsed.inorganicFavorites = uniqueStrings(data.inorganicFavorites);
  }
  if (Array.isArray(data.inorganicCompleted)) {
    parsed.inorganicCompleted = uniqueStrings(data.inorganicCompleted);
  }
  if (Array.isArray(data.inorganicRevealed)) {
    parsed.inorganicRevealed = uniqueRevealed(data.inorganicRevealed);
  }
  if (Array.isArray(data.history)) {
    parsed.history = sanitizeHistory(data.history);
  }
  if (data.themeMode === 'system' || data.themeMode === 'light' || data.themeMode === 'dark') {
    parsed.themeMode = data.themeMode;
  }
  if (typeof data.adaptiveDark === 'boolean') {
    parsed.adaptiveDark = data.adaptiveDark;
  }
  if (data.defaultViewMode === 'feed' || data.defaultViewMode === 'canvas') {
    parsed.defaultViewMode = data.defaultViewMode;
  }
  return parsed;
}

export function mergeSyncData(
  local: UserSyncData,
  remote: Partial<UserSyncData> | null,
): UserSyncData {
  if (!remote) return local;

  return {
    favorites: uniqueStrings([...(remote.favorites ?? []), ...local.favorites]),
    completed: uniqueStrings([...(remote.completed ?? []), ...local.completed]),
    inorganicFavorites: uniqueStrings([
      ...(remote.inorganicFavorites ?? []),
      ...local.inorganicFavorites,
    ]),
    inorganicCompleted: uniqueStrings([
      ...(remote.inorganicCompleted ?? []),
      ...local.inorganicCompleted,
    ]),
    inorganicRevealed: uniqueRevealed([
      ...(remote.inorganicRevealed ?? []),
      ...local.inorganicRevealed,
    ]),
    history: sanitizeHistory([...(remote.history ?? []), ...local.history]),
    themeMode: remote.themeMode ?? local.themeMode,
    adaptiveDark: remote.adaptiveDark ?? local.adaptiveDark,
    defaultViewMode: remote.defaultViewMode ?? local.defaultViewMode,
  };
}

function sameSyncPayload(a: UserSyncData, b: Partial<UserSyncData> | null): boolean {
  if (!b) return false;
  return (
    JSON.stringify(a.favorites) === JSON.stringify(b.favorites ?? []) &&
    JSON.stringify(a.completed) === JSON.stringify(b.completed ?? []) &&
    JSON.stringify(a.inorganicFavorites) === JSON.stringify(b.inorganicFavorites ?? []) &&
    JSON.stringify(a.inorganicCompleted) === JSON.stringify(b.inorganicCompleted ?? []) &&
    JSON.stringify(a.inorganicRevealed) === JSON.stringify(b.inorganicRevealed ?? []) &&
    JSON.stringify(a.history) === JSON.stringify(b.history ?? []) &&
    a.themeMode === b.themeMode &&
    a.adaptiveDark === b.adaptiveDark &&
    a.defaultViewMode === b.defaultViewMode
  );
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogleAccount(): Promise<void> {
  if (!auth || !googleProvider) {
    throw new Error('Firebase не настроен. Добавьте ключи VITE_FIREBASE_* в окружение сборки.');
  }
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Вход отменён');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('Домен не добавлен в Authorized Domains в настройках Firebase Auth');
    }
    throw err instanceof Error ? err : new Error('Не удалось выполнить вход через Google');
  }
}

export async function signOutAccount(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export async function pushUserSyncData(uid: string, data: UserSyncData): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', uid);
  await setDoc(
    ref,
    {
      favorites: uniqueStrings(data.favorites),
      completed: uniqueStrings(data.completed),
      inorganicFavorites: uniqueStrings(data.inorganicFavorites),
      inorganicCompleted: uniqueStrings(data.inorganicCompleted),
      inorganicRevealed: uniqueRevealed(data.inorganicRevealed),
      history: sanitizeHistory(data.history),
      themeMode: data.themeMode,
      adaptiveDark: data.adaptiveDark,
      defaultViewMode: data.defaultViewMode,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function incrementUserStat(uid: string, field: StatCounterField): Promise<void> {
  if (!db || !uid || choice() !== 'yes') return;
  try {
    const ref = doc(db, 'users', uid);
    await setDoc(
      ref,
      {
        [field]: increment(1),
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch {
    // Non-blocking analytics
  }
}

export function subscribeUserSync(
  user: User,
  getLocalData: () => UserSyncData,
  onMergedOrRemote: (data: UserSyncData) => void,
  onStatusChange: (status: SyncStatus, errorMsg?: string) => void,
): () => void {
  if (!db) {
    onStatusChange('offline');
    return () => {};
  }

  let isFirstSnapshot = true;
  let disposed = false;
  const uid = user.uid;
  const ref = doc(db, 'users', uid);
  onStatusChange('syncing');

  const unsub = onSnapshot(
    ref,
    async (snap) => {
      if (disposed) return;
      try {
        if (isFirstSnapshot) {
          isFirstSnapshot = false;
          const local = getLocalData();
          const profileFields: Record<string, unknown> = {
            email: (user.email ?? '').slice(0, 256),
            displayName: (user.providerData?.find(p=>p.providerId==='google.com')?.displayName || user.displayName || '').slice(0, 128),
            photoURL: (user.photoURL ?? '').slice(0, 512),
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };

          if (!snap.exists()) {
            await setDoc(
              ref,
              {
                ...profileFields,
                createdAt: serverTimestamp(),
                favorites: uniqueStrings(local.favorites),
                completed: uniqueStrings(local.completed),
                inorganicFavorites: uniqueStrings(local.inorganicFavorites),
                inorganicCompleted: uniqueStrings(local.inorganicCompleted),
                inorganicRevealed: uniqueRevealed(local.inorganicRevealed),
                history: sanitizeHistory(local.history),
                themeMode: local.themeMode,
                adaptiveDark: local.adaptiveDark,
                defaultViewMode: local.defaultViewMode,
              },
              { merge: true },
            );
            if (!disposed) onStatusChange('synced');
            return;
          }

          const rawData = snap.data();
          const remote = parseRemoteData(rawData);
          const merged = mergeSyncData(local, remote);
          if (disposed) return;
          onMergedOrRemote(merged);

          const needsCreatedAt = !rawData?.createdAt;
          if (!sameSyncPayload(merged, remote)) {
            await setDoc(
              ref,
              {
                ...profileFields,
                ...(needsCreatedAt ? { createdAt: serverTimestamp() } : {}),
                favorites: uniqueStrings(merged.favorites),
                completed: uniqueStrings(merged.completed),
                inorganicFavorites: uniqueStrings(merged.inorganicFavorites),
                inorganicCompleted: uniqueStrings(merged.inorganicCompleted),
                inorganicRevealed: uniqueRevealed(merged.inorganicRevealed),
                history: sanitizeHistory(merged.history),
                themeMode: merged.themeMode,
                adaptiveDark: merged.adaptiveDark,
                defaultViewMode: merged.defaultViewMode,
              },
              { merge: true },
            );
          } else {
            await setDoc(
              ref,
              {
                ...profileFields,
                ...(needsCreatedAt ? { createdAt: serverTimestamp() } : {}),
              },
              { merge: true },
            );
          }
          if (!disposed) onStatusChange('synced');
          return;
        }

        if (snap.metadata.hasPendingWrites || disposed) {
          return;
        }

        const remote = parseRemoteData(snap.data());
        if (remote) {
          const merged = mergeSyncData(getLocalData(), remote);
          onMergedOrRemote({
            favorites: remote.favorites ?? merged.favorites,
            completed: remote.completed ?? merged.completed,
            inorganicFavorites: remote.inorganicFavorites ?? merged.inorganicFavorites,
            inorganicCompleted: remote.inorganicCompleted ?? merged.inorganicCompleted,
            inorganicRevealed: remote.inorganicRevealed ?? merged.inorganicRevealed,
            history: remote.history ?? merged.history,
            themeMode: remote.themeMode ?? merged.themeMode,
            adaptiveDark: remote.adaptiveDark ?? merged.adaptiveDark,
            defaultViewMode: remote.defaultViewMode ?? merged.defaultViewMode,
          });
        }
        onStatusChange('synced');
      } catch (e) {
        if (!disposed) {
          onStatusChange('error', e instanceof Error ? e.message : 'Ошибка синхронизации');
        }
      }
    },
    (err) => {
      if (!disposed) {
        onStatusChange('error', err.message || 'Нет доступа к Firestore');
      }
    },
  );
  return () => {
    disposed = true;
    unsub();
  };
}

export async function fetchAllUsersStats(): Promise<AdminUserStatsRow[]> {
  if (!db) {
    throw new Error('Firebase не настроен');
  }
  const snap = await getDocs(collection(db, 'users'));
  const rows: AdminUserStatsRow[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      uid: d.id,
      email: typeof data.email === 'string' ? data.email : '',
      displayName: typeof data.displayName === 'string' ? data.displayName : '',
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
      createdAtMs: toMs(data.createdAt),
      lastSeenAtMs: toMs(data.lastSeenAt) || toMs(data.updatedAt),
      sessionsCount: toNonNegInt(data.sessionsCount),
      organicOpenedCount: toNonNegInt(data.organicOpenedCount),
      inorganicOpenedCount: toNonNegInt(data.inorganicOpenedCount),
      inorganicRevealsCount: toNonNegInt(data.inorganicRevealsCount),
      pdfExportsCount: toNonNegInt(data.pdfExportsCount),
      favoritesCount: Array.isArray(data.favorites) ? data.favorites.length : 0,
      completedCount: Array.isArray(data.completed) ? data.completed.length : 0,
      inorganicFavoritesCount: Array.isArray(data.inorganicFavorites)
        ? data.inorganicFavorites.length
        : 0,
      inorganicCompletedCount: Array.isArray(data.inorganicCompleted)
        ? data.inorganicCompleted.length
        : 0,
      historyCount: Array.isArray(data.history) ? data.history.length : 0,
      themeMode:
        data.themeMode === 'light' || data.themeMode === 'dark' || data.themeMode === 'system'
          ? data.themeMode
          : undefined,
      adaptiveDark: typeof data.adaptiveDark === 'boolean' ? data.adaptiveDark : undefined,
      defaultViewMode:
        data.defaultViewMode === 'feed' || data.defaultViewMode === 'canvas'
          ? data.defaultViewMode
          : undefined,
      favoriteIds: Array.isArray(data.favorites) ? data.favorites.filter((x): x is string => typeof x === 'string') : [],
      completedIds: Array.isArray(data.completed) ? data.completed.filter((x): x is string => typeof x === 'string') : [],
      inorganicFavoriteIds: Array.isArray(data.inorganicFavorites) ? data.inorganicFavorites.filter((x): x is string => typeof x === 'string') : [],
      inorganicCompletedIds: Array.isArray(data.inorganicCompleted) ? data.inorganicCompleted.filter((x): x is string => typeof x === 'string') : [],
      historyPaths: Array.isArray(data.history)
        ? data.history
            .map((h) => (h && typeof h === 'object' && typeof (h as { path?: unknown }).path === 'string' ? (h as { path: string }).path : ''))
            .filter(Boolean)
        : [],
    };
  });
  rows.sort((a, b) => b.lastSeenAtMs - a.lastSeenAtMs);
  return rows;
}
