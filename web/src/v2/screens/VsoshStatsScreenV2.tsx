import type {User} from 'firebase/auth';
import {useMembership} from '../../Membership';
import {StatsPreview} from './StatsPreview';
import {isAdminUser} from '../../firebase';
import {fetchVsoshStats} from '../../data/traffic';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import type { CatalogItem } from '../../types/models';
import { openExternalUrl } from '../../utils/telegram';
import { SiteNamedStatsPanel } from './SiteNamedStatsPanel';
import {
  VsoshSectionsStatsPanel,
  type VsoshSectionKey,
  type VsoshSectionsPayload,
} from './VsoshSectionsStatsPanel';

interface ReactionDictEntry {
  canonical: string;
  ru: string;
  desc: string;
  url: string;
}

interface VsoshStepRecord {
  year: string;
  stage: string;
  grade: string;
  tour: string;
  task: string;
  step: string;
  reaction: string;
  explicit: boolean;
  confidence: string;
  comment: string;
  taskKey: string;
}

interface VsoshOrganicStatsPayload {
  sourceTitle: string;
  sourceUrl: string;
  updatedAt: string;
  years: string[];
  dictionary: Record<string, ReactionDictEntry>;
  steps: VsoshStepRecord[];
}

interface ReactionAggregate {
  canonical: string;
  ru: string;
  desc: string;
  url: string;
  totalSteps: number;
  uniqueTasks: number;
  finalCount: number;
  regionCount: number;
  explicitCount: number;
  gradeCounts: Record<string, number>;
  steps: VsoshStepRecord[];
}

type StageFilter = 'all' | 'Заключительный' | 'Региональный';
type GradeFilter = 'all' | '9' | '10' | '11' | '2 тур';
type RankMetric = 'steps' | 'tasks';
type TableSort = 'steps' | 'tasks' | 'final' | 'region' | 'name';

interface VsoshStatsScreenV2Props {
  user: User|null;
  preview: boolean;
  onPreviewChange?: (preview: boolean) => void;
  ready: boolean;
  subscribe: ()=>void;
  searchQuery?: string;
  onClearSearch?: () => void;
  allItems?: CatalogItem[];
  isDark?: boolean;
  onOpenReactionInTest2?: (reactionId: string) => void;
}

type StatsTab = 'organic' | 'inorganic' | 'physical' | 'biochemistry' | 'site';

interface VsoshOrganicSupplementPayload {
  updatedAt?: string;
  years?: string[];
  dictionary?: Record<string, ReactionDictEntry>;
  steps?: VsoshStepRecord[];
}

function mergeOrganicPayload(
  base: VsoshOrganicStatsPayload,
  supp: VsoshOrganicSupplementPayload | null,
): VsoshOrganicStatsPayload {
  if (!supp || (!supp.steps?.length && !supp.years?.length)) return base;
  const yearSet = new Set<string>([...(base.years || []), ...(supp.years || [])]);
  const years = [...yearSet].sort();
  const dictionary: Record<string, ReactionDictEntry> = { ...base.dictionary };
  for (const [k, v] of Object.entries(supp.dictionary || {})) {
    const existing = dictionary[k];
    if (!existing) {
      dictionary[k] = v;
    } else {
      dictionary[k] = {
        canonical: existing.canonical || v.canonical,
        ru: existing.ru || v.ru,
        desc: existing.desc || v.desc,
        url: existing.url || v.url,
      };
    }
  }
  const seen = new Set<string>();
  const steps: VsoshStepRecord[] = [];
  for (const st of [...(base.steps || []), ...(supp.steps || [])]) {
    const key = `${st.year}|${st.stage}|${st.grade}|${st.tour}|${st.task}|${st.step}|${st.reaction}`;
    if (seen.has(key)) continue;
    seen.add(key);
    steps.push(st);
  }
  return {
    ...base,
    years,
    dictionary,
    steps,
  };
}

