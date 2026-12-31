import {useStreak,StreakBadge} from './screens/Streak';
import { Ranking } from './screens/Ranking';
import { Achievements } from './screens/Achievements';
import { ArchiveProgress } from './screens/archiveProgress';
import { achievements, chainCounts } from './screens/study';
import { track, syncChainTotals } from '../data/traffic';
import { useTraffic } from '../screens/Traffic';
import { HeaderMembership, useMembership } from '../Membership';
import { OlympiadCalendar } from './screens/OlympiadCalendar';
import { OlympiadArchive } from './screens/OlympiadArchive';
import { Developments } from './screens/Developments';
import { SupportScreen } from '../screens/SupportScreen';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  Atom,
  BarChart3,
  Archive,
  CalendarDays,
  TestTubes,
  Trophy,
  ListOrdered,
  BookOpen,
  Bookmark,
  Compass,
  Dices,
  FlaskConical,
  Grid3X3,
  Heart,
  Telescope,
  LogIn,
  Maximize2,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  CircleUserRound,
  ShieldCheck,
  SlidersHorizontal,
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
  OrganicRenderMode,
  SequenceModel,
  SortOption,
  ViewMode,
} from '../types/models';
import { repository } from '../data/cbydRepository';
import { inorganicRepository } from '../data/inorganicRepository';
import { RandomPrefetchQueue } from '../data/randomPrefetch';
import {
  loadAdaptiveDark,
  loadCompleted,
  loadDefaultViewMode,
  loadFavorites,
  loadHistory,
  loadInorganicCompleted,
  loadInorganicFavorites,
  loadInorganicHistory,
  loadInorganicRevealed,
  loadOrganicRenderMode,
  loadThemeMode,
  saveAdaptiveDark,
  saveCompleted,
  saveDefaultViewMode,
  saveFavorites,
  saveHistory,
  saveInorganicCompleted,
  saveInorganicFavorites,
  saveInorganicHistory,
  saveInorganicRevealed,
  saveLastInorganicId,
  saveOrganicRenderMode,
  saveThemeMode,
} from '../data/userPreferences';
import { exportSynthesisPdf } from '../pdf/pdfExporter';
import { searchReactionIds } from '../data/namedReactions';
import { AufstiegChairLogo } from '../components/AufstiegLogo';
import { OverviewScreenV2 } from './screens/OverviewScreenV2';
import { CatalogScreenV2, type CatalogRange, type OrganicStudyFilter } from './screens/CatalogScreenV2';
import { InorganicCatalogScreenV2 } from './screens/InorganicCatalogScreenV2';
import { ELEMENT_GALAXIES } from '../data/galaxies';
import { FORMAT_PRESETS, SUBJECT_PRESETS } from '../data/defaultResources';
import { InorganicChainScreenV2 } from './screens/InorganicChainScreenV2';
import { SynthesisScreenV2 } from './screens/SynthesisScreenV2';
import { CollectionScreenV2 } from './screens/CollectionScreenV2';
import { VsoshStatsScreenV2 } from './screens/VsoshStatsScreenV2';
import { Test2ScreenV2 } from './screens/Test2ScreenV2';
import { SettingsContactsScreenV2 } from './screens/SettingsContactsScreenV2';
import { ResourcesScreen } from '../screens/ResourcesScreen';
import { AdminStatsScreen } from '../screens/AdminStatsScreen';
import { getTgWebApp, initTelegramApp, syncTelegramChrome } from '../utils/telegram';
import { isAdminUser, isFirebaseConfigured } from '../firebase';
import {
  incrementUserStat,
  pushUserSyncData,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuth,
  subscribeUserSync,
  type SyncStatus,
  type UserSyncData,
} from '../data/cloudSync';

const safeGetStorage = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetStorage = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore restricted WebView storage errors
  }
};

const Experiment = React.lazy(() => import('./lab/LabAccess'));
const SECTION_LABELS: Record<AppSection, string> = {
  overview: 'Главная',
  organic: 'Органический синтез',
  inorganic: 'Неорганические цепочки',
  test2: 'Тест 2',
  ptable: 'Таблица Менделеева',
  resources: 'Библиотека',
  archive: 'Архив олимпиад',
  calendar: 'Календарь олимпиад',
  lab: 'Экспериментальный тур',
  achievements: 'Достижения',
  ranking: 'Рейтинг',
  stats: 'Статистика',
  collection: 'Коллекция',
  contacts: 'Профиль',
  admin: 'Админ-панель',
  developments: 'В разработке',
  support: 'Поддержать проект',
};

