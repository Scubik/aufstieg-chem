import { StatusBadge } from './Membership';
import { SupportScreen } from './screens/SupportScreen';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  AtSign,
  BarChart3,
  BookOpen,
  Bookmark,
  Compass,
  FlaskConical,
  Heart,
  LogIn,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  SunMoon,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppSection,
  AppThemeMode,
  CatalogFilter,
  CatalogItem,
  GalaxyId,
  HistoryEntry,
  InorganicChainDetail,
  InorganicChainMeta,
  SequenceModel,
  SortOption,
  ViewMode,
} from './types/models';
import { repository } from './data/cbydRepository';
import { inorganicRepository } from './data/inorganicRepository';
import { RandomPrefetchQueue } from './data/randomPrefetch';
import {
  loadAdaptiveDark,
  loadCompleted,
  loadDefaultViewMode,
  loadFavorites,
  loadHistory,
  loadInorganicCompleted,
  loadInorganicFavorites,
  loadLastInorganicId,
  loadThemeMode,
  saveAdaptiveDark,
  saveCompleted,
  saveDefaultViewMode,
  saveFavorites,
  saveHistory,
  saveInorganicCompleted,
  saveInorganicFavorites,
  saveLastInorganicId,
  saveThemeMode,
} from './data/userPreferences';
import { exportSynthesisPdf } from './pdf/pdfExporter';
import { AufstiegChairLogo } from './components/AufstiegLogo';
import { OverviewScreen } from './screens/OverviewScreen';
import { CatalogScreen } from './screens/CatalogScreen';
import { InorganicCatalogScreen } from './screens/InorganicCatalogScreen';
import { InorganicChainScreen } from './screens/InorganicChainScreen';
import { FavoritesHistoryScreen } from './screens/FavoritesHistoryScreen';
import { ContactsScreen } from './screens/ContactsScreen';
import { ResourcesScreen } from './screens/ResourcesScreen';
import { VsoshStatsScreen } from './screens/VsoshStatsScreen';
import { AdminStatsScreen } from './screens/AdminStatsScreen';
import { SynthesisScreen } from './screens/SynthesisScreen';
import { getTgWebApp, initTelegramApp, syncTelegramChrome } from './utils/telegram';
import { isAdminUser, isFirebaseConfigured } from './firebase';
import {
  incrementUserStat,
  pushUserSyncData,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuth,
  subscribeUserSync,
  type SyncStatus,
  type UserSyncData,
} from './data/cloudSync';

interface ClassicAppProps {
  onSwitchToModern?: () => void;
}