const SECTION_HEADERS: Record<StatsTab, { title: string; subtitle: (years: string[]) => string }> = {
  organic: {
    title: 'Статистика ВсОШ · Органика',
    subtitle: (years) =>
      years.length > 0
        ? `Именные реакции в заданиях ${years[0]}–${years[years.length - 1]} · ${years.length} сезонов`
        : 'Именные реакции в заданиях ВсОШ',
  },
  inorganic: {
    title: 'Статистика ВсОШ · Неорганика',
    subtitle: () =>
      'Разгадываемые элементы и серии соединений · 2016-17–2025-26 (без закл. 2019-20)',
  },
  physical: {
    title: 'Статистика ВсОШ · Физхимия',
    subtitle: () =>
      'Темы физической химии, кристаллохимии и спектроскопии · 2016-17–2025-26',
  },
  biochemistry: {
    title: 'Статистика ВсОШ · Биохимия',
    subtitle: () =>
      'Темы биохимии и «Химии и жизни» · 2016-17–2025-26',
  },
  site: {
    title: 'Статистика CbyD · Именные реакции',
    subtitle: () =>
      'Покрытие и частота распознанных именных реакций по базе CbyD на видимых этапах синтезов',
  },
};



export function VsoshStatsScreenV2(props:VsoshStatsScreenV2Props){
  const status=useMembership();
  const {user,ready,subscribe}=props;
  const admin=isAdminUser(user);
  if(!ready||(!admin&&user&&(status?.uid!==user.uid||status.loading)))
    return <div className="center-screen" role="status">Проверяем доступ…</div>;
  if(!admin&&user&&status?.error)
    return <div className="center-screen" role="alert">Не удалось проверить подписку. Обновите страницу.</div>;
  if(!user||(!admin&&status?.label!=='Pro'&&status?.label!=='Pro+'))
    return <StatsPreview subscribe={subscribe}/>;
  return <Report {...props} user={user}/>;
}