export const ModernApp: React.FC = () => {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [allItems, setAllItems] = useState<CatalogItem[]>([]);
  const [inorganicItems, setInorganicItems] = useState<InorganicChainMeta[]>([]);
  const [rxnChains, setRxnChains] = useState<Record<string, { rxns: string[]; steps: Record<number, string[]> }>>({});

  useEffect(() => {
    let cancelled = false;
    fetch('./data/test2_named_reactions_index.json?v=11')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { chains?: Record<string, { rxns: string[]; steps: Record<number, string[]> }> } | null) => {
        if (!cancelled && data?.chains) setRxnChains(data.chains);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const [section, setSection] = useState<AppSection>(() => {
    if (window.location.hash === '#achievements') return 'achievements';
    if (window.location.hash === '#calendar') return 'calendar';
    if (window.location.hash === '#lab') return 'lab';
    if (window.location.hash === '#profile') return 'contacts';
    if (window.location.hash === '#library') return 'resources';
    if (window.location.hash === '#archive') return 'archive';
    if (window.location.hash === '#developments') return 'developments';
    if (window.location.hash === '#test2') return 'test2';
    return 'overview';
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    safeGetStorage('aufstieg_v2_sidebar_collapsed') === 'true',
  );
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [sort, setSort] = useState<SortOption>('name_asc');
  const [years, setYears] = useState<CatalogRange>({});
  const [stages, setStages] = useState<CatalogRange>({});
  const resetRanges = () => {
    setYears({});
    setStages({});
  };
  const [organicStudyFilter, setOrganicStudyFilter] = useState<OrganicStudyFilter>('all');

  const [inorganicQuery, setInorganicQuery] = useState('');
  const [inorganicGalaxy, setInorganicGalaxy] = useState<GalaxyId | 'all'>('all');
  const [previewZ,setPreviewZ]=useState<number>();
  const [ptableExpanded, setPtableExpanded] = useState(false);

  const [resourcesQuery, setResourcesQuery] = useState('');
  const [resourcesSubject, setResourcesSubject] = useState<string>('all');
  const [resourcesFormat, setResourcesFormat] = useState<string>('all');

  const [collectionQuery, setCollectionQuery] = useState('');
  const [statsQuery, setStatsQuery] = useState('');
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const topSearchWrapRef = useRef<HTMLDivElement | null>(null);

  const [themeMode, setThemeMode] = useState<AppThemeMode>(loadThemeMode);
  const [adaptiveDark, setAdaptiveDark] = useState<boolean>(loadAdaptiveDark);
  const [defaultViewMode, setDefaultViewMode] = useState<ViewMode>(loadDefaultViewMode);
  const [organicRenderMode, setOrganicRenderMode] = useState<OrganicRenderMode>(loadOrganicRenderMode);

  const handleOrganicRenderModeChange = useCallback((mode: OrganicRenderMode) => {
    setOrganicRenderMode(mode);
    saveOrganicRenderMode(mode);
  }, []);

  const [favoritesList, setFavoritesList] = useState<string[]>(loadFavorites);
  const [completedList, setCompletedList] = useState<string[]>(loadCompleted);
  const [inorgFavList, setInorgFavList] = useState<string[]>(loadInorganicFavorites);
  const [inorgCompList, setInorgCompList] = useState<string[]>(loadInorganicCompleted);
  const [inorgRevealedList, setInorgRevealedList] = useState<string[]>(loadInorganicRevealed);
  const [inorganicHistoryIds, setInorganicHistoryIds] = useState<string[]>(loadInorganicHistory);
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

  const [test2SelectedId, setTest2SelectedId] = useState<string | null>(null);

  const [activeChainId, setActiveChainId] = useState<string | null>(null);
  const [activeChain, setActiveChain] = useState<InorganicChainDetail | null>(null);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);

  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [cmdIndex, setCmdIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  useTraffic(authUser, authReady);
  const practice = useStreak(authUser,authReady);
  const [authBusy, setAuthBusy] = useState(false);
  const [rankSynced,setRankSynced] = useState('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'idle' : 'offline',
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const isAdmin = isAdminUser(authUser);
  const [previewStats, setPreviewStats] = useState(false);
  useEffect(() => {
    setPreviewStats(false);
  }, [section, authUser?.uid]);
  const membership = useMembership();
  const statsAvailable = isAdmin || !!(authUser && membership?.uid === authUser.uid &&
    (membership.label === 'Pro' || membership.label === 'Pro+'));

  const latestSyncDataRef = useRef<UserSyncData>({
    favorites: favoritesList,
    completed: completedList,
    inorganicFavorites: inorgFavList,
    inorganicCompleted: inorgCompList,
    inorganicRevealed: inorgRevealedList,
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
    inorganicRevealed: inorgRevealedList,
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

  useEffect(() => {
    return subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setSyncStatus(isFirebaseConfigured ? 'idle' : 'offline');
        setSyncError(null);
      }
    });
  }, []);

  useEffect(() => {
    if ((section === 'admin' || section === 'ranking') && !isAdmin) {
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
        setInorgRevealedList(merged.inorganicRevealed);
        saveInorganicRevealed(merged.inorganicRevealed);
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

  const isSearchableSection =
    section === 'organic' ||
    section === 'inorganic' ||
    section === 'ptable' ||
    section === 'resources' ||
    section === 'collection' ||
    (section === 'stats' && statsAvailable && !(isAdmin && previewStats));

  useEffect(() => {
    if (section !== 'ptable') {
      setPreviewZ(undefined);
      setPtableExpanded(false);
    }
  }, [section]);

  useEffect(() => {
    setFilterPopoverOpen(false);
  }, [section]);

  useEffect(() => {
    if (!filterPopoverOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (topSearchWrapRef.current && !topSearchWrapRef.current.contains(e.target as Node)) {
        setFilterPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [filterPopoverOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickSearchOpen(false);
        setFilterPopoverOpen(false);
        setMobileMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Telegram & system theme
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
  const studyCatalog = useMemo(()=>({
    organic:new Set(allItems.map(item=>item.path)), inorganic:new Set(inorganicItems.map(item=>item.id))
  }),[allItems,inorganicItems]);
  const chainTotals = useMemo(()=>chainCounts(studyCatalog,completed,inorganicCompleted),
    [studyCatalog,completed,inorganicCompleted]);
  const rankKey = JSON.stringify([authUser?.uid,chainTotals.organic,chainTotals.inorganic]);
  const rankReady = rankSynced===rankKey && syncStatus==='synced';
  useEffect(()=>{
    if (!authUser || syncStatus!=='synced' || status!=='ready') return;
    const timer = window.setTimeout(()=>{
      void syncChainTotals(authUser,chainTotals.organic,chainTotals.inorganic).then(()=>setRankSynced(rankKey)).catch(()=>{});
    },650);
    return ()=>window.clearTimeout(timer);
  },[authUser,syncStatus,status,chainTotals.organic,chainTotals.inorganic]);
  const notifyChain = useCallback((key:'organic'|'inorganic',id:string)=>{
    if (!studyCatalog[key].has(id)) return;
    void practice.read(true);
    const next = {...chainTotals,[key]:chainTotals[key]+1};
    const opened = achievements(studyCatalog,next,new Map()).badges.filter(b=>b.earned && b.group!==3);
    const prev = achievements(studyCatalog,chainTotals,new Map()).badges.filter(b=>b.earned);
    const titles = opened.filter(b=>!prev.some(p=>p.title===b.title)).map(b=>b.title);
    if (titles.length) showToast('Получено · '+titles.join(', '));
  },[studyCatalog,chainTotals,showToast,practice.read]);
  const activeChainRevealedKeys = useMemo(() => {
    const out = new Set<string>();
    if (!activeChainId) return out;
    const prefix = `${activeChainId}:`;
    for (const entry of inorgRevealedList) {
      if (entry.startsWith(prefix)) {
        out.add(entry.slice(prefix.length));
      }
    }
    return out;
  }, [activeChainId, inorgRevealedList]);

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
    }, 150);
    return () => window.clearTimeout(timer);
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

  const { ids: organicSearchedRxns, exact: organicRxnExact } = useMemo(
    () => searchReactionIds(query),
    [query],
  );

  const publicationYears = useMemo(
    () => [...new Set(allItems.map(item => item.yearInt).filter(year => year > 0))].sort((a, b) => b - a),
    [allItems],
  );
  const stepCounts = useMemo(
    () => [...new Set(allItems.map(item => item.stepCount).filter(n => n > 0))].sort((a, b) => a - b),
    [allItems],
  );

  const sortedCatalog = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    const list = allItems.filter((item) => {
      if (filter === 'drugs' && !item.isDrug) return false;
      if (filter === 'natural' && item.isDrug) return false;
      if (stages.from && item.stepCount < stages.from) return false;
      if (stages.to && (!item.stepCount || item.stepCount > stages.to)) return false;
      if (!q) return true;
      const entry = rxnChains[item.path];
      if (organicSearchedRxns.length && entry?.rxns.some((n) => organicSearchedRxns.includes(n))) {
        return true;
      }
      if (organicRxnExact) return false;
      return item.searchBlob.includes(q);
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'named_desc':
          return (
            (rxnChains[b.path]?.rxns.length ?? 0) - (rxnChains[a.path]?.rxns.length ?? 0) ||
            a.displayTitle.localeCompare(b.displayTitle, 'ru')
          );
        case 'named_asc':
          return (
            (rxnChains[a.path]?.rxns.length ?? 0) - (rxnChains[b.path]?.rxns.length ?? 0) ||
            a.displayTitle.localeCompare(b.displayTitle, 'ru')
          );
        case 'name_asc':
          return a.displayTitle.localeCompare(b.displayTitle, 'ru');
        case 'steps_asc':
        case 'steps_desc': {
          const direction = sort === 'steps_desc' ? -1 : 1;
          return Number(!a.stepCount) - Number(!b.stepCount) ||
            direction * (a.stepCount - b.stepCount) ||
            a.displayTitle.localeCompare(b.displayTitle, 'ru');
        }
        case 'year_desc':
        case 'year_asc': {
          // Keep undated syntheses last in either direction.
          const direction = sort === 'year_desc' ? -1 : 1;
          return Number(!a.yearInt) - Number(!b.yearInt) ||
            direction * (a.yearInt - b.yearInt) ||
            a.displayTitle.localeCompare(b.displayTitle, 'ru');
        }
        case 'author_asc':
          return (
            a.author.localeCompare(b.author, 'ru') ||
            a.displayTitle.localeCompare(b.displayTitle, 'ru')
          );
      }
    });

    return list;
  }, [allItems, query, filter, sort, stages, rxnChains, organicSearchedRxns, organicRxnExact]);

  const catalogByStatus = useMemo(() => {
    if (organicStudyFilter === 'all') return sortedCatalog;
    if (organicStudyFilter === 'favorites') return sortedCatalog.filter(item => favorites.has(item.path));
    return sortedCatalog.filter(item => completed.has(item.path) === (organicStudyFilter === 'done'));
  }, [sortedCatalog, organicStudyFilter, completed, favorites]);

  // Moving a year thumb only narrows the already ordered results.
  const filteredCatalog = useMemo(() => {
    if (!years.from && !years.to) return catalogByStatus;
    const min = years.from ?? 1;
    const max = years.to ?? Infinity;
    return catalogByStatus.filter(item => item.yearInt >= min && item.yearInt <= max);
  }, [catalogByStatus, years]);

  const recentOrganic = useMemo(() => {
    const out: Array<{ item: CatalogItem; history: HistoryEntry }> = [];
    for (const entry of history) {
      const it = itemsByPath.get(entry.path);
      if (it) out.push({ item: it, history: entry });
      if (out.length >= 2) break;
    }
    return out;
  }, [history, itemsByPath]);

  const recentInorganic = useMemo(() => {
    const out: InorganicChainMeta[] = [];
    for (const id of inorganicHistoryIds) {
      const it = inorganicById.get(id);
      if (it) out.push(it);
      if (out.length >= 2) break;
    }
    return out;
  }, [inorganicHistoryIds, inorganicById]);

  const quickSearchResults = useMemo(() => {
    const q = quickSearchQuery.trim().toLowerCase().replace(/ё/g, 'е');
    if (!q) {
      return {
        inorganic: inorganicItems.slice(0, 5),
        organic: allItems.slice(0, 7),
      };
    }
    const inorg = inorganicItems
      .filter(
        (c) =>
          c.element.toLowerCase().includes(q) ||
          c.title.toLowerCase().replace(/ё/g, 'е').includes(q) ||
          c.groupTitle.toLowerCase().replace(/ё/g, 'е').includes(q),
      )
      .slice(0, 7);
    const org = allItems.filter((it) => it.searchBlob.replace(/ё/g, 'е').includes(q)).slice(0, 12);
    return { inorganic: inorg, organic: org };
  }, [quickSearchQuery, inorganicItems, allItems]);

  const flatCmdEntries = useMemo(() => {
    const entries: Array<
      | { kind: 'inorganic'; item: InorganicChainMeta }
      | { kind: 'organic'; item: CatalogItem }
    > = [];
    for (const ch of quickSearchResults.inorganic) entries.push({ kind: 'inorganic', item: ch });
    for (const it of quickSearchResults.organic) entries.push({ kind: 'organic', item: it });
    return entries;
  }, [quickSearchResults]);

  const toggleFavorite = useCallback(
    (path: string) => {
      const prev = latestSyncDataRef.current.favorites;
      const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
      setFavoritesList(next);
      saveFavorites(next);
      syncPatchToCloud({ favorites: next });
    },
    [syncPatchToCloud],
  );

  const toggleCompleted = useCallback(
    (path: string) => {
      const prev = latestSyncDataRef.current.completed;
      const adding = !prev.includes(path);
      if (adding) { track('solved'); notifyChain('organic',path); }
      const next = adding ? [...prev, path] : prev.filter((p) => p !== path);
      setCompletedList(next);
      saveCompleted(next);
      syncPatchToCloud({ completed: next });
    },
    [syncPatchToCloud, notifyChain],
  );

  const toggleInorganicFavorite = useCallback(
    (id: string) => {
      const prev = latestSyncDataRef.current.inorganicFavorites;
      const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
      setInorgFavList(next);
      saveInorganicFavorites(next);
      syncPatchToCloud({ inorganicFavorites: next });
    },
    [syncPatchToCloud],
  );

  const toggleInorganicCompleted = useCallback(
    (id: string) => {
      const prev = latestSyncDataRef.current.inorganicCompleted;
      const adding = !prev.includes(id);
      if (adding) { track('solved'); notifyChain('inorganic',id); }
      const next = adding ? [...prev, id] : prev.filter((p) => p !== id);
      setInorgCompList(next);
      saveInorganicCompleted(next);
      syncPatchToCloud({ inorganicCompleted: next });
    },
    [syncPatchToCloud, notifyChain],
  );

  const toggleInorganicRevealCompound = useCallback(
    (chainId: string, xKey: string) => {
      const token = `${chainId}:${xKey}`;
      const prev = latestSyncDataRef.current.inorganicRevealed;
      const exists = prev.includes(token);
      const next = exists ? prev.filter((t) => t !== token) : [...prev, token].slice(0, 5000);
      setInorgRevealedList(next);
      saveInorganicRevealed(next);
      syncPatchToCloud({ inorganicRevealed: next });
      if (!exists && authUser) {
        incrementUserStat(authUser.uid, 'inorganicRevealsCount');
      }
    },
    [authUser, syncPatchToCloud],
  );

  const setAllInorganicRevealedForChain = useCallback(
    (chainId: string, xKeys: string[], reveal: boolean) => {
      const prefix = `${chainId}:`;
      const prev = latestSyncDataRef.current.inorganicRevealed;
      const base = prev.filter((t) => !t.startsWith(prefix));
      const next = reveal
        ? [...base, ...xKeys.map((k) => `${prefix}${k}`)].slice(0, 5000)
        : base;
      setInorgRevealedList(next);
      saveInorganicRevealed(next);
      syncPatchToCloud({ inorganicRevealed: next });
    },
    [syncPatchToCloud],
  );

  const recordHistory = useCallback(
    (path: string, lastStep: number, totalSteps: number) => {
      const prev = latestSyncDataRef.current.history;
      const filtered = prev.filter((e) => e.path !== path);
      const next: HistoryEntry[] = [
        { path, lastStep, totalSteps, timestamp: Date.now() },
        ...filtered,
      ].slice(0, 60);
      setHistory(next);
      saveHistory(next);
      syncPatchToCloud({ history: next });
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

  const openSeqReqIdRef = useRef(0);
  const openChainReqIdRef = useRef(0);

  const openSynthesis = useCallback(
    async (item: CatalogItem) => {
      const reqId = ++openSeqReqIdRef.current;
      openChainReqIdRef.current += 1;
      setActiveChainId(null);
      setActiveChain(null);
      setActiveItem(item);
      setSeqError(null);

      const cached = repository.getCachedSequence(item.path);
      if (cached) {
        setSeqStack([cached]);
        setSeqLoading(false);
        track('organic', item.displayTitle);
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
        if (openSeqReqIdRef.current !== reqId) return;
        if (!seq) {
          setSeqError('Схема синтеза не найдена в данных.');
        } else {
          setSeqStack([seq]);
          track('organic', item.displayTitle);
          recordHistory(item.path, 0, seq.steps.length);
          if (authUser) {
            incrementUserStat(authUser.uid, 'organicOpenedCount');
          }
        }
      } catch (err) {
        if (openSeqReqIdRef.current !== reqId) return;
        setSeqError(err instanceof Error ? err.message : String(err));
      } finally {
        if (openSeqReqIdRef.current === reqId) setSeqLoading(false);
      }
    },
    [recordHistory, authUser],
  );

  const recordInorganicHistory = useCallback((chainId: string) => {
    setInorganicHistoryIds((prev) => {
      const next = [chainId, ...prev.filter((id) => id !== chainId)].slice(0, 20);
      saveInorganicHistory(next);
      return next;
    });
    saveLastInorganicId(chainId);
  }, []);

  const openInorganicChain = useCallback(
    async (chainId: string) => {
      const reqId = ++openChainReqIdRef.current;
      openSeqReqIdRef.current += 1;
      setActiveItem(null);
      setSeqStack([]);
      setActiveChainId(chainId);
      setChainError(null);

      const cached = inorganicRepository.getCachedChain(chainId);
      if (cached) {
        setActiveChain(cached);
        track('inorganic', cached.title);
        setChainLoading(false);
        recordInorganicHistory(chainId);
        if (authUser) {
          incrementUserStat(authUser.uid, 'inorganicOpenedCount');
        }
        return;
      }

      setActiveChain(null);
      setChainLoading(true);
      try {
        const detail = await inorganicRepository.loadChain(chainId);
        if (openChainReqIdRef.current !== reqId) return;
        setActiveChain(detail);
        track('inorganic', detail.title);
        recordInorganicHistory(chainId);
        if (authUser) {
          incrementUserStat(authUser.uid, 'inorganicOpenedCount');
        }
      } catch (err) {
        if (openChainReqIdRef.current !== reqId) return;
        setChainError(err instanceof Error ? err.message : String(err));
      } finally {
        if (openChainReqIdRef.current === reqId) setChainLoading(false);
      }
    },
    [authUser, recordInorganicHistory],
  );

  const handleBackFromSynthesis = useCallback(() => {
    openSeqReqIdRef.current += 1;
    if (seqStack.length > 1) {
      setSeqStack((prev) => prev.slice(0, -1));
    } else if (histDepthRef.current > 0) {
      window.history.back();
    } else {
      setActiveItem(null);
      setSeqStack([]);
      setSeqError(null);
    }
  }, [seqStack.length]);

  const handleBackFromChain = useCallback(() => {
    openChainReqIdRef.current += 1;
    if (histDepthRef.current > 0) {
      window.history.back();
    } else {
      setActiveChainId(null);
      setActiveChain(null);
      setChainError(null);
    }
  }, []);

  const openTest2Item = useCallback((id: string) => {
    setTest2SelectedId(id);
  }, []);

  const handleBackFromTest2 = useCallback(() => {
    setTest2SelectedId(null);
  }, []);

  // Browser History API (Back / Forward) synchronization
  const isPoppingRef = useRef(false);
  const hasMountedHistoryRef = useRef(false);
  const lastHistKeyRef = useRef<string>('');
  const histDepthRef = useRef<number>(0);

  const currentHistState = useMemo(
    () => ({
      aufstiegNav: true as const,
      section,
      activePath: activeItem?.path ?? null,
      seqDepth: activeItem ? Math.max(1, seqStack.length) : 0,
      test2SelectedId,
      activeChainId: activeChainId ?? null,
      quickSearchOpen,
      mobileMoreOpen,
      filterPopoverOpen,
    }),
    [
      section,
      activeItem?.path,
      seqStack.length,
      test2SelectedId,
      activeChainId,
      quickSearchOpen,
      mobileMoreOpen,
      filterPopoverOpen,
    ],
  );

  const currentHistKey = useMemo(() => JSON.stringify(currentHistState), [currentHistState]);

  useEffect(() => {
    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      lastHistKeyRef.current = currentHistKey;
      return;
    }
    const urlHash = section === 'contacts' ? '#profile' : section === 'resources' ? '#library' : section === 'lab' || section === 'calendar' || section === 'achievements' || section === 'archive' || section === 'test2' || section === 'developments' ? `#${section}` : '#';
    if (!hasMountedHistoryRef.current) {
      hasMountedHistoryRef.current = true;
      lastHistKeyRef.current = currentHistKey;
      const depth = typeof window.history.state?.depth === 'number' ? window.history.state.depth : 0;
      histDepthRef.current = depth;
      window.history.replaceState({ ...currentHistState, depth }, '', urlHash);
      return;
    }
    if (currentHistKey === lastHistKeyRef.current) return;
    lastHistKeyRef.current = currentHistKey;
    histDepthRef.current += 1;
    window.history.pushState({ ...currentHistState, depth: histDepthRef.current }, '', urlHash);
  }, [currentHistKey, currentHistState, section]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const st = e.state;
      if (!st || !st.aufstiegNav) return;
      isPoppingRef.current = true;
      if (typeof st.depth === 'number') histDepthRef.current = st.depth;

      setQuickSearchOpen(Boolean(st.quickSearchOpen));
      setMobileMoreOpen(Boolean(st.mobileMoreOpen));
      setFilterPopoverOpen(Boolean(st.filterPopoverOpen));

      if (st.section && st.section !== section) {
        setSection(st.section as AppSection);
      }

      if (!st.activePath) {
        openSeqReqIdRef.current += 1;
        setActiveItem(null);
        setSeqStack([]);
        setSeqError(null);
      } else if (activeItem?.path === st.activePath) {
        const targetDepth = Math.max(1, Number(st.seqDepth) || 1);
        setSeqStack((prev) => (prev.length > targetDepth ? prev.slice(0, targetDepth) : prev));
      } else {
        const it = itemsByPath.get(st.activePath);
        if (it) {
          const cached = repository.getCachedSequence(it.path);
          if (cached) {
            setActiveItem(it);
            setSeqStack([cached]);
            setSeqError(null);
            setSeqLoading(false);
          } else {
            void openSynthesis(it);
          }
        }
      }

      setTest2SelectedId(typeof st.test2SelectedId === 'string' ? st.test2SelectedId : null);

      if (!st.activeChainId) {
        openChainReqIdRef.current += 1;
        setActiveChainId(null);
        setActiveChain(null);
        setChainError(null);
      } else if (activeChainId !== st.activeChainId) {
        const cached = inorganicRepository.getCachedChain(st.activeChainId);
        if (cached) {
          setActiveChainId(st.activeChainId);
          setActiveChain(cached);
          setChainError(null);
          setChainLoading(false);
        } else {
          void openInorganicChain(st.activeChainId);
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [section, activeItem?.path, activeChainId, itemsByPath, openSynthesis, openInorganicChain]);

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
    const pool = section === 'organic' ? filteredCatalog : allItems;
    if (pool.length === 0) return;
    const pick =
      organicRandomQueueRef.current?.popNext(pool, completed) ??
      pool[Math.floor(Math.random() * pool.length)];
    if (section === 'organic') {
      if (!repository.getCachedPreview(pick.path)) {
        repository.loadTargetPreview(pick.path, { priority: 'high' });
      }
      if (!repository.getCachedSequence(pick.path)) {
        repository.prefetchSequence(pick.path);
      }
      setSelectedRandomPath(pick.path);
      setRandomScrollReq((n) => n + 1);
      showToast(`Случайный синтез: ${pick.displayTitle}`);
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
    if (section === 'inorganic' || section === 'ptable') {
      setSelectedRandomInorganicId(pick.id);
      setRandomInorganicScrollReq((n) => n + 1);
      showToast(`Случайный элемент: ${pick.title}`);
    } else {
      openInorganicChain(pick.id);
    }
  };

  const handleExportPdf = async (revealed: Set<number>) => {
    const seq = seqStack[seqStack.length - 1];
    if (!seq || !activeItem) return;
    setIsExportingPdf(true);
    try {
      await exportSynthesisPdf(
        activeItem,
        seq,
        revealed,
        seqStack.length === 1 ? rxnChains[activeItem.path]?.steps : undefined,
      );
      track('pdf');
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
      <div className="v2-root">
        <div className="center-screen" style={{ width: '100%' }}>
          <div className="spinner" />
          <div style={{ fontSize: 15, color: 'var(--v2-ink-muted)' }}>
            Загрузка каталога…
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="v2-root">
        <div className="center-screen" style={{ width: '100%' }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>Не удалось загрузить данные</div>
          <div style={{ fontSize: 13.5, color: 'var(--v2-error)' }}>{loadError}</div>
          <button type="button" className="v2-btn primary" onClick={initData}>
            Повторить загрузку
          </button>
        </div>
      </div>
    );
  }

  if (activeItem) {
    const activeSeq = seqStack[seqStack.length - 1] ?? null;
    return (
      <>
        <SynthesisScreenV2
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
          useSvg={organicRenderMode === 'svg'}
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
          highlightedSteps={seqStack.length === 1 ? rxnChains[activeItem.path]?.steps : undefined}
          activeHighlightReaction={organicSearchedRxns.length === 1 ? organicSearchedRxns[0] : null}
        />
        {toast && <div className="v2-toast">{toast}</div>}
      </>
    );
  }

  if (activeChainId) {
    return (
      <>
        <InorganicChainScreenV2
          chain={activeChain}
          isLoading={chainLoading}
          error={chainError}
          isFavorite={inorganicFavorites.has(activeChainId)}
          isCompleted={inorganicCompleted.has(activeChainId)}
          revealedKeys={activeChainRevealedKeys}
          isDark={isDark}
          onBack={handleBackFromChain}
          onToggleFavorite={() => toggleInorganicFavorite(activeChainId)}
          onToggleCompleted={() => toggleInorganicCompleted(activeChainId)}
          onToggleRevealCompound={(xKey) => toggleInorganicRevealCompound(activeChainId, xKey)}
          onSetAllRevealed={(xKeys, reveal) => setAllInorganicRevealedForChain(activeChainId, xKeys, reveal)}
        />
        {toast && <div className="v2-toast">{toast}</div>}
      </>
    );
  }

  const uniqueCollectionCount =
    new Set([...favoritesList, ...completedList]).size +
    new Set([...inorgFavList, ...inorgCompList]).size;

  const activeSearchValue =
    section === 'organic'
      ? query
      : section === 'inorganic' || section === 'ptable'
        ? inorganicQuery
        : section === 'resources'
          ? resourcesQuery
          : section === 'collection'
            ? collectionQuery
            : section === 'stats'
              ? statsQuery
              : '';

  const setActiveSearchValue = (val: string) => {
    if (section === 'organic') setQuery(val);
    else if (section === 'inorganic' || section === 'ptable') setInorganicQuery(val);
    else if (section === 'resources') setResourcesQuery(val);
    else if (section === 'collection') setCollectionQuery(val);
    else if (section === 'stats') setStatsQuery(val);
  };

  const activeSearchPlaceholder =
    section === 'organic'
      ? 'Поиск синтеза'
      : section === 'inorganic' || section === 'ptable'
        ? 'Элемент'
        : section === 'resources'
          ? 'Название или автор'
          : section === 'collection'
            ? 'Поиск'
            : section === 'stats'
              ? 'Реакция'
              : 'Поиск';

  const activeFilterCount =
    section === 'organic'
      ? (filter !== 'all' ? 1 : 0) +
        (organicStudyFilter !== 'all' ? 1 : 0) +
        (years.from || years.to ? 1 : 0) +
        (stages.from || stages.to ? 1 : 0) +
        (sort !== 'name_asc' ? 1 : 0)
      : section === 'inorganic' || section === 'ptable'
        ? inorganicGalaxy !== 'all'
          ? 1
          : 0
        : section === 'resources'
          ? (resourcesSubject !== 'all' ? 1 : 0) + (resourcesFormat !== 'all' ? 1 : 0)
          : 0;

  const hasFilterMenu =
    section === 'organic' || section === 'inorganic' || section === 'ptable' || section === 'resources';

  const isMoreSectionActive =
    section === 'ptable' ||
    section === 'resources' ||
    section === 'ranking' ||
    section === 'achievements' ||
    section === 'calendar' ||
    section === 'lab' ||
    section === 'archive' ||
    section === 'stats' ||
    section === 'contacts' ||
    section === 'admin' ||
    section === 'developments' ||
    section === 'support';

  return (
    <div className="v2-root">
      {/* Desktop Left Navigation Sidebar */}
      <aside className={`v2-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="v2-brand-row">
          <button
            type="button"
            className="v2-brand-btn"
            onClick={() => {
              if (sidebarCollapsed) {
                setSidebarCollapsed(false);
                safeSetStorage('aufstieg_v2_sidebar_collapsed', 'false');
              } else {
                setSection('overview');
              }
            }}
            title="Aufstieg | Химия"
          >
            <span className="v2-brand-emblem">
              <AufstiegChairLogo strokeColor="#FFFFFF" flagColor="#93C5FD" />
            </span>
            <span className="v2-brand-copy">
              <span className="v2-brand-name">Aufstieg | Химия</span>
            </span>
          </button>

          <button
            type="button"
            className="v2-collapse-btn"
            onClick={() => {
              setSidebarCollapsed(true);
              safeSetStorage('aufstieg_v2_sidebar_collapsed', 'true');
            }}
            aria-label="Свернуть боковую панель"
            title="Свернуть панель"
          >
            <PanelLeftClose size={16} />
          </button>
        </div>

        {sidebarCollapsed && (
          <button
            type="button"
            className="v2-nav-item"
            onClick={() => {
              setSidebarCollapsed(false);
              safeSetStorage('aufstieg_v2_sidebar_collapsed', 'false');
            }}
            title="Развернуть панель"
          >
            <PanelLeftOpen size={17} />
          </button>
        )}

        <nav className="v2-nav-scroll" aria-label="Навигация Aufstieg">
          <div className="v2-nav-group">
            <span className="v2-nav-group-label">Разделы</span>
            <button
              type="button"
              className={`v2-nav-item ${section === 'overview' ? 'active' : ''}`}
              onClick={() => setSection('overview')}
              title="Главная"
            >
              <span className="v2-nav-item-left">
                <Compass size={17} />
                <span className="v2-nav-label">Главная</span>
              </span>
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'organic' ? 'active' : ''}`}
              onClick={() => setSection('organic')}
              title="Органический синтез"
            >
              <span className="v2-nav-item-left">
                <FlaskConical size={17} />
                <span className="v2-nav-label">Органика</span>
              </span>
              <span className="v2-nav-badge">{allItems.length}</span>
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'inorganic' ? 'active' : ''}`}
              onClick={() => setSection('inorganic')}
              title="Неорганические цепочки"
            >
              <span className="v2-nav-item-left">
                <Atom size={17} />
                <span className="v2-nav-label">Неорг. цепочки</span>
              </span>
              <span className="v2-nav-badge">{inorganicItems.length}</span>
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'ptable' ? 'active' : ''}`}
              onClick={() => setSection('ptable')}
              title="Таблица Менделеева"
            >
              <span className="v2-nav-item-left">
                <Grid3X3 size={17} />
                <span className="v2-nav-label">Таблица Менделеева</span>
              </span>
            </button>
          </div>

          <div className="v2-nav-group">
            <span className="v2-nav-group-label">Справочник</span>
            <button
              type="button"
              className={`v2-nav-item vsosh-nav ${section === 'stats' ? 'active' : ''}`}
              onClick={() => setSection('stats')}
              title="Статистика ВсОШ"
            >
              <span className="v2-nav-item-left">
                <BarChart3 size={17} />
                <span className="v2-nav-label">Статистика ВсОШ</span>
              </span><span className="vsosh-pro">PRO</span>
            </button>

            <button
              type="button"
              className={`v2-nav-item lab-nav ${section === 'lab' ? 'active' : ''}`}
              onClick={() => setSection('lab')}
              title="Экспериментальный тур"
            >
              <span className="v2-nav-item-left">
                <TestTubes size={17} style={{flexShrink:0}} />
                <span className="v2-nav-label">Экспериментальный<br />тур <span className="vsosh-pro">PRO</span></span>
              </span>
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'resources' ? 'active' : ''}`}
              onClick={() => setSection('resources')}
              title="Библиотека"
            >
              <span className="v2-nav-item-left">
                <BookOpen size={17} />
                <span className="v2-nav-label">Библиотека</span>
              </span>
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'archive' ? 'active' : ''}`}
              onClick={() => setSection('archive')}
              title="Архив олимпиад"
            >
              <span className="v2-nav-item-left">
                <Archive size={17} />
                <span className="v2-nav-label">Архив олимпиад</span>
              </span>
            </button>

            <button type="button"
              className={`v2-nav-item ${section === 'calendar' ? 'active' : ''}`}
              onClick={() => setSection('calendar')}
              title="Календарь олимпиад"
            >
              <span className="v2-nav-item-left">
                <CalendarDays size={17} />
                <span className="v2-nav-label">Календарь олимпиад</span>
              </span>
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'test2' ? 'active' : ''}`}
              onClick={() => setSection('test2')}
              title="Тест 2 (наша база + поиск по CbyD)"
            >
              <span className="v2-nav-item-left">
                <FlaskConical size={17} />
                <span className="v2-nav-label">Тест 2</span>
              </span>
            </button>
          </div>

          <div className="v2-nav-group">
            <span className="v2-nav-group-label">Личное</span>
            <button
              type="button"
              className={`v2-nav-item ${section === 'collection' ? 'active' : ''}`}
              onClick={() => setSection('collection')}
              title="Коллекция и прогресс"
            >
              <span className="v2-nav-item-left">
                <Bookmark size={17} />
                <span className="v2-nav-label">Коллекция</span>
              </span>
              {uniqueCollectionCount > 0 && (
                <span className="v2-nav-badge">{uniqueCollectionCount}</span>
              )}
            </button>

            <button
              type="button"
              className={`v2-nav-item ${section === 'achievements' ? 'active' : ''}`}
              onClick={() => setSection('achievements')}
              title="Достижения"
            >
              <span className="v2-nav-item-left">
                <Trophy size={17} />
                <span className="v2-nav-label">Достижения</span>
              </span>
            </button>
            {isAdmin && (
            <button
              type="button"
              className={`v2-nav-item ${section === 'ranking' ? 'active' : ''}`}
              onClick={() => setSection('ranking')}
              title="Рейтинг"
            >
              <span className="v2-nav-item-left">
                <ListOrdered size={17} />
                <span className="v2-nav-label">Рейтинг</span>
              </span>
            </button>
            )}

            <button
              type="button"
              className={`v2-nav-item ${section === 'contacts' ? 'active' : ''}`}
              onClick={() => setSection('contacts')}
              title="Профиль, настройки и контакты"
            >
              <span className="v2-nav-item-left">
                <CircleUserRound size={17} />
                <span className="v2-nav-label">Профиль</span>
              </span>
            </button>

            {isAdmin && (
              <button
                type="button"
                className={`v2-nav-item ${section === 'admin' ? 'active' : ''}`}
                onClick={() => setSection('admin')}
                title="Админ-панель"
              >
                <span className="v2-nav-item-left">
                  <ShieldCheck size={17} />
                  <span className="v2-nav-label">Админ</span>
                </span>
              </button>
            )}
            <button
              type="button"
              className={`v2-nav-item ${section === 'developments' ? 'active' : ''}`}
              onClick={() => setSection('developments')}
              title="В разработке"
            >
              <span className="v2-nav-item-left">
                <Telescope size={17} />
                <span className="v2-nav-label">В разработке</span>
              </span>
            </button>
            <button
              type="button"
              className={`v2-nav-item ${section === 'support' ? 'active' : ''}`}
              onClick={() => setSection('support')}
              title="Поддержать проект"
            >
              <span className="v2-nav-item-left">
                <Heart size={17} />
                <span className="v2-nav-label">Поддержать проект</span>
              </span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Workspace */}
      <div className="v2-workspace">
        <header className={`v2-topbar ${section === 'ptable' ? 'is-inorganic' : ''}`}>
          <div className="v2-topbar-left">
            <button
              type="button"
              className="v2-mobile-brand"
              aria-label="Aufstieg — главная"
              onClick={() => setSection('overview')}
            >
              <span className="v2-brand-emblem" style={{ width: 32, height: 32, borderRadius: 8 }}>
                <AufstiegChairLogo strokeColor="#FFFFFF" flagColor="#93C5FD" />
              </span>
              <span className="v2-brand-name" style={{ fontSize: 15 }}>
                Aufstieg
              </span>
            </button>

            <div className="v2-breadcrumb">
              <span className="v2-breadcrumb-current">{SECTION_LABELS[section]}</span>
            </div>
          </div>

          <div
            ref={topSearchWrapRef}
            className={`v2-topbar-search-wrap ${isSearchableSection ? '' : 'is-cmd-only'}`}
          >
            {isSearchableSection ? (
              <div className="v2-topbar-search">
                <Search size={15} style={{ flexShrink: 0 }} />
                <input
                  type="search"
                  value={activeSearchValue}
                  onChange={(e) => setActiveSearchValue(e.target.value)}
                  placeholder={activeSearchPlaceholder}
                  aria-label={activeSearchPlaceholder}
                  enterKeyHint="search"
                />
                {activeSearchValue && (
                  <button
                    type="button"
                    className="v2-search-clear-btn"
                    onClick={() => setActiveSearchValue('')}
                    aria-label="Очистить поиск"
                  >
                    <X size={14} />
                  </button>
                )}
                {hasFilterMenu && (
                  <button
                    type="button"
                    className={`v2-search-filter-btn ${filterPopoverOpen || activeFilterCount > 0 ? 'active' : ''}`}
                    onClick={() => setFilterPopoverOpen((v) => !v)}
                    aria-expanded={filterPopoverOpen}
                    aria-label="Фильтры"
                    title="Фильтры"
                  >
                    <SlidersHorizontal size={13} />
                    {activeFilterCount > 0 && (
                      <span className="v2-search-filter-count">{activeFilterCount}</span>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                className="v2-cmd-trigger"
                onClick={() => {
                  setQuickSearchOpen(true);
                  setCmdIndex(0);
                }}
                aria-label="Глобальный поиск"
              >
                <Search size={15} color="var(--v2-ink-muted)" />
                <span className="v2-cmd-trigger-text">{activeSearchPlaceholder}</span>
              </button>
            )}

            {filterPopoverOpen && section === 'organic' && (
              <div className="v2-search-popover">
                <div className="v2-popover-section">
                  <div className="v2-popover-label">Категория</div>
                  <div className="v2-popover-chips">
                    {(
                      [
                        ['all', `Все (${allItems.length})`],
                        ['drugs', `Лекарства (${drugCount})`],
                        ['natural', `Природные (${naturalCount})`],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`v2-chip ${filter === val ? 'active' : ''}`}
                        style={{ height: 28, fontSize: 12 }}
                        onClick={() => setFilter(val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="v2-popover-section">
                  <div className="v2-popover-label">Статус</div>
                  <div className="v2-popover-chips">
                    {(
                      [
                        ['all', 'Любой'],
                        ['todo', 'Неизученные'],
                        ['favorites', `Избранные (${favorites.size})`],
                        ['done', `Изученные (${completed.size})`],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`v2-chip ${organicStudyFilter === val ? 'active' : ''}`}
                        style={{ height: 28, fontSize: 12 }}
                        onClick={() => setOrganicStudyFilter(val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    className="v2-pill-btn"
                    style={{ height: 30, fontSize: 12, alignSelf: 'flex-start' }}
                    onClick={() => {
                      setFilter('all');
                      setOrganicStudyFilter('all');
                      setSort('name_asc');
                      resetRanges();
                    }}
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            )}

            {filterPopoverOpen && (section === 'inorganic' || section === 'ptable') && (
              <div className="v2-search-popover">
                <div className="v2-popover-section">
                  <div className="v2-popover-label">Блок элементов</div>
                  <div className="v2-popover-chips">
                    <button
                      type="button"
                      className={`v2-chip ${inorganicGalaxy === 'all' ? 'active' : ''}`}
                      style={{ height: 28, fontSize: 12 }}
                      onClick={() => {
                        setInorganicGalaxy('all');
                        setFilterPopoverOpen(false);
                      }}
                    >
                      {section === 'ptable' ? 'Все элементы' : `Все блоки (${inorganicItems.length})`}
                    </button>
                    {ELEMENT_GALAXIES.map((g) => {
                      const cnt = inorganicItems.filter((it) => it.galaxyId === g.id).length;
                      const dotColor = isDark ? g.color : g.lightColor;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          className={`v2-chip ${inorganicGalaxy === g.id ? 'active' : ''}`}
                          style={{ height: 28, fontSize: 12 }}
                          onClick={() => {
                            setInorganicGalaxy(g.id);
                            setFilterPopoverOpen(false);
                          }}
                        >
                          <span
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: '50%',
                              backgroundColor: dotColor,
                              display: 'inline-block',
                            }}
                          />
                          <span>{g.label}</span>
                          <span style={{ opacity: 0.7, fontFamily: 'var(--v2-font-mono)', fontSize: 10.5 }}>
                            {cnt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {filterPopoverOpen && section === 'resources' && (
              <div className="v2-search-popover">
                <div className="v2-popover-section">
                  <div className="v2-popover-label">Раздел</div>
                  <div className="v2-popover-chips">
                    <button
                      type="button"
                      className={`v2-chip ${resourcesSubject === 'all' ? 'active' : ''}`}
                      style={{ height: 28, fontSize: 12 }}
                      onClick={() => setResourcesSubject('all')}
                    >
                      Все
                    </button>
                    {SUBJECT_PRESETS.map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        className={`v2-chip ${resourcesSubject === subj ? 'active' : ''}`}
                        style={{ height: 28, fontSize: 12 }}
                        onClick={() => setResourcesSubject(subj)}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="v2-popover-section">
                  <div className="v2-popover-label">Формат</div>
                  <div className="v2-popover-chips">
                    <button
                      type="button"
                      className={`v2-chip ${resourcesFormat === 'all' ? 'active' : ''}`}
                      style={{ height: 28, fontSize: 12 }}
                      onClick={() => setResourcesFormat('all')}
                    >
                      Все
                    </button>
                    {FORMAT_PRESETS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        className={`v2-chip ${resourcesFormat === fmt ? 'active' : ''}`}
                        style={{ height: 28, fontSize: 12 }}
                        onClick={() => setResourcesFormat(fmt)}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    className="v2-pill-btn"
                    style={{ height: 30, fontSize: 12, alignSelf: 'flex-start' }}
                    onClick={() => {
                      setResourcesSubject('all');
                      setResourcesFormat('all');
                    }}
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            )}
          </div>

          {section === 'ptable' && (
            <div className="v2-topbar-inorganic-controls">
              <button
                type="button"
                className="v2-pill-btn v2-topbar-fullscreen-btn"
                onClick={() => setPtableExpanded(true)}
                title="На весь экран"
              >
                <Maximize2 size={14} />
                <span>На весь экран</span>
              </button>
            </div>
          )}

          <div className="v2-topbar-right">
            <button
              type="button"
              className="v2-icon-btn"
              onClick={() =>
                section === 'inorganic' || section === 'ptable'
                  ? handleSelectRandomInorganic()
                  : handleSelectRandomOrganic()
              }
              title={
                section === 'inorganic' || section === 'ptable'
                  ? 'Случайная неорганическая цепочка'
                  : 'Случайный органический синтез'
              }
              aria-label="Случайная задача"
              disabled={section === 'organic' && filteredCatalog.length === 0}
            >
              <Dices size={17} />
            </button>

            <button
              type="button"
              className="v2-icon-btn"
              onClick={() => {
                const next: AppThemeMode =
                  themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'system' : 'dark';
                handleThemeChange(next);
              }}
              aria-label="Сменить тему"
              title={`Тема: ${themeMode === 'system' ? 'Системная' : themeMode === 'light' ? 'Светлая' : 'Тёмная'}`}
            >
              {themeMode === 'system' ? (
                <SunMoon size={17} />
              ) : themeMode === 'light' ? (
                <Sun size={17} />
              ) : (
                <Moon size={17} />
              )}
            </button>

            <StreakBadge value={practice} open={()=>setSection('achievements')}/>
            <HeaderMembership onOpen={() => setSection('support')} />
            {isFirebaseConfigured &&
              (authUser ? (
                <button
                  type="button"
                  className="header-user-pill"
                  style={{ width: 36, height: 36, borderRadius: 10 }}
                  onClick={() => setSection('contacts')}
                  aria-label="Открыть профиль" title={authUser.email || 'Профиль'}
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
                  className="v2-pill-btn primary"
                  onClick={handleSignInGoogle}
                  disabled={authBusy}
                >
                  <LogIn size={14} />
                  <span>Войти</span>
                </button>
              ))}
          </div>
        </header>

        <main className="v2-stage">
          {section === 'overview' && (
            <OverviewScreenV2
              allItems={allItems}
              inorganicItems={inorganicItems}
              completedOrganic={completed}
              completedInorganic={inorganicCompleted}
              recentOrganic={recentOrganic}
              recentInorganic={recentInorganic}
              isDark={isDark}
              adaptiveDark={adaptiveDark}
              useSvg={organicRenderMode === 'svg'}
              onSelectGalaxy={(galaxyId) => {
                setInorganicGalaxy(galaxyId);
                setSection('inorganic');
              }}
              onOpenInorganicChain={openInorganicChain}
              onGoSection={setSection}
              onRandomOrganic={handleSelectRandomOrganic}
              onRandomInorganic={handleSelectRandomInorganic}
              onOpenOrganicItem={openSynthesis}
              onOpenPeriodicTable={z=>{
                setPreviewZ(z);
                setSelectedRandomInorganicId(null);
                setSection('ptable');
              }}
              onInfoToast={showToast}
            />
          )}

          {section === 'organic' && (
            <CatalogScreenV2
              items={filteredCatalog}
              totalCount={allItems.length}
              query={query}
              filter={filter}
              sort={sort}
              onSort={setSort}
              publicationYears={publicationYears}
              years={years}
              onYears={setYears}
              stepCounts={stepCounts}
              stages={stages}
              onStages={setStages}
              studyFilter={organicStudyFilter}
              favorites={favorites}
              completed={completed}
              isDark={isDark}
              adaptiveDark={adaptiveDark}
              useSvg={organicRenderMode === 'svg'}
              selectedRandomPath={selectedRandomPath}
              randomScrollRequest={randomScrollReq}
              rxnChains={rxnChains}
              searchedReactions={organicSearchedRxns}
              onResetFilters={() => {
                setQuery('');
                setFilter('all');
                setOrganicStudyFilter('all');
                setSort('name_asc');
                resetRanges();
              }}
              onToggleFavorite={toggleFavorite}
              onToggleCompleted={toggleCompleted}
              onOpenItem={openSynthesis}
              onSelectRandom={handleSelectRandomOrganic}
            />
          )}

          {section === 'inorganic' && (
            <InorganicCatalogScreenV2
              items={inorganicItems}
              query={inorganicQuery}
              activeGalaxy={inorganicGalaxy}
              favorites={inorganicFavorites}
              completed={inorganicCompleted}
              isDark={isDark}
              viewMode="chains"
              expanded={false}
              selectedRandomId={selectedRandomInorganicId}
              randomScrollRequest={randomInorganicScrollReq}
              onExpandedChange={() => {}}
              onQueryChange={setInorganicQuery}
              onGalaxyChange={setInorganicGalaxy}
              onToggleFavorite={toggleInorganicFavorite}
              onToggleCompleted={toggleInorganicCompleted}
              onOpenChain={openInorganicChain}
            />
          )}

          {section === 'ptable' && (
            <InorganicCatalogScreenV2
              items={inorganicItems}
              query={inorganicQuery}
              activeGalaxy={inorganicGalaxy}
              favorites={inorganicFavorites}
              completed={inorganicCompleted}
              isDark={isDark}
              viewMode="interactive"
              expanded={ptableExpanded}
              previewZ={previewZ}
              selectedRandomId={selectedRandomInorganicId}
              randomScrollRequest={randomInorganicScrollReq}
              onExpandedChange={setPtableExpanded}
              onQueryChange={setInorganicQuery}
              onGalaxyChange={setInorganicGalaxy}
              onToggleFavorite={toggleInorganicFavorite}
              onToggleCompleted={toggleInorganicCompleted}
              onOpenChain={openInorganicChain}
            />
          )}

          {section === 'ranking' && isAdmin && authUser && (status==='ready' ?
            <Ranking key={authUser.uid} user={authUser} ready={rankReady} catalog={studyCatalog}/> :
            <p>{status==='error'?'Не удалось загрузить каталог':'Загружаем рейтинг…'}</p>)}
          {section === 'achievements' && (status==='ready' ?
            <ArchiveProgress key={authUser?.uid || 'guest'} user={authUser} signIn={handleSignInGoogle}>
              <Achievements practice={practice} catalog={studyCatalog} chains={chainTotals} open={setSection}/>
            </ArchiveProgress> : <p>{status==='error'?'Не удалось загрузить каталог':'Загружаем достижения…'}</p>)}
          {section === 'calendar' && <OlympiadCalendar isAdmin={isAdmin}/>}
          {section === 'lab' && <React.Suspense fallback={<p>Загружаем экспериментальный тур…</p>}>
            <Experiment solvedIds={practice.labs} ready={authReady} user={authUser} subscribe={()=>setSection('support')}/>
          </React.Suspense>}
          {section === 'archive' && <OlympiadArchive notify={showToast} user={authUser} signIn={handleSignInGoogle} />}
          {section === 'resources' && (
            <ResourcesScreen
              isAdmin={isAdmin}
              isFirebaseConfigured={isFirebaseConfigured}
              onShowMessage={showToast}
              hideToolbar
              externalQuery={resourcesQuery}
              onExternalQueryChange={setResourcesQuery}
              externalSubject={resourcesSubject}
              onExternalSubjectChange={setResourcesSubject}
              externalFormat={resourcesFormat}
              onExternalFormatChange={setResourcesFormat}
            />
          )}

          {section === 'stats' && (
            <VsoshStatsScreenV2
              preview={isAdmin && previewStats}
              onPreviewChange={isAdmin ? setPreviewStats : undefined}
              key={authUser?.uid||'guest'}
              user={authUser}
              ready={authReady}
              subscribe={()=>setSection('support')}
              searchQuery={statsQuery}
              onClearSearch={() => setStatsQuery('')}
              allItems={allItems}
              isDark={isDark}
              onOpenReactionInTest2={(reactionId) => {
                setActiveItem(null);
                setSeqStack([]);
                setSeqError(null);
                setQuery(reactionId);
                resetRanges();
                setFilter('all');
                setOrganicStudyFilter('all');
                setSection('organic');
              }}
            />
          )}

          {section === 'test2' && (
            <Test2ScreenV2
              isDark={isDark}
              selectedId={test2SelectedId}
              onSelectId={openTest2Item}
              onBack={handleBackFromTest2}
            />
          )}

          {section === 'collection' && (
            <CollectionScreenV2
              itemsByPath={itemsByPath}
              inorganicById={inorganicById}
              favorites={favorites}
              completed={completed}
              inorganicFavorites={inorganicFavorites}
              inorganicCompleted={inorganicCompleted}
              history={history}
              searchQuery={collectionQuery}
              isDark={isDark}
              adaptiveDark={adaptiveDark}
              useSvg={organicRenderMode === 'svg'}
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
            <SettingsContactsScreenV2
              chains={status==='ready'?chainTotals.organic+chainTotals.inorganic:undefined}
              streak={practice.loaded?practice.current:undefined}
              themeMode={themeMode}
              adaptiveDark={adaptiveDark}
              defaultViewMode={defaultViewMode}
              organicRenderMode={organicRenderMode}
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
              onOrganicRenderModeChange={handleOrganicRenderModeChange}
              onShowMessage={showToast}
            />
          )}

          {section === 'developments' && <Developments />}
          {section === 'support' && <SupportScreen user={authUser} signIn={handleSignInGoogle} busy={authBusy} />}
          {section === 'admin' && isAdmin && <AdminStatsScreen onShowMessage={showToast} study={authUser && status==='ready' ? {user:authUser,catalog:studyCatalog} : undefined} />}
        </main>

        {/* Mobile 5-Tab Bottom Dock */}
        <nav className="v2-mobile-dock" aria-label="Мобильная навигация">
          <button
            type="button"
            className={`v2-mobile-tab ${section === 'overview' ? 'active' : ''}`}
            onClick={() => setSection('overview')}
          >
            <Compass size={19} />
            <span>Главная</span>
          </button>
          <button
            type="button"
            className={`v2-mobile-tab ${section === 'organic' ? 'active' : ''}`}
            onClick={() => setSection('organic')}
          >
            <FlaskConical size={19} />
            <span>Органика</span>
          </button>
          <button
            type="button"
            className={`v2-mobile-tab ${section === 'inorganic' ? 'active' : ''}`}
            onClick={() => setSection('inorganic')}
          >
            <Atom size={19} />
            <span>Цепочки</span>
          </button>
          <button
            type="button"
            className={`v2-mobile-tab ${section === 'collection' ? 'active' : ''}`}
            onClick={() => setSection('collection')}
          >
            <Bookmark size={19} />
            <span>Коллекция</span>
          </button>
          <button
            type="button"
            className={`v2-mobile-tab ${isMoreSectionActive ? 'active' : ''}`}
            onClick={() => {
              setFilterPopoverOpen(false);
              setMobileMoreOpen(true);
            }}
          >
            <MoreHorizontal size={19} />
            <span>Ещё</span>
          </button>
        </nav>
      </div>

      {/* Mobile "More" Drawer Sheet */}
      {mobileMoreOpen && (
        <div className="sheet-backdrop" onClick={() => setMobileMoreOpen(false)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--v2-font-display)', fontSize: 16, fontWeight: 700 }}>
                Разделы и настройки
              </span>
              <button
                type="button"
                className="v2-icon-btn"
                aria-label="Закрыть меню"
                onClick={() => setMobileMoreOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                className={`v2-nav-item ${section === 'ptable' ? 'active' : ''}`}
                onClick={() => {
                  setSection('ptable');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <Grid3X3 size={17} />
                  <span>Таблица Менделеева</span>
                </span>
              </button>

              <button
                type="button"
                className={`v2-nav-item vsosh-nav ${section === 'stats' ? 'active' : ''}`}
                onClick={() => {
                  setSection('stats');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <BarChart3 size={17} />
                  <span>Статистика ВсОШ</span>
                </span><span className="vsosh-pro">PRO</span>
              </button>

              <button
                type="button"
                className={`v2-nav-item vsosh-nav ${section === 'lab' ? 'active' : ''}`}
                onClick={() => {setSection('lab');setMobileMoreOpen(false)}}
              >
                <span className="v2-nav-item-left">
                  <TestTubes size={17} />
                  <span>Экспериментальный тур</span>
                </span><span className="vsosh-pro">PRO</span>
              </button>

              <button
                type="button"
                className={`v2-nav-item ${section === 'resources' ? 'active' : ''}`}
                onClick={() => {
                  setSection('resources');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <BookOpen size={17} />
                  <span>Библиотека</span>
                </span>
              </button>

              <button
                type="button"
                className={`v2-nav-item ${section === 'archive' ? 'active' : ''}`}
                onClick={() => {
                  setSection('archive');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <Archive size={17} />
                  <span>Архив олимпиад</span>
                </span>
              </button>

              <button type="button"
                className={`v2-nav-item ${section === 'calendar' ? 'active' : ''}`}
                onClick={() => {
                  setSection('calendar');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <CalendarDays size={17} />
                  <span>Календарь олимпиад</span>
                </span>
              </button>

              <button
                type="button"
                className={`v2-nav-item ${section === 'test2' ? 'active' : ''}`}
                onClick={() => {
                  setSection('test2');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <FlaskConical size={17} />
                  <span>Тест 2</span>
                </span>
              </button>

              <button
                type="button"
                className={`v2-nav-item ${section === 'achievements' ? 'active' : ''}`}
                onClick={() => {
                  setSection('achievements');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <Trophy size={17} />
                  <span>Достижения</span>
                </span>
              </button>
              {isAdmin && (
              <button
                type="button"
                className={`v2-nav-item ${section === 'ranking' ? 'active' : ''}`}
                onClick={() => {
                  setSection('ranking');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <ListOrdered size={17} />
                  <span>Рейтинг</span>
                </span>
              </button>
              )}

              <button
                type="button"
                className={`v2-nav-item ${section === 'contacts' ? 'active' : ''}`}
                onClick={() => {
                  setSection('contacts');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <CircleUserRound size={17} />
                  <span>Профиль</span>
                </span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  className={`v2-nav-item ${section === 'admin' ? 'active' : ''}`}
                  onClick={() => {
                    setSection('admin');
                    setMobileMoreOpen(false);
                  }}
                >
                  <span className="v2-nav-item-left">
                    <ShieldCheck size={17} />
                    <span>Админ-панель</span>
                  </span>
                </button>
              )}
              <button
                type="button"
                className={`v2-nav-item ${section === 'developments' ? 'active' : ''}`}
                onClick={() => {
                  setSection('developments');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <Telescope size={17} />
                  <span>В разработке</span>
                </span>
              </button>
              <button
                type="button"
                className={`v2-nav-item ${section === 'support' ? 'active' : ''}`}
                onClick={() => {
                  setSection('support');
                  setMobileMoreOpen(false);
                }}
              >
                <span className="v2-nav-item-left">
                  <Heart size={17} />
                  <span>Поддержать проект</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Глобальный поиск */}
      {quickSearchOpen && (
        <div className="v2-cmd-backdrop" onClick={() => setQuickSearchOpen(false)}>
          <div className="v2-cmd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v2-cmd-input-row">
              <Search size={17} color="var(--v2-ink-muted)" />
              <input
                autoFocus
                type="text"
                value={quickSearchQuery}
                onChange={(e) => {
                  setQuickSearchQuery(e.target.value);
                  setCmdIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCmdIndex((i) =>
                      flatCmdEntries.length > 0 ? (i + 1) % flatCmdEntries.length : 0,
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCmdIndex((i) =>
                      flatCmdEntries.length > 0
                        ? (i - 1 + flatCmdEntries.length) % flatCmdEntries.length
                        : 0,
                    );
                  } else if (e.key === 'Enter' && flatCmdEntries[cmdIndex]) {
                    e.preventDefault();
                    const picked = flatCmdEntries[cmdIndex];
                    setQuickSearchOpen(false);
                    if (picked.kind === 'inorganic') openInorganicChain(picked.item.id);
                    else openSynthesis(picked.item);
                  }
                }}
                placeholder="Введите название молекулы, автора, лекарство или символ элемента…"
              />
              <button
                type="button"
                className="v2-icon-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => setQuickSearchOpen(false)}
                aria-label="Закрыть поиск"
              >
                <X size={15} />
              </button>
            </div>

            <div className="v2-cmd-list">
              {quickSearchResults.inorganic.length > 0 && (
                <>
                  <div className="v2-cmd-group-title">Неорганические элементы</div>
                  {quickSearchResults.inorganic.map((ch, idx) => (
                    <button
                      key={ch.id}
                      type="button"
                      className={`v2-cmd-row ${cmdIndex === idx ? 'selected' : ''}`}
                      onMouseEnter={() => setCmdIndex(idx)}
                      onClick={() => {
                        setQuickSearchOpen(false);
                        openInorganicChain(ch.id);
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="v2-stage-badge" style={{ minWidth: 36, justifyContent: 'center' }}>
                          {ch.element}
                        </span>
                        <span style={{ fontWeight: 600, color: 'var(--v2-ink)' }}>{ch.title}</span>
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--v2-ink-muted)', fontFamily: 'var(--v2-font-mono)' }}>
                        {ch.xCount} X
                      </span>
                    </button>
                  ))}
                </>
              )}

              {quickSearchResults.organic.length > 0 && (
                <>
                  <div className="v2-cmd-group-title">Органические синтезы</div>
                  {quickSearchResults.organic.map((it, oIdx) => {
                    const globalIdx = quickSearchResults.inorganic.length + oIdx;
                    return (
                      <button
                        key={it.path}
                        type="button"
                        className={`v2-cmd-row ${cmdIndex === globalIdx ? 'selected' : ''}`}
                        onMouseEnter={() => setCmdIndex(globalIdx)}
                        onClick={() => {
                          setQuickSearchOpen(false);
                          openSynthesis(it);
                        }}
                      >
                        <span style={{ fontWeight: 600, color: 'var(--v2-ink)', textAlign: 'left' }}>
                          {it.displayTitle}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            color: 'var(--v2-ink-muted)',
                            flexShrink: 0,
                          }}
                        >
                          {[it.author, it.year].filter(Boolean).join(' · ')}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}

              {flatCmdEntries.length === 0 && (
                <div style={{ padding: 28, textAlign: 'center', color: 'var(--v2-ink-muted)' }}>
                  По вашему запросу ничего не найдено
                </div>
              )}
            </div>

            <div className="v2-cmd-foot">
              <span>↑↓ для выбора · Enter открыть</span>
              <span>Esc закрыть</span>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="v2-toast">{toast}</div>}
    </div>
  );
};