export const ClassicApp: React.FC<ClassicAppProps> = ({ onSwitchToModern }) => {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [allItems, setAllItems] = useState<CatalogItem[]>([]);
  const [inorganicItems, setInorganicItems] = useState<InorganicChainMeta[]>([]);

  const [section, setSection] = useState<AppSection>('overview');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [sort, setSort] = useState<SortOption>('name_asc');

  const [inorganicQuery, setInorganicQuery] = useState('');
  const [inorganicGalaxy, setInorganicGalaxy] = useState<GalaxyId | 'all'>('all');

  const [themeMode, setThemeMode] = useState<AppThemeMode>(loadThemeMode);
  const [adaptiveDark, setAdaptiveDark] = useState<boolean>(loadAdaptiveDark);
  const [defaultViewMode, setDefaultViewMode] = useState<ViewMode>(loadDefaultViewMode);

  const [favoritesList, setFavoritesList] = useState<string[]>(loadFavorites);
  const [completedList, setCompletedList] = useState<string[]>(loadCompleted);
  const [inorgFavList, setInorgFavList] = useState<string[]>(loadInorganicFavorites);
  const [inorgCompList, setInorgCompList] = useState<string[]>(loadInorganicCompleted);
  const [lastInorganicId, setLastInorganicId] = useState<string | null>(loadLastInorganicId);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);

  const [systemDark, setSystemDark] = useState<boolean>(() => {
    const tg = getTgWebApp();
    if (tg?.colorScheme) return tg.colorScheme === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });

  const [selectedRandomPath, setSelectedRandomPath] = useState<string | null>(null);
  const [randomScrollReq, setRandomScrollReq] = useState(0);
  const [selectedRandomInorganicId, setSelectedRandomInorganicId] = useState<string | null>(null);
  const [randomInorganicScrollReq, setRandomInorganicScrollReq] = useState(0);

  const [activeItem, setActiveItem] = useState<CatalogItem | null>(null);
  const [seqStack, setSeqStack] = useState<SequenceModel[]>([]);
  const [seqLoading, setSeqLoading] = useState(false);
  const [seqError, setSeqError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const [activeChainId, setActiveChainId] = useState<string | null>(null);
  const [activeChain, setActiveChain] = useState<InorganicChainDetail | null>(null);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);

  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'idle' : 'offline',
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const isAdmin = isAdminUser(authUser);

  const latestSyncDataRef = useRef<UserSyncData>({
    favorites: favoritesList,
    completed: completedList,
    inorganicFavorites: inorgFavList,
    inorganicCompleted: inorgCompList,
    history,
    themeMode,
    adaptiveDark,
    defaultViewMode,
  });
  latestSyncDataRef.current = {
    favorites: favoritesList,
    completed: completedList,
    inorganicFavorites: inorgFavList,
    inorganicCompleted: inorgCompList,
    history,
    themeMode,
    adaptiveDark,
    defaultViewMode,
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Firebase Auth & Firestore real-time sync
  useEffect(() => {
    return subscribeAuth((user) => {
      setAuthUser(user);
      if (!user) {
        setSyncStatus(isFirebaseConfigured ? 'idle' : 'offline');
        setSyncError(null);
      }
    });
  }, []);

  useEffect(() => {
    if (section === 'admin' && !isAdmin) {
      setSection('overview');
    }
  }, [section, isAdmin]);

  useEffect(() => {
    if (!authUser) return;
    return subscribeUserSync(
      authUser,
      () => latestSyncDataRef.current,
      (merged) => {
        setFavoritesList(merged.favorites);
        saveFavorites(merged.favorites);
        setCompletedList(merged.completed);
        saveCompleted(merged.completed);
        setInorgFavList(merged.inorganicFavorites);
        saveInorganicFavorites(merged.inorganicFavorites);
        setInorgCompList(merged.inorganicCompleted);
        saveInorganicCompleted(merged.inorganicCompleted);
        setHistory(merged.history);
        saveHistory(merged.history);
        setThemeMode(merged.themeMode);
        saveThemeMode(merged.themeMode);
        setAdaptiveDark(merged.adaptiveDark);
        saveAdaptiveDark(merged.adaptiveDark);
        setDefaultViewMode(merged.defaultViewMode);
        saveDefaultViewMode(merged.defaultViewMode);
      },
      (st, errMsg) => {
        setSyncStatus(st);
        setSyncError(errMsg ?? null);
      },
    );
  }, [authUser]);

  const syncPatchToCloud = useCallback(
    (patch: Partial<UserSyncData>) => {
      if (!authUser) return;
      const payload: UserSyncData = {
        ...latestSyncDataRef.current,
        ...patch,
      };
      latestSyncDataRef.current = payload;
      setSyncStatus('syncing');
      pushUserSyncData(authUser.uid, payload)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((e) => {
          setSyncStatus('error');
          setSyncError(e instanceof Error ? e.message : 'Ошибка синхронизации');
        });
    },
    [authUser],
  );

  const handleSignInGoogle = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signInWithGoogleAccount();
      showToast('Вход выполнен');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Не удалось войти через Google');
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, showToast]);

  const handleSignOut = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signOutAccount();
      showToast('Вы вышли из аккаунта');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Не удалось выйти');
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, showToast]);

  // Keyboard shortcut Ctrl+K / Cmd+K for global quick search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setQuickSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Telegram & system theme listeners
  useEffect(() => {
    initTelegramApp();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMqChange = () => {
      const tg = getTgWebApp();
      if (tg?.colorScheme) setSystemDark(tg.colorScheme === 'dark');
      else if (mq) setSystemDark(mq.matches);
    };
    mq?.addEventListener?.('change', onMqChange);
    const tg = getTgWebApp();
    tg?.onEvent?.('themeChanged', onMqChange);
    return () => {
      mq?.removeEventListener?.('change', onMqChange);
      tg?.offEvent?.('themeChanged', onMqChange);
    };
  }, []);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    syncTelegramChrome(isDark);
  }, [isDark]);

  const initData = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);
    try {
      const [organic, inorganic] = await Promise.all([
        repository.loadCatalog(),
        inorganicRepository.loadIndex(),
      ]);
      setAllItems(organic);
      setInorganicItems(inorganic);
      setStatus('ready');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    initData();
  }, [initData]);

  const favorites = useMemo(() => new Set(favoritesList), [favoritesList]);
  const completed = useMemo(() => new Set(completedList), [completedList]);
  const inorganicFavorites = useMemo(() => new Set(inorgFavList), [inorgFavList]);
  const inorganicCompleted = useMemo(() => new Set(inorgCompList), [inorgCompList]);

  const organicRandomQueueRef = useRef<RandomPrefetchQueue<CatalogItem> | null>(null);
  if (!organicRandomQueueRef.current) {
    organicRandomQueueRef.current = new RandomPrefetchQueue<CatalogItem>({
      bufferSize: 6,
      concurrency: 2,
      getId: (item) => item.path,
      isCached: (item) => Boolean(repository.getCachedSequence(item.path)),
      prefetch: (item) => repository.prefetchSequence(item.path),
    });
  }

  const inorganicRandomQueueRef = useRef<RandomPrefetchQueue<InorganicChainMeta> | null>(null);
  if (!inorganicRandomQueueRef.current) {
    inorganicRandomQueueRef.current = new RandomPrefetchQueue<InorganicChainMeta>({
      bufferSize: 4,
      concurrency: 2,
      getId: (item) => item.id,
      isCached: (item) => Boolean(inorganicRepository.getCachedChain(item.id)),
      prefetch: (item) => inorganicRepository.prefetchChain(item.id),
    });
  }

  useEffect(() => {
    if (status !== 'ready' || allItems.length === 0) return;
    const timer = window.setTimeout(() => {
      organicRandomQueueRef.current?.configure(allItems, completed);
      inorganicRandomQueueRef.current?.configure(inorganicItems, inorganicCompleted);
    }, 600);
    return () => {
      window.clearTimeout(timer);
    };
  }, [status, allItems, inorganicItems, completed, inorganicCompleted]);

  useEffect(() => {
    const orgQ = organicRandomQueueRef.current;
    const inorgQ = inorganicRandomQueueRef.current;
    return () => {
      orgQ?.dispose();
      inorgQ?.dispose();
    };
  }, []);

  const itemsByPath = useMemo(() => {
    const m = new Map<string, CatalogItem>();
    for (const item of allItems) m.set(item.path, item);
    return m;
  }, [allItems]);

  const inorganicById = useMemo(() => {
    const m = new Map<string, InorganicChainMeta>();
    for (const item of inorganicItems) m.set(item.id, item);
    return m;
  }, [inorganicItems]);

  const drugCount = useMemo(() => allItems.filter((i) => i.isDrug).length, [allItems]);
  const naturalCount = allItems.length - drugCount;

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allItems.filter((item) => {
      if (filter === 'drugs' && !item.isDrug) return false;
      if (filter === 'natural' && item.isDrug) return false;
      if (q && !item.searchBlob.includes(q)) return false;
      return true;
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'name_asc':
          return a.displayTitle.localeCompare(b.displayTitle, 'ru');
        case 'year_desc':
          return b.yearInt - a.yearInt || a.displayTitle.localeCompare(b.displayTitle, 'ru');
        case 'year_asc':
          return a.yearInt - b.yearInt || a.displayTitle.localeCompare(b.displayTitle, 'ru');
        case 'author_asc':
          return (
            a.author.localeCompare(b.author, 'ru') ||
            a.displayTitle.localeCompare(b.displayTitle, 'ru')
          );
      }
    });

    return list;
  }, [allItems, query, filter, sort]);

  const lastOrganicHistory = history.length > 0 ? history[0] : null;
  const lastOrganicItem = useMemo(
    () => (lastOrganicHistory ? itemsByPath.get(lastOrganicHistory.path) ?? null : null),
    [lastOrganicHistory, itemsByPath],
  );
  const lastInorganicItem = useMemo(
    () => (lastInorganicId ? inorganicById.get(lastInorganicId) ?? null : null),
    [lastInorganicId, inorganicById],
  );

  const quickSearchResults = useMemo(() => {
    const q = quickSearchQuery.trim().toLowerCase();
    if (!q) {
      return {
        inorganic: inorganicItems.slice(0, 6),
        organic: allItems.slice(0, 6),
      };
    }
    const inorg = inorganicItems
      .filter(
        (c) =>
          c.element.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.groupTitle.toLowerCase().includes(q),
      )
      .slice(0, 8);
    const org = allItems.filter((it) => it.searchBlob.includes(q)).slice(0, 12);
    return { inorganic: inorg, organic: org };
  }, [quickSearchQuery, inorganicItems, allItems]);

  const toggleFavorite = useCallback(
    (path: string) => {
      setFavoritesList((prev) => {
        const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
        saveFavorites(next);
        syncPatchToCloud({ favorites: next });
        return next;
      });
    },
    [syncPatchToCloud],
  );

  const toggleCompleted = useCallback(
    (path: string) => {
      setCompletedList((prev) => {
        const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
        saveCompleted(next);
        syncPatchToCloud({ completed: next });
        return next;
      });
    },
    [syncPatchToCloud],
  );

  const toggleInorganicFavorite = useCallback(
    (id: string) => {
      setInorgFavList((prev) => {
        const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
        saveInorganicFavorites(next);
        syncPatchToCloud({ inorganicFavorites: next });
        return next;
      });
    },
    [syncPatchToCloud],
  );

  const toggleInorganicCompleted = useCallback(
    (id: string) => {
      setInorgCompList((prev) => {
        const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
        saveInorganicCompleted(next);
        syncPatchToCloud({ inorganicCompleted: next });
        return next;
      });
    },
    [syncPatchToCloud],
  );

  const recordHistory = useCallback(
    (path: string, lastStep: number, totalSteps: number) => {
      setHistory((prev) => {
        const filtered = prev.filter((e) => e.path !== path);
        const next: HistoryEntry[] = [
          { path, lastStep, totalSteps, timestamp: Date.now() },
          ...filtered,
        ].slice(0, 60);
        saveHistory(next);
        syncPatchToCloud({ history: next });
        return next;
      });
    },
    [syncPatchToCloud],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
    syncPatchToCloud({ history: [] });
    showToast('История просмотров очищена');
  }, [showToast, syncPatchToCloud]);

  const handleThemeChange = (mode: AppThemeMode) => {
    setThemeMode(mode);
    saveThemeMode(mode);
    syncPatchToCloud({ themeMode: mode });
  };

  const handleAdaptiveDarkChange = (v: boolean) => {
    setAdaptiveDark(v);
    saveAdaptiveDark(v);
    syncPatchToCloud({ adaptiveDark: v });
  };

  const handleDefaultViewChange = (v: ViewMode) => {
    setDefaultViewMode(v);
    saveDefaultViewMode(v);
    syncPatchToCloud({ defaultViewMode: v });
  };

  const openSynthesis = useCallback(
    async (item: CatalogItem) => {
      setActiveChainId(null);
      setActiveChain(null);
      setActiveItem(item);
      setSeqError(null);

      const cached = repository.getCachedSequence(item.path);
      if (cached) {
        setSeqStack([cached]);
        setSeqLoading(false);
        recordHistory(item.path, 0, cached.steps.length);
        if (authUser) {
          incrementUserStat(authUser.uid, 'organicOpenedCount');
        }
        return;
      }

      setSeqStack([]);
      setSeqLoading(true);
      try {
        const seq = await repository.loadSequence(item.path);
        if (!seq) {
          setSeqError('Схема синтеза не найдена в данных.');
        } else {
          setSeqStack([seq]);
          recordHistory(item.path, 0, seq.steps.length);
          if (authUser) {
            incrementUserStat(authUser.uid, 'organicOpenedCount');
          }
        }
      } catch (err) {
        setSeqError(err instanceof Error ? err.message : String(err));
      } finally {
        setSeqLoading(false);
      }
    },
    [recordHistory, authUser],
  );

  const openInorganicChain = useCallback(
    async (chainId: string) => {
      setActiveItem(null);
      setSeqStack([]);
      setActiveChainId(chainId);
      setChainError(null);

      const cached = inorganicRepository.getCachedChain(chainId);
      if (cached) {
        setActiveChain(cached);
        setChainLoading(false);
        setLastInorganicId(chainId);
        saveLastInorganicId(chainId);
        if (authUser) {
          incrementUserStat(authUser.uid, 'inorganicOpenedCount');
        }
        return;
      }

      setActiveChain(null);
      setChainLoading(true);
      try {
        const detail = await inorganicRepository.loadChain(chainId);
        setActiveChain(detail);
        setLastInorganicId(chainId);
        saveLastInorganicId(chainId);
        if (authUser) {
          incrementUserStat(authUser.uid, 'inorganicOpenedCount');
        }
      } catch (err) {
        setChainError(err instanceof Error ? err.message : String(err));
      } finally {
        setChainLoading(false);
      }
    },
    [authUser],
  );

  const handleBackFromSynthesis = useCallback(() => {
    if (seqStack.length > 1) {
      setSeqStack((prev) => prev.slice(0, -1));
    } else {
      setActiveItem(null);
      setSeqStack([]);
      setSeqError(null);
    }
  }, [seqStack.length]);

  const handleBackFromChain = useCallback(() => {
    setActiveChainId(null);
    setActiveChain(null);
    setChainError(null);
  }, []);

  useEffect(() => {
    const bb = getTgWebApp()?.BackButton;
    if (!bb) return;
    if (activeItem) {
      bb.show();
      bb.onClick(handleBackFromSynthesis);
      return () => {
        bb.offClick(handleBackFromSynthesis);
        bb.hide();
      };
    }
    if (activeChainId) {
      bb.show();
      bb.onClick(handleBackFromChain);
      return () => {
        bb.offClick(handleBackFromChain);
        bb.hide();
      };
    }
    bb.hide();
  }, [activeItem, activeChainId, handleBackFromSynthesis, handleBackFromChain]);

  const handleSelectRandomOrganic = () => {
    const pool = filteredCatalog.length > 0 ? filteredCatalog : allItems;
    if (pool.length === 0) return;
    const pick =
      organicRandomQueueRef.current?.popNext(pool, completed) ??
      pool[Math.floor(Math.random() * pool.length)];
    if (section === 'organic') {
      setSelectedRandomPath(pick.path);
      setRandomScrollReq((n) => n + 1);
      showToast(`Выбран синтез: ${pick.displayTitle}`);
    } else {
      openSynthesis(pick);
    }
  };

  const handleSelectRandomInorganic = () => {
    const q = inorganicQuery.trim().toLowerCase();
    const filteredPool = inorganicItems.filter((item) => {
      if (inorganicGalaxy !== 'all' && item.galaxyId !== inorganicGalaxy) return false;
      if (!q) return true;
      return (
        item.element.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.groupTitle.toLowerCase().includes(q)
      );
    });
    const pool = filteredPool.length > 0 ? filteredPool : inorganicItems;
    if (pool.length === 0) return;
    const pick =
      inorganicRandomQueueRef.current?.popNext(pool, inorganicCompleted) ??
      pool[Math.floor(Math.random() * pool.length)];
    if (section === 'inorganic') {
      setSelectedRandomInorganicId(pick.id);
      setRandomInorganicScrollReq((n) => n + 1);
      showToast(`Выбран элемент: ${pick.title}`);
    } else {
      openInorganicChain(pick.id);
    }
  };

  const handleExportPdf = async (revealed: Set<number>) => {
    const seq = seqStack[seqStack.length - 1];
    if (!seq || !activeItem) return;
    setIsExportingPdf(true);
    try {
      await exportSynthesisPdf(activeItem, seq, revealed);
      if (authUser) {
        incrementUserStat(authUser.uid, 'pdfExportsCount');
      }
      showToast(`PDF сохранён: ${activeItem.displayTitle}`);
    } catch (err) {
      showToast(`Ошибка PDF: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="app-shell">
        <div className="center-screen">
          <div className="spinner" />
          <div style={{ fontSize: 15, color: 'var(--on-surface-variant)' }}>
            Загрузка каталога синтезов и элементов…
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="app-shell">
        <div className="center-screen">
          <div style={{ fontSize: 19, fontWeight: 600 }}>Не удалось загрузить данные</div>
          <div style={{ fontSize: 13.5, color: 'var(--error)' }}>{loadError}</div>
          <button type="button" className="btn-primary" style={{ maxWidth: 200 }} onClick={initData}>
            Повторить
          </button>
        </div>
      </div>
    );
  }

  if (activeItem) {
    const activeSeq = seqStack[seqStack.length - 1] ?? null;
    return (
      <>
        <SynthesisScreen
          item={activeItem}
          activeSeq={activeSeq}
          isInSubsequence={seqStack.length > 1}
          isLoading={seqLoading}
          error={seqError}
          isExportingPdf={isExportingPdf}
          defaultViewMode={defaultViewMode}
          isFavorite={favorites.has(activeItem.path)}
          isCompleted={completed.has(activeItem.path)}
          isDark={isDark}
          adaptiveDark={adaptiveDark}
          onBack={handleBackFromSynthesis}
          onToggleFavorite={() => toggleFavorite(activeItem.path)}
          onToggleCompleted={() => toggleCompleted(activeItem.path)}
          onExportPdf={handleExportPdf}
          onPushSubsequence={(sub) => setSeqStack((prev) => [...prev, sub])}
          onStepChanged={(stepIdx) => {
            const root = seqStack[0];
            if (seqStack.length === 1 && root) {
              recordHistory(activeItem.path, stepIdx, root.steps.length);
            }
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (activeChainId) {
    return (
      <>
        <InorganicChainScreen
          chain={activeChain}
          isLoading={chainLoading}
          error={chainError}
          isFavorite={inorganicFavorites.has(activeChainId)}
          isCompleted={inorganicCompleted.has(activeChainId)}
          onBack={handleBackFromChain}
          onToggleFavorite={() => toggleInorganicFavorite(activeChainId)}
          onToggleCompleted={() => toggleInorganicCompleted(activeChainId)}
          onRevealCompound={() => {
            if (authUser) {
              incrementUserStat(authUser.uid, 'inorganicRevealsCount');
            }
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  const navItems: Array<{ id: AppSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Обзор', icon: <Compass size={16} /> },
    { id: 'organic', label: 'Органика', icon: <FlaskConical size={16} /> },
    { id: 'inorganic', label: 'Неорганика', icon: <Atom size={16} /> },
    { id: 'stats', label: 'Статистика', icon: <BarChart3 size={16} /> },
    { id: 'resources', label: 'Ресурсы', icon: <BookOpen size={16} /> },
    { id: 'collection', label: 'Коллекция', icon: <Bookmark size={16} /> },
    { id: 'contacts', label: 'Контакты', icon: <AtSign size={16} /> },
    ...(isAdmin
      ? [{ id: 'admin' as AppSection, label: 'Админ', icon: <ShieldCheck size={16} /> }]
      : []),
    { id: 'support', label: 'Поддержать проект', icon: <Heart size={16} /> },
  ];

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => setSection('overview')}
          >
            <span className="brand-mark">
              <AufstiegChairLogo strokeColor="#FFFFFF" flagColor="#BAE6FD" />
            </span>
            <span className="brand-text-col">
              <span className="brand-title">Aufstieg | Химия</span>
              <span className="brand-sub">Органика · Неорганика</span>
            </span>
          </button>

          <nav className="site-nav" aria-label="Основная навигация">
            {navItems.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`site-nav-btn ${section === n.id ? 'active' : ''}`}
                onClick={() => setSection(n.id)}
              >
                {n.icon}
                <span>{n.label}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            {onSwitchToModern && (
              <button
                type="button"
                className="global-search-trigger"
                onClick={onSwitchToModern}
                title="Переключить на обновлённый дизайн v2"
                style={{
                  borderColor: 'color-mix(in srgb, var(--primary) 45%, transparent)',
                  color: 'var(--primary)',
                  fontWeight: 600,
                }}
              >
                <Sparkles size={15} />
                <span>Новый дизайн</span>
              </button>
            )}

            <button
              type="button"
              className="global-search-trigger"
              onClick={() => setQuickSearchOpen(true)}
              aria-label="Быстрый поиск"
            >
              <Search size={15} />
              <span>Поиск…</span>
              <span className="kbd-hint">Ctrl+K</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                const next: AppThemeMode =
                  themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'system' : 'dark';
                handleThemeChange(next);
              }}
              aria-label="Сменить тему"
              title="Сменить тему"
            >
              {themeMode === 'system' ? (
                <SunMoon size={18} />
              ) : themeMode === 'light' ? (
                <Sun size={18} />
              ) : (
                <Moon size={18} />
              )}
            </button>

            <StatusBadge />
            {isFirebaseConfigured &&
              (authUser ? (
                <button
                  type="button"
                  className="header-user-pill"
                  onClick={() => setSection(isAdmin ? 'admin' : 'contacts')}
                  title={authUser.email || 'Аккаунт'}
                >
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt=""
                      className="header-user-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="header-user-avatar header-user-avatar-fallback">
                      {(authUser.displayName || authUser.email || '?').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  {isAdmin && <span className="header-admin-dot" title="Администратор" />}
                </button>
              ) : (
                <button
                  type="button"
                  className="header-auth-btn"
                  onClick={handleSignInGoogle}
                  disabled={authBusy}
                  title="Войти через Google"
                >
                  <LogIn size={15} />
                  <span>Войти</span>
                </button>
              ))}
          </div>
        </div>
      </header>

      <div className="main-content">
        {section === 'overview' && (
          <OverviewScreen
            lastOrganicItem={lastOrganicItem}
            lastOrganicHistory={lastOrganicHistory}
            lastInorganicItem={lastInorganicItem}
            isDark={isDark}
            adaptiveDark={adaptiveDark}
            onSelectGalaxy={(galaxyId) => {
              setInorganicGalaxy(galaxyId);
              setSection('inorganic');
            }}
            onOpenInorganicChain={openInorganicChain}
            onGoOrganic={() => setSection('organic')}
            onGoInorganic={() => setSection('inorganic')}
            onRandomOrganic={handleSelectRandomOrganic}
            onRandomInorganic={handleSelectRandomInorganic}
            onOpenOrganicItem={openSynthesis}
          />
        )}

        {section === 'organic' && (
          <CatalogScreen
            items={filteredCatalog}
            totalCount={allItems.length}
            drugCount={drugCount}
            naturalCount={naturalCount}
            query={query}
            filter={filter}
            sort={sort}
            favorites={favorites}
            completed={completed}
            isDark={isDark}
            adaptiveDark={adaptiveDark}
            selectedRandomPath={selectedRandomPath}
            randomScrollRequest={randomScrollReq}
            onQueryChange={setQuery}
            onFilterChange={setFilter}
            onSortChange={setSort}
            onToggleFavorite={toggleFavorite}
            onToggleCompleted={toggleCompleted}
            onOpenItem={openSynthesis}
            onSelectRandom={handleSelectRandomOrganic}
          />
        )}

        {section === 'inorganic' && (
          <InorganicCatalogScreen
            items={inorganicItems}
            query={inorganicQuery}
            activeGalaxy={inorganicGalaxy}
            favorites={inorganicFavorites}
            completed={inorganicCompleted}
            isDark={isDark}
            selectedRandomId={selectedRandomInorganicId}
            randomScrollRequest={randomInorganicScrollReq}
            onQueryChange={setInorganicQuery}
            onGalaxyChange={setInorganicGalaxy}
            onToggleFavorite={toggleInorganicFavorite}
            onToggleCompleted={toggleInorganicCompleted}
            onOpenChain={openInorganicChain}
            onSelectRandom={handleSelectRandomInorganic}
          />
        )}

        {section === 'stats' && <VsoshStatsScreen />}

        {section === 'resources' && (
          <ResourcesScreen
            isAdmin={isAdmin}
            isFirebaseConfigured={isFirebaseConfigured}
            onShowMessage={showToast}
          />
        )}

        {section === 'collection' && (
          <FavoritesHistoryScreen
            itemsByPath={itemsByPath}
            inorganicById={inorganicById}
            favorites={favorites}
            completed={completed}
            inorganicFavorites={inorganicFavorites}
            inorganicCompleted={inorganicCompleted}
            history={history}
            isDark={isDark}
            adaptiveDark={adaptiveDark}
            onToggleFavorite={toggleFavorite}
            onToggleCompleted={toggleCompleted}
            onToggleInorganicFavorite={toggleInorganicFavorite}
            onToggleInorganicCompleted={toggleInorganicCompleted}
            onClearHistory={clearHistory}
            onOpenItem={openSynthesis}
            onOpenInorganicChain={openInorganicChain}
          />
        )}

        {section === 'contacts' && (
          <ContactsScreen
            themeMode={themeMode}
            adaptiveDark={adaptiveDark}
            defaultViewMode={defaultViewMode}
            authUser={authUser}
            authBusy={authBusy}
            isAdmin={isAdmin}
            syncStatus={syncStatus}
            syncError={syncError}
            isFirebaseConfigured={isFirebaseConfigured}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onThemeModeChange={handleThemeChange}
            onAdaptiveDarkChange={handleAdaptiveDarkChange}
            onDefaultViewModeChange={handleDefaultViewChange}
            onShowMessage={showToast}
          />
        )}

        {section === 'support' && <SupportScreen user={authUser} signIn={handleSignInGoogle} busy={authBusy} />}
        {section === 'admin' && isAdmin && <AdminStatsScreen onShowMessage={showToast} />}
      </div>

      <nav className="mobile-bottom-nav" aria-label="Мобильная навигация">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`mobile-nav-item ${section === n.id ? 'active' : ''}`}
            onClick={() => setSection(n.id)}
          >
            {n.icon}
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      {quickSearchOpen && (
        <div
          className="quick-search-backdrop"
          onClick={() => setQuickSearchOpen(false)}
        >
          <div
            className="quick-search-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="quick-search-head">
              <Search size={18} color="var(--primary)" />
              <input
                autoFocus
                type="text"
                value={quickSearchQuery}
                onChange={(e) => setQuickSearchQuery(e.target.value)}
                placeholder="Быстрый поиск по синтезам и химическим элементам…"
              />
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setQuickSearchOpen(false)}
                aria-label="Закрыть поиск"
              >
                <X size={16} />
              </button>
            </div>

            <div className="quick-search-results">
              {quickSearchResults.inorganic.length > 0 && (
                <>
                  <div className="section-title" style={{ padding: '6px 8px 2px' }}>
                    Неорганика
                  </div>
                  {quickSearchResults.inorganic.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      className="quick-search-item"
                      onClick={() => {
                        setQuickSearchOpen(false);
                        openInorganicChain(ch.id);
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="stage-pill mono">{ch.element}</span>
                        <span style={{ fontWeight: 600 }}>{ch.title}</span>
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                        {ch.xCount} X
                      </span>
                    </button>
                  ))}
                </>
              )}

              {quickSearchResults.organic.length > 0 && (
                <>
                  <div className="section-title" style={{ padding: '10px 8px 2px' }}>
                    Органические синтезы
                  </div>
                  {quickSearchResults.organic.map((it) => (
                    <button
                      key={it.path}
                      type="button"
                      className="quick-search-item"
                      onClick={() => {
                        setQuickSearchOpen(false);
                        openSynthesis(it);
                      }}
                    >
                      <span style={{ fontWeight: 600, textAlign: 'left' }}>{it.displayTitle}</span>
                      <span style={{ fontSize: 12, color: 'var(--on-surface-variant)', flexShrink: 0 }}>
                        {[it.author, it.year].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                  ))}
                </>
              )}

              {quickSearchResults.inorganic.length === 0 &&
                quickSearchResults.organic.length === 0 && (
                  <div style={{ padding: 24, textAlign: 'center', color: 'var(--on-surface-variant)' }}>
                    Ничего не найдено
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