const Report: React.FC<VsoshStatsScreenV2Props & {user:User}> = ({
  user, subscribe, preview, onPreviewChange,
  searchQuery = '',
  onClearSearch,
  allItems = [],
  isDark = false,
  onOpenReactionInTest2,
}) => {
  const [activeTab, setActiveTab] = useState<StatsTab>('organic');
  const [data, setData] = useState<VsoshOrganicStatsPayload | null>(null);
  const [sectionsData, setSectionsData] = useState<VsoshSectionsPayload | null>(null);
  const [sectionsLoading, setSectionsLoading] = useState(true);
  const [sectionsError, setSectionsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [metric, setMetric] = useState<RankMetric>('steps');
  const [tableSort, setTableSort] = useState<TableSort>('steps');
  const [expandedReaction, setExpandedReaction] = useState<string | null>(null);

  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setSectionsLoading(true);
    setError(null);
    setSectionsError(null);

    const suppPromise = fetch('./data/vsosh_organic_stats_supplement.json', { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<VsoshOrganicSupplementPayload>) : null))
      .catch(() => null);

    const sectionsPromise = fetch('./data/vsosh_sections_stats.json', { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<VsoshSectionsPayload>;
      })
      .then((json) => {
        if (!controller.signal.aborted) setSectionsData(json);
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setSectionsError('Не удалось загрузить статистику по разделам ВсОШ.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSectionsLoading(false);
      });

    Promise.all([fetchVsoshStats(user, controller.signal), suppPromise])
      .then(([baseJson, suppJson]) => {
        if (!controller.signal.aborted) {
          setData(mergeOrganicPayload(baseJson as VsoshOrganicStatsPayload, suppJson));
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(
            err?.message === 'blocked'
              ? 'blocked'
              : 'Не удалось загрузить статистику ВсОШ. Попробуйте ещё раз.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    void sectionsPromise;
    return () => controller.abort();
  }, [user]);

  const filteredSteps = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.steps.filter((st) => {
      if (st.reaction === 'Williamson Ether Synthesis') return false;
      if (stageFilter !== 'all' && st.stage !== stageFilter) return false;
      if (gradeFilter !== 'all' && st.grade !== gradeFilter) return false;
      if (yearFilter !== 'all' && st.year !== yearFilter) return false;
      if (!q) return true;
      const dict = data.dictionary[st.reaction];
      return (
        st.reaction.toLowerCase().includes(q) ||
        (dict?.ru.toLowerCase().includes(q) ?? false) ||
        st.comment.toLowerCase().includes(q) ||
        st.task.toLowerCase().includes(q) ||
        st.year.toLowerCase().includes(q)
      );
    });
  }, [data, stageFilter, gradeFilter, yearFilter, searchQuery]);

  const summary = useMemo(() => {
    const taskSet = new Set<string>();
    const rxSet = new Set<string>();
    let finalCount = 0;
    let regionCount = 0;
    let explicitCount = 0;

    for (const st of filteredSteps) {
      taskSet.add(st.taskKey);
      rxSet.add(st.reaction);
      if (st.stage === 'Заключительный') finalCount++;
      else if (st.stage === 'Региональный') regionCount++;
      if (st.explicit) explicitCount++;
    }

    const explicitPct =
      filteredSteps.length > 0 ? Math.round((explicitCount / filteredSteps.length) * 100) : 0;

    return {
      totalSteps: filteredSteps.length,
      uniqueTasks: taskSet.size,
      uniqueReactions: rxSet.size,
      finalCount,
      regionCount,
      explicitPct,
    };
  }, [filteredSteps]);

  const aggregates = useMemo<ReactionAggregate[]>(() => {
    if (!data) return [];
    const byRx = new Map<
      string,
      {
        steps: VsoshStepRecord[];
        tasks: Set<string>;
        finalCount: number;
        regionCount: number;
        explicitCount: number;
        gradeCounts: Record<string, number>;
      }
    >();

    for (const st of filteredSteps) {
      let entry = byRx.get(st.reaction);
      if (!entry) {
        entry = {
          steps: [],
          tasks: new Set(),
          finalCount: 0,
          regionCount: 0,
          explicitCount: 0,
          gradeCounts: {},
        };
        byRx.set(st.reaction, entry);
      }
      entry.steps.push(st);
      entry.tasks.add(st.taskKey);
      if (st.stage === 'Заключительный') entry.finalCount++;
      else if (st.stage === 'Региональный') entry.regionCount++;
      if (st.explicit) entry.explicitCount++;
      entry.gradeCounts[st.grade] = (entry.gradeCounts[st.grade] ?? 0) + 1;
    }

    const list: ReactionAggregate[] = [];
    for (const [canonical, entry] of byRx.entries()) {
      const dict = data.dictionary[canonical];
      list.push({
        canonical,
        ru: dict?.ru || '',
        desc: dict?.desc || '',
        url: dict?.url || '',
        totalSteps: entry.steps.length,
        uniqueTasks: entry.tasks.size,
        finalCount: entry.finalCount,
        regionCount: entry.regionCount,
        explicitCount: entry.explicitCount,
        gradeCounts: entry.gradeCounts,
        steps: entry.steps,
      });
    }
    return list;
  }, [data, filteredSteps]);

  const topReactions = useMemo(() => {
    const copy = [...aggregates];
    if (metric === 'tasks') {
      copy.sort((a, b) => b.uniqueTasks - a.uniqueTasks || b.totalSteps - a.totalSteps);
    } else {
      copy.sort((a, b) => b.totalSteps - a.totalSteps || b.uniqueTasks - a.uniqueTasks);
    }
    return copy.slice(0, 15);
  }, [aggregates, metric]);

  const topMaxVal = useMemo(() => {
    if (topReactions.length === 0) return 1;
    return Math.max(
      1,
      ...topReactions.map((r) => (metric === 'tasks' ? r.uniqueTasks : r.totalSteps)),
    );
  }, [topReactions, metric]);

  const sortedTable = useMemo(() => {
    const copy = [...aggregates];
    copy.sort((a, b) => {
      switch (tableSort) {
        case 'tasks':
          return b.uniqueTasks - a.uniqueTasks || b.totalSteps - a.totalSteps;
        case 'final':
          return b.finalCount - a.finalCount || b.totalSteps - a.totalSteps;
        case 'region':
          return b.regionCount - a.regionCount || b.totalSteps - a.totalSteps;
        case 'name':
          return (a.ru || a.canonical).localeCompare(b.ru || b.canonical, 'ru');
        case 'steps':
        default:
          return b.totalSteps - a.totalSteps || b.uniqueTasks - a.uniqueTasks;
      }
    });
    return copy;
  }, [aggregates, tableSort]);

  const yearBars = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    // Keep all years visible even when one year is clicked so user can toggle between years
    const baseSteps = data.steps.filter((st) => {
      if (st.reaction === 'Williamson Ether Synthesis') return false;
      if (stageFilter !== 'all' && st.stage !== stageFilter) return false;
      if (gradeFilter !== 'all' && st.grade !== gradeFilter) return false;
      if (!q) return true;
      const dict = data.dictionary[st.reaction];
      return (
        st.reaction.toLowerCase().includes(q) ||
        (dict?.ru.toLowerCase().includes(q) ?? false) ||
        st.comment.toLowerCase().includes(q) ||
        st.task.toLowerCase().includes(q) ||
        st.year.toLowerCase().includes(q)
      );
    });

    const map = new Map<string, { finalCount: number; regionCount: number; total: number }>();
    for (const y of data.years) {
      map.set(y, { finalCount: 0, regionCount: 0, total: 0 });
    }
    for (const st of baseSteps) {
      const b = map.get(st.year) ?? { finalCount: 0, regionCount: 0, total: 0 };
      b.total++;
      if (st.stage === 'Заключительный') b.finalCount++;
      else if (st.stage === 'Региональный') b.regionCount++;
      map.set(st.year, b);
    }
    return data.years.map((y) => ({
      year: y,
      short: y.slice(2),
      ...(map.get(y) ?? { finalCount: 0, regionCount: 0, total: 0 }),
    }));
  }, [data, stageFilter, gradeFilter, searchQuery]);

  const maxYearVal = useMemo(() => Math.max(1, ...yearBars.map((b) => b.total)), [yearBars]);

  const gradeBreakdown = useMemo(() => {
    const counts: Record<string, number> = { '2 тур': 0, '11': 0, '10': 0, '9': 0 };
    for (const st of filteredSteps) {
      if (st.grade in counts) counts[st.grade]++;
    }
    const total = Math.max(1, filteredSteps.length);
    return [
      { key: '2 тур', label: '2 тур', count: counts['2 тур'], pct: (counts['2 тур'] / total) * 100, color: 'var(--v2-btn-primary-bg)' },
      { key: '11', label: '11 класс', count: counts['11'], pct: (counts['11'] / total) * 100, color: 'var(--v2-teal)' },
      { key: '10', label: '10 класс', count: counts['10'], pct: (counts['10'] / total) * 100, color: 'var(--v2-amber)' },
      { key: '9', label: '9 класс', count: counts['9'], pct: (counts['9'] / total) * 100, color: 'var(--v2-ink-muted)' },
    ];
  }, [filteredSteps]);

  const hasActiveFilters =
    stageFilter !== 'all' ||
    gradeFilter !== 'all' ||
    yearFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const resetAllFilters = () => {
    setStageFilter('all');
    setGradeFilter('all');
    setYearFilter('all');
    onClearSearch?.();
  };

  const vsoshCountsByName = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!data) return counts;
    for (const st of data.steps) {
      counts[st.reaction] = (counts[st.reaction] ?? 0) + 1;
    }
    return counts;
  }, [data]);

  const focusReactionInTable = (canonical: string) => {
    setExpandedReaction((cur) => (cur === canonical ? null : canonical));
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(canonical);
      el?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    });
  };

  if (preview && onPreviewChange && isAdminUser(user)) {
    return <StatsPreview subscribe={subscribe} onReturn={() => onPreviewChange(false)} />;
  }

  const maxTableSteps = Math.max(1, sortedTable[0]?.totalSteps ?? 1);
  const headerMeta = SECTION_HEADERS[activeTab];
  const isSectionTab =
    activeTab === 'inorganic' || activeTab === 'physical' || activeTab === 'biochemistry';

  return (
    <div className="v2-scroll">
      <div className="v2-container">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">{headerMeta.title}</h1>
            <div className="v2-page-subtitle">{headerMeta.subtitle(data?.years ?? [])}</div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="v2-segmented" role="tablist" aria-label="Раздел статистики">
              {(
                [
                  ['organic', 'Органика'],
                  ['inorganic', 'Неорганика'],
                  ['physical', 'Физхимия'],
                  ['biochemistry', 'Биохимия'],
                  ['site', 'CbyD'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  className={`v2-seg-item ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>
            {onPreviewChange && isAdminUser(user) && (
              <button type="button" className="v2-btn" onClick={() => onPreviewChange(true)}>
                <Eye size={16} aria-hidden="true" /> Превью без подписки
              </button>
            )}
            {activeTab === 'organic' && hasActiveFilters && (
              <button type="button" className="v2-pill-btn" onClick={resetAllFilters}>
                Сбросить фильтры
              </button>
            )}
            {activeTab === 'organic' && data?.sourceUrl && (
              <button
                type="button"
                className="v2-pill-btn"
                onClick={() => openExternalUrl(data.sourceUrl)}
              >
                <span>Google Таблица</span>
                <ExternalLink size={13} />
              </button>
            )}
          </div>
        </div>

        {activeTab === 'site' ? (
          <SiteNamedStatsPanel
            allItems={allItems}
            isDark={isDark}
            searchQuery={searchQuery}
            vsoshCountsByName={vsoshCountsByName}
            onClearSearch={onClearSearch}
            onOpenReactionInTest2={onOpenReactionInTest2}
          />
        ) : isSectionTab ? (
          <VsoshSectionsStatsPanel
            section={activeTab as VsoshSectionKey}
            data={sectionsData}
            loading={sectionsLoading}
            error={sectionsError}
            searchQuery={searchQuery}
            onClearSearch={onClearSearch}
          />
        ) : loading ? (
          <div className="center-screen" style={{ minHeight: '45dvh' }}>
            <div className="spinner" />
            <div style={{ fontSize: 14, color: 'var(--v2-ink-muted)' }}>
              Загрузка статистики ВсОШ…
            </div>
          </div>
        ) : error === 'blocked' ? (
          <div className="center-screen" style={{ minHeight: '45dvh', maxWidth: 520, margin: '0 auto', textAlign: 'center', gap: 8 }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Сервер отчёта отклонил доступ к разделу «Органика»</div>
            <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)', lineHeight: 1.5 }}>
              Подписка подтверждена в браузере, но внешний сервер статистики вернул 401/403.
              Попробуйте обновить страницу или перезайти в аккаунт. Если ошибка повторяется,
              проверьте права доступа для Pro/Pro+ на сервере отчётов.
              Вкладки «Неорганика», «Физхимия», «Биохимия» и «CbyD» уже доступны.
            </div>
          </div>
        ) : error || !data ? (
          <div className="center-screen" style={{ minHeight: '45dvh' }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Не удалось загрузить статистику</div>
            <div style={{ fontSize: 13.5, color: 'var(--v2-error)' }}>{error || 'Данные не найдены'}</div>
          </div>
        ) : (
        <>

        {/* 4-cell Flat Summary Bar */}
        <div className="v2-stats-summary-bar">
          <div className="v2-stats-cell">
            <span className="v2-stats-lbl">Стадий в выборке</span>
            <span className="v2-stats-num">{summary.totalSteps}</span>
            <span className="v2-stats-sub">{summary.explicitPct}% явно указаны в условии</span>
          </div>
          <div className="v2-stats-cell">
            <span className="v2-stats-lbl">Уникальных задач</span>
            <span className="v2-stats-num">{summary.uniqueTasks}</span>
            <span className="v2-stats-sub">за {data.years.length} олимпиадных сезонов</span>
          </div>
          <div className="v2-stats-cell">
            <span className="v2-stats-lbl">Именных реакций</span>
            <span className="v2-stats-num">{summary.uniqueReactions}</span>
            <span className="v2-stats-sub">канонических типов</span>
          </div>
          <div className="v2-stats-cell">
            <span className="v2-stats-lbl">Закл. / Регион</span>
            <span className="v2-stats-num">
              {summary.finalCount} <span style={{ color: 'var(--v2-ink-muted)', fontWeight: 500 }}>/</span> {summary.regionCount}
            </span>
            <span className="v2-stats-sub">стадий по этапам</span>
          </div>
        </div>

        {/* Interactive Filter Controls */}
        <div className="v2-stats-filters">
          <div className="v2-segmented" aria-label="Фильтр по этапу">
            {(
              [
                ['all', 'Все этапы'],
                ['Заключительный', 'Заключительный'],
                ['Региональный', 'Региональный'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`v2-seg-item ${stageFilter === val ? 'active' : ''}`}
                onClick={() => setStageFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="v2-segmented" aria-label="Фильтр по классу или туру">
            {(
              [
                ['all', 'Все классы'],
                ['2 тур', '2 тур'],
                ['11', '11 кл.'],
                ['10', '10 кл.'],
                ['9', '9 кл.'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`v2-seg-item ${gradeFilter === val ? 'active' : ''}`}
                onClick={() => setGradeFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>

          {yearFilter !== 'all' && (
            <button
              type="button"
              className="v2-chip active"
              onClick={() => setYearFilter('all')}
              title="Нажмите, чтобы сбросить фильтр по сезону"
            >
              Сезон: {yearFilter} ×
            </button>
          )}
        </div>

        {/* Charts Row */}
        <div className="v2-stats-charts-grid">
          {/* Top-15 Reactions Horizontal Stacked Bar Chart */}
          <div className="v2-card">
            <div className="v2-card-head">
              <div>
                <h2 className="v2-card-title">Топ-15 именных реакций</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div className="v2-stats-legend">
                  <span className="v2-stats-legend-item">
                    <span className="v2-stats-swatch" style={{ background: 'var(--v2-btn-primary-bg)' }} />
                    Закл.
                  </span>
                  <span className="v2-stats-legend-item">
                    <span className="v2-stats-swatch" style={{ background: 'var(--v2-teal)' }} />
                    Рег.
                  </span>
                </div>
                <div className="v2-segmented">
                  <button
                    type="button"
                    className={`v2-seg-item ${metric === 'steps' ? 'active' : ''}`}
                    style={{ height: 24, fontSize: 11.5 }}
                    onClick={() => setMetric('steps')}
                  >
                    Стадии
                  </button>
                  <button
                    type="button"
                    className={`v2-seg-item ${metric === 'tasks' ? 'active' : ''}`}
                    style={{ height: 24, fontSize: 11.5 }}
                    onClick={() => setMetric('tasks')}
                  >
                    Задачи
                  </button>
                </div>
              </div>
            </div>

            <div className="v2-card-body">
              {topReactions.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--v2-ink-muted)' }}>
                  Нет данных по выбранным фильтрам
                </div>
              ) : (
                <div className="v2-bar-list">
                  {topReactions.map((rx) => {
                    const total = metric === 'tasks' ? rx.uniqueTasks : rx.totalSteps;
                    const barPct = (total / topMaxVal) * 100;
                    const splitSum = Math.max(1, rx.finalCount + rx.regionCount);
                    const finalShare = (rx.finalCount / splitSum) * barPct;
                    const regionShare = (rx.regionCount / splitSum) * barPct;
                    const label = rx.ru || rx.canonical;
                    return (
                      <button
                        key={rx.canonical}
                        type="button"
                        className={`v2-bar-row ${expandedReaction === rx.canonical ? 'active' : ''}`}
                        onClick={() => focusReactionInTable(rx.canonical)}
                        title={`${label} (${rx.canonical}): ${rx.totalSteps} стадий, ${rx.uniqueTasks} задач`}
                      >
                        <span className="v2-bar-name">{label}</span>
                        <span className="v2-bar-track">
                          {finalShare > 0 && (
                            <span className="v2-bar-seg-final" style={{ width: `${finalShare}%` }} />
                          )}
                          {regionShare > 0 && (
                            <span className="v2-bar-seg-region" style={{ width: `${regionShare}%` }} />
                          )}
                        </span>
                        <span className="v2-bar-val">{total}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Season Distribution + Grade Breakdown */}
          <div className="v2-card">
            <div className="v2-card-head">
              <h2 className="v2-card-title">По сезонам и классам</h2>
              <span style={{ fontSize: 11.5, color: 'var(--v2-ink-muted)' }}>
                Нажмите столбец для фильтра
              </span>
            </div>

            <div className="v2-card-body" style={{ justifyContent: 'space-between', flex: 1 }}>
              <div className="v2-year-chart" aria-label="Распределение стадий по учебным годам">
                {yearBars.map((yb) => {
                  const totalH = yb.total > 0 ? Math.max(6, Math.round((yb.total / maxYearVal) * 124)) : 0;
                  const finalH = yb.total > 0 ? Math.round((yb.finalCount / yb.total) * totalH) : 0;
                  const regionH = Math.max(0, totalH - finalH);
                  const isActive = yearFilter === yb.year;

                  return (
                    <button
                      key={yb.year}
                      type="button"
                      className={`v2-year-col ${isActive ? 'active' : ''}`}
                      onClick={() => setYearFilter((cur) => (cur === yb.year ? 'all' : yb.year))}
                      title={`${yb.year}: ${yb.total} стадий (Закл: ${yb.finalCount}, Рег: ${yb.regionCount})`}
                    >
                      <span className="v2-year-val">{yb.total || ''}</span>
                      <div className="v2-year-stack" style={{ height: totalH }}>
                        {finalH > 0 && (
                          <div style={{ height: finalH, background: 'var(--v2-btn-primary-bg)' }} />
                        )}
                        {regionH > 0 && (
                          <div style={{ height: regionH, background: 'var(--v2-teal)' }} />
                        )}
                      </div>
                      <span className="v2-year-lbl">{yb.short}</span>
                    </button>
                  );
                })}
              </div>

              <div className="v2-grade-breakdown">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600 }}>
                  <span>Доли по классам и турам</span>
                  <span className="mono" style={{ color: 'var(--v2-ink-muted)' }}>
                    {filteredSteps.length}
                  </span>
                </div>
                <div className="v2-grade-track">
                  {gradeBreakdown.map(
                    (g) =>
                      g.count > 0 && (
                        <div
                          key={g.key}
                          style={{ width: `${g.pct}%`, background: g.color }}
                          title={`${g.label}: ${g.count}`}
                        />
                      ),
                  )}
                </div>
                <div className="v2-grade-legend">
                  {gradeBreakdown.map((g) => (
                    <span key={g.key} className="v2-stats-legend-item">
                      <span className="v2-stats-swatch" style={{ background: g.color }} />
                      <span>
                        {g.label}: <strong className="mono">{g.count}</strong>
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full Expandable Reactions Registry Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>
              Все реакции ({sortedTable.length})
            </div>

            <div className="v2-segmented">
              {(
                [
                  ['steps', 'По стадиям'],
                  ['tasks', 'По задачам'],
                  ['final', 'Закл.'],
                  ['region', 'Регион'],
                  ['name', 'А → Я'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`v2-seg-item ${tableSort === val ? 'active' : ''}`}
                  style={{ height: 26, fontSize: 12 }}
                  onClick={() => setTableSort(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {sortedTable.length === 0 ? (
            <div className="v2-card" style={{ padding: 36, textAlign: 'center', color: 'var(--v2-ink-muted)' }}>
              По текущему запросу и фильтрам реакции не найдены
            </div>
          ) : (
            <div className="v2-stats-table-wrap">
              <div className="v2-stats-table-head">
                <div>#</div>
                <div>Реакция</div>
                <div>Стадий</div>
                <div>Задач</div>
                <div>Закл / Рег</div>
                <div>Классы</div>
                <div />
              </div>

              {sortedTable.map((rx, idx) => {
                const isExpanded = expandedReaction === rx.canonical;
                const barW = Math.max(4, Math.round((rx.totalSteps / maxTableSteps) * 100));
                const gradeSummary = Object.entries(rx.gradeCounts)
                  .sort((a, b) => b[1] - a[1])
                  .map(([g, c]) => `${g}: ${c}`)
                  .slice(0, 3)
                  .join(' · ');

                return (
                  <div
                    key={rx.canonical}
                    ref={(el) => {
                      if (el) rowRefs.current.set(rx.canonical, el);
                      else rowRefs.current.delete(rx.canonical);
                    }}
                    className="v2-stats-row-wrap"
                  >
                    <button
                      type="button"
                      className="v2-stats-row"
                      onClick={() =>
                        setExpandedReaction((cur) => (cur === rx.canonical ? null : rx.canonical))
                      }
                      aria-expanded={isExpanded}
                    >
                      <span className="mono" style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                        {idx + 1}
                      </span>

                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 600,
                            color: 'var(--v2-ink)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {rx.ru || rx.canonical}
                        </div>
                        {rx.ru && (
                          <div
                            style={{
                              fontSize: 11.5,
                              color: 'var(--v2-ink-muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {rx.canonical}
                          </div>
                        )}
                      </div>

                      <div className="v2-stats-col-hide-sm" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="mono" style={{ fontSize: 12.5, fontWeight: 700, minWidth: 24 }}>
                          {rx.totalSteps}
                        </span>
                        <div
                          style={{
                            flex: 1,
                            height: 6,
                            borderRadius: 3,
                            background: 'var(--v2-surface-2)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${barW}%`,
                              height: '100%',
                              background: 'var(--v2-btn-primary-bg)',
                            }}
                          />
                        </div>
                      </div>

                      <span className="mono v2-stats-col-hide-sm" style={{ fontSize: 12.5, color: 'var(--v2-ink-2)' }}>
                        {rx.uniqueTasks}
                      </span>

                      <span className="mono v2-stats-col-hide-sm" style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                        {rx.finalCount} / {rx.regionCount}
                      </span>

                      <span
                        className="v2-stats-col-hide-sm"
                        style={{
                          fontSize: 11.5,
                          color: 'var(--v2-ink-muted)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {gradeSummary}
                      </span>

                      <span style={{ display: 'inline-flex', justifyContent: 'flex-end', color: 'var(--v2-ink-muted)' }}>
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="v2-stats-row-detail">
                        {(rx.desc || rx.url) && (
                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                            {rx.desc && (
                              <div style={{ fontSize: 12.5, color: 'var(--v2-ink-2)', lineHeight: 1.5, flex: '1 1 320px' }}>
                                {rx.desc}
                              </div>
                            )}
                            {rx.url && (
                              <button
                                type="button"
                                className="v2-pill-btn"
                                style={{ height: 30, fontSize: 12 }}
                                onClick={() => openExternalUrl(rx.url)}
                              >
                                <span>Механизм реакции</span>
                                <ExternalLink size={12} />
                              </button>
                            )}
                          </div>
                        )}

                        <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--v2-ink-muted)' }}>
                          Встречаемость в задачах ({rx.steps.length}):
                        </div>

                        <div className="v2-occ-list">
                          {rx.steps.map((st, sIdx) => (
                            <div key={`${st.taskKey}-${st.step}-${sIdx}`} className="v2-occ-item">
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                <span className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--v2-ink)' }}>
                                  {st.year} · {st.stage} · {st.grade === '2 тур' ? '2 тур' : `${st.grade} кл.`} · Задача {st.task}
                                  {st.step ? ` · ${st.step}` : ''}
                                </span>
                                <span
                                  style={{
                                    fontSize: 11,
                                    color: st.explicit ? 'var(--v2-teal)' : 'var(--v2-ink-muted)',
                                    fontWeight: 500,
                                  }}
                                >
                                  {st.explicit ? 'явно в тексте' : 'по условиям'}
                                </span>
                              </div>
                              {st.comment && (
                                <div style={{ fontSize: 12, color: 'var(--v2-ink-muted)', lineHeight: 1.4 }}>
                                  {st.comment}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
};
