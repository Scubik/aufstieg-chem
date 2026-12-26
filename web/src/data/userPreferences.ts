import type { AppThemeMode, HistoryEntry, OrganicRenderMode, ViewMode } from '../types/models';

const KEYS = {
  theme: 'aufstieg_theme_mode',
  adaptiveDark: 'aufstieg_adaptive_dark',
  viewMode: 'aufstieg_default_view',
  organicRenderMode: 'aufstieg_organic_render_mode',
  favorites: 'aufstieg_favorites',
  completed: 'aufstieg_completed',
  inorganicFavorites: 'aufstieg_inorganic_favorites',
  inorganicCompleted: 'aufstieg_inorganic_completed',
  inorganicRevealed: 'aufstieg_inorganic_revealed',
  lastInorganicId: 'aufstieg_last_inorganic_id',
  inorganicHistory: 'aufstieg_inorganic_history',
  history: 'aufstieg_history',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function readString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore quota / restricted WebView errors
  }
}

export function loadThemeMode(): AppThemeMode {
  const val = readString(KEYS.theme);
  if (val === 'light' || val === 'dark' || val === 'system') return val;
  return 'dark';
}

export function saveThemeMode(mode: AppThemeMode): void {
  writeString(KEYS.theme, mode);
}

export function loadAdaptiveDark(): boolean {
  const val = readString(KEYS.adaptiveDark);
  return val === null ? true : val === 'true';
}

export function saveAdaptiveDark(enabled: boolean): void {
  writeString(KEYS.adaptiveDark, String(enabled));
}

export function loadDefaultViewMode(): ViewMode {
  const val = readString(KEYS.viewMode);
  return val === 'feed' ? 'feed' : 'canvas';
}

export function saveDefaultViewMode(mode: ViewMode): void {
  writeString(KEYS.viewMode, mode);
}

export function loadOrganicRenderMode(): OrganicRenderMode {
  return readString(KEYS.organicRenderMode) === 'svg' ? 'svg' : 'png';
}

export function saveOrganicRenderMode(mode: OrganicRenderMode): void {
  writeString(KEYS.organicRenderMode, mode);
}

export function loadFavorites(): string[] {
  return readJson<string[]>(KEYS.favorites, []);
}

export function saveFavorites(list: string[]): void {
  writeJson(KEYS.favorites, list);
}

export function loadCompleted(): string[] {
  return readJson<string[]>(KEYS.completed, []);
}

export function saveCompleted(list: string[]): void {
  writeJson(KEYS.completed, list);
}

export function loadHistory(): HistoryEntry[] {
  return readJson<HistoryEntry[]>(KEYS.history, []);
}

export function saveHistory(list: HistoryEntry[]): void {
  writeJson(KEYS.history, list.slice(0, 60));
}

export function loadInorganicFavorites(): string[] {
  return readJson<string[]>(KEYS.inorganicFavorites, []);
}

export function saveInorganicFavorites(list: string[]): void {
  writeJson(KEYS.inorganicFavorites, list);
}

export function loadInorganicCompleted(): string[] {
  return readJson<string[]>(KEYS.inorganicCompleted, []);
}

export function saveInorganicCompleted(list: string[]): void {
  writeJson(KEYS.inorganicCompleted, list);
}

export function loadInorganicRevealed(): string[] {
  return readJson<string[]>(KEYS.inorganicRevealed, []);
}

export function saveInorganicRevealed(list: string[]): void {
  writeJson(KEYS.inorganicRevealed, list.slice(0, 5000));
}

export function loadLastInorganicId(): string | null {
  try {
    const val = localStorage.getItem(KEYS.lastInorganicId);
    return val ? val : null;
  } catch {
    return null;
  }
}

export function saveLastInorganicId(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEYS.lastInorganicId, id);
    else localStorage.removeItem(KEYS.lastInorganicId);
  } catch {
    // ignore
  }
}

export function loadInorganicHistory(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.inorganicHistory);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seen = new Set<string>();
        const out: string[] = [];
        for (const item of parsed) {
          if (typeof item === 'string' && item && !seen.has(item)) {
            seen.add(item);
            out.push(item);
            if (out.length >= 20) break;
          }
        }
        return out;
      }
    }
  } catch {
    // ignore parse / storage errors
  }
  const legacyLast = loadLastInorganicId();
  return legacyLast ? [legacyLast] : [];
}

export function saveInorganicHistory(ids: string[]): void {
  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const id of ids) {
    if (typeof id === 'string' && id && !seen.has(id)) {
      seen.add(id);
      deduped.push(id);
      if (deduped.length >= 20) break;
    }
  }
  writeJson(KEYS.inorganicHistory, deduped);
}
