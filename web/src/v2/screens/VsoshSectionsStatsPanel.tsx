import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export type VsoshSectionKey = 'inorganic' | 'physical' | 'biochemistry';

export interface VsoshSectionTaskDist {
  section: VsoshSectionKey;
  code: string;
  name: string;
  percent: number;
  within_section_percent: number;
  points?: number;
}

export interface VsoshSectionTask {
  id: string;
  year: string;
  stage: 'Заключительный' | 'Региональный' | string;
  grade: number | null;
  tour: number;
  task: string;
  source: string;
  pages: [number, number];
  focus?: string;
  max_points: number;
  method: 'single' | 'rubric' | 'estimated' | string;
  sections: Partial<Record<VsoshSectionKey, number>>;
  distribution: VsoshSectionTaskDist[];
  points_counted?: number;
  allocation_note?: string;
}

export interface VsoshSectionsPayload {
  schema_version: number;
  scope: string;
  notes: string[];
  summary: {
    tasks: number;
    mixed: number;
    sections: Record<VsoshSectionKey, { tasks: number; equivalent_tasks: number }>;
    methods: Record<string, number>;
    by_stage_year: Array<{
      year: string;
      stage: string;
      tasks: number;
      mixed: number;
      sections: Record<VsoshSectionKey, { tasks: number; equivalent_tasks: number }>;
    }>;
    ranking: Record<
      VsoshSectionKey,
      Array<{ code: string; name: string; tasks: number; equivalent_tasks: number }>
    >;
  };
  tasks: VsoshSectionTask[];
}

interface ItemOccurrence {
  task: VsoshSectionTask;
  percent: number;
  withinSectionPercent: number;
  gradeLabel: string;
}

interface SectionAggregate {
  code: string;
  name: string;
  atomicNumber: number | null;
  totalEq: number;
  uniqueTasks: number;
  finalEq: number;
  regionEq: number;
  finalTasks: number;
  regionTasks: number;
  gradeCounts: Record<string, number>;
  occurrences: ItemOccurrence[];
}

type StageFilter = 'all' | 'Заключительный' | 'Региональный';
type GradeFilter = 'all' | '9' | '10' | '11' | '2 тур';
type SectionMetric = 'eq' | 'tasks';
type TableSort = 'eq' | 'tasks' | 'final' | 'region' | 'name' | 'atomic';

const YEARS_ORDER = [
  '2016-17',
  '2017-18',
  '2018-19',
  '2019-20',
  '2020-21',
  '2021-22',
  '2022-23',
  '2023-24',
  '2024-25',
  '2025-26',
];

const METHOD_LABEL: Record<string, string> = {
  single: 'одна тема',
  rubric: 'критерии',
  estimated: 'оценка',
};

const SECTION_META: Record<
  VsoshSectionKey,
  { itemNounPlural: string; topTitle: string; emptyText: string }
> = {
  inorganic: {
    itemNounPlural: 'Элементов в выборке',
    topTitle: 'Топ-15 элементов',
    emptyText: 'Элементы по выбранным фильтрам не найдены',
  },
  physical: {
    itemNounPlural: 'Тем в выборке',
    topTitle: 'Топ-15 тем физхимии',
    emptyText: 'Темы по выбранным фильтрам не найдены',
  },
  biochemistry: {
    itemNounPlural: 'Тем в выборке',
    topTitle: 'Топ-15 тем биохимии',
    emptyText: 'Темы по выбранным фильтрам не найдены',
  },
};

// Standard IUPAC 18-column layout: [atomicNumber, symbol, row(1..9), col(1..18)]
// Rows 8 and 9 are lanthanides (57-71) and actinides (89-103) placed in cols 4..18
export const PT_CELLS: Array<[number, string, number, number]> = [
  [1, 'H', 1, 1], [2, 'He', 1, 18],
  [3, 'Li', 2, 1], [4, 'Be', 2, 2], [5, 'B', 2, 13], [6, 'C', 2, 14], [7, 'N', 2, 15], [8, 'O', 2, 16], [9, 'F', 2, 17], [10, 'Ne', 2, 18],
  [11, 'Na', 3, 1], [12, 'Mg', 3, 2], [13, 'Al', 3, 13], [14, 'Si', 3, 14], [15, 'P', 3, 15], [16, 'S', 3, 16], [17, 'Cl', 3, 17], [18, 'Ar', 3, 18],
  [19, 'K', 4, 1], [20, 'Ca', 4, 2], [21, 'Sc', 4, 3], [22, 'Ti', 4, 4], [23, 'V', 4, 5], [24, 'Cr', 4, 6], [25, 'Mn', 4, 7], [26, 'Fe', 4, 8], [27, 'Co', 4, 9],
  [28, 'Ni', 4, 10], [29, 'Cu', 4, 11], [30, 'Zn', 4, 12], [31, 'Ga', 4, 13], [32, 'Ge', 4, 14], [33, 'As', 4, 15], [34, 'Se', 4, 16], [35, 'Br', 4, 17], [36, 'Kr', 4, 18],
  [37, 'Rb', 5, 1], [38, 'Sr', 5, 2], [39, 'Y', 5, 3], [40, 'Zr', 5, 4], [41, 'Nb', 5, 5], [42, 'Mo', 5, 6], [43, 'Tc', 5, 7], [44, 'Ru', 5, 8], [45, 'Rh', 5, 9],
  [46, 'Pd', 5, 10], [47, 'Ag', 5, 11], [48, 'Cd', 5, 12], [49, 'In', 5, 13], [50, 'Sn', 5, 14], [51, 'Sb', 5, 15], [52, 'Te', 5, 16], [53, 'I', 5, 17], [54, 'Xe', 5, 18],
  [55, 'Cs', 6, 1], [56, 'Ba', 6, 2], [72, 'Hf', 6, 4], [73, 'Ta', 6, 5], [74, 'W', 6, 6], [75, 'Re', 6, 7], [76, 'Os', 6, 8], [77, 'Ir', 6, 9],
  [78, 'Pt', 6, 10], [79, 'Au', 6, 11], [80, 'Hg', 6, 12], [81, 'Tl', 6, 13], [82, 'Pb', 6, 14], [83, 'Bi', 6, 15], [84, 'Po', 6, 16], [85, 'At', 6, 17], [86, 'Rn', 6, 18],
  [87, 'Fr', 7, 1], [88, 'Ra', 7, 2], [104, 'Rf', 7, 4], [105, 'Db', 7, 5], [106, 'Sg', 7, 6], [107, 'Bh', 7, 7], [108, 'Hs', 7, 8], [109, 'Mt', 7, 9],
  [110, 'Ds', 7, 10], [111, 'Rg', 7, 11], [112, 'Cn', 7, 12], [113, 'Nh', 7, 13], [114, 'Fl', 7, 14], [115, 'Mc', 7, 15], [116, 'Lv', 7, 16], [117, 'Ts', 7, 17], [118, 'Og', 7, 18],
  [57, 'La', 8, 4], [58, 'Ce', 8, 5], [59, 'Pr', 8, 6], [60, 'Nd', 8, 7], [61, 'Pm', 8, 8], [62, 'Sm', 8, 9], [63, 'Eu', 8, 10], [64, 'Gd', 8, 11],
  [65, 'Tb', 8, 12], [66, 'Dy', 8, 13], [67, 'Ho', 8, 14], [68, 'Er', 8, 15], [69, 'Tm', 8, 16], [70, 'Yb', 8, 17], [71, 'Lu', 8, 18],
  [89, 'Ac', 9, 4], [90, 'Th', 9, 5], [91, 'Pa', 9, 6], [92, 'U', 9, 7], [93, 'Np', 9, 8], [94, 'Pu', 9, 9], [95, 'Am', 9, 10], [96, 'Cm', 9, 11],
  [97, 'Bk', 9, 12], [98, 'Cf', 9, 13], [99, 'Es', 9, 14], [100, 'Fm', 9, 15], [101, 'Md', 9, 16], [102, 'No', 9, 17], [103, 'Lr', 9, 18],
];

const ATOMIC_BY_SYMBOL: Record<string, number> = Object.fromEntries(
  PT_CELLS.map(([z, sym]) => [sym, z]),
);

function taskGradeLabel(t: VsoshSectionTask): string {
  if (t.tour === 2 || t.grade === null) return '2 тур';
  return String(t.grade);
}

function fmtEq(v: number): string {
  return v >= 100 ? v.toFixed(0) : v.toFixed(1);
}

function heatLevel(val: number, maxVal: number): number {
  if (val <= 0 || maxVal <= 0) return 0;
  const r = val / maxVal;
  if (r < 0.08) return 1;
  if (r < 0.2) return 2;
  if (r < 0.42) return 3;
  if (r < 0.72) return 4;
  return 5;
}

interface VsoshSectionsStatsPanelProps {
  section: VsoshSectionKey;
  data: VsoshSectionsPayload | null;
  loading?: boolean;
  error?: string | null;
  searchQuery?: string;
  onClearSearch?: () => void;
}

export const VsoshSectionsStatsPanel: React.FC<VsoshSectionsStatsPanelProps> = ({
  section,
  data,
  loading = false,
  error = null,
  searchQuery = '',
  onClearSearch,
}) => {
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [metric, setMetric] = useState<SectionMetric>('eq');
  const [tableSort, setTableSort] = useState<TableSort>('eq');
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const meta = SECTION_META[section];

  const matchingTasks = useMemo(() => {
    if (!data) return [];
    return data.tasks.filter((t) => {
      if (stageFilter !== 'all' && t.stage !== stageFilter) return false;
      const g = taskGradeLabel(t);
      if (gradeFilter !== 'all' && g !== gradeFilter) return false;
      if (yearFilter !== 'all' && t.year !== yearFilter) return false;
      return true;
    });
  }, [data, stageFilter, gradeFilter, yearFilter]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: Array<{ task: VsoshSectionTask; dist: VsoshSectionTaskDist; gradeLabel: string }> = [];
    for (const task of matchingTasks) {
      const gradeLabel = taskGradeLabel(task);
      const focusHit = (task.focus ?? '').toLowerCase().includes(q);
      const taskHit = task.task.toLowerCase().includes(q) || task.year.toLowerCase().includes(q);
      for (const dist of task.distribution) {
        if (dist.section !== section) continue;
        if (
          q &&
          !dist.code.toLowerCase().includes(q) &&
          !dist.name.toLowerCase().includes(q) &&
          !focusHit &&
          !taskHit
        ) {
          continue;
        }
        out.push({ task, dist, gradeLabel });
      }
    }
    return out;
  }, [matchingTasks, section, searchQuery]);

  const summary = useMemo(() => {
    const taskIds = new Set<string>();
    const mixedTaskIds = new Set<string>();
    const codeSet = new Set<string>();
    let totalEq = 0;
    let finalEq = 0;
    let regionEq = 0;
    const finalTaskIds = new Set<string>();
    const regionTaskIds = new Set<string>();

    for (const { task, dist } of filteredEntries) {
      const w = dist.percent / 100;
      totalEq += w;
      taskIds.add(task.id);
      codeSet.add(dist.code);
      if (Object.keys(task.sections).length > 1) mixedTaskIds.add(task.id);
      if (task.stage === 'Заключительный') {
        finalEq += w;
        finalTaskIds.add(task.id);
      } else if (task.stage === 'Региональный') {
        regionEq += w;
        regionTaskIds.add(task.id);
      }
    }

    const totalScopeTasks = Math.max(1, matchingTasks.length);
    return {
      totalEq,
      sharePct: matchingTasks.length > 0 ? Math.round((totalEq / totalScopeTasks) * 1000) / 10 : 0,
      uniqueTasks: taskIds.size,
      mixedTasks: mixedTaskIds.size,
      uniqueCodes: codeSet.size,
      totalCodesArchive: data?.summary.ranking[section]?.length ?? 0,
      finalEq,
      regionEq,
      finalTasks: finalTaskIds.size,
      regionTasks: regionTaskIds.size,
    };
  }, [filteredEntries, matchingTasks.length, data, section]);

  const aggregates = useMemo<SectionAggregate[]>(() => {
    const byCode = new Map<
      string,
      {
        name: string;
        totalEq: number;
        finalEq: number;
        regionEq: number;
        tasks: Set<string>;
        finalTasks: Set<string>;
        regionTasks: Set<string>;
        gradeCounts: Record<string, number>;
        occurrences: ItemOccurrence[];
      }
    >();

    for (const { task, dist, gradeLabel } of filteredEntries) {
      let entry = byCode.get(dist.code);
      if (!entry) {
        entry = {
          name: dist.name,
          totalEq: 0,
          finalEq: 0,
          regionEq: 0,
          tasks: new Set(),
          finalTasks: new Set(),
          regionTasks: new Set(),
          gradeCounts: {},
          occurrences: [],
        };
        byCode.set(dist.code, entry);
      }
      const w = dist.percent / 100;
      entry.totalEq += w;
      if (!entry.tasks.has(task.id)) {
        entry.tasks.add(task.id);
        entry.gradeCounts[gradeLabel] = (entry.gradeCounts[gradeLabel] ?? 0) + 1;
      }
      if (task.stage === 'Заключительный') {
        entry.finalEq += w;
        entry.finalTasks.add(task.id);
      } else if (task.stage === 'Региональный') {
        entry.regionEq += w;
        entry.regionTasks.add(task.id);
      }
      entry.occurrences.push({
        task,
        percent: dist.percent,
        withinSectionPercent: dist.within_section_percent,
        gradeLabel,
      });
    }

    const list: SectionAggregate[] = [];
    for (const [code, e] of byCode.entries()) {
      e.occurrences.sort((a, b) => b.task.year.localeCompare(a.task.year) || b.percent - a.percent);
      list.push({
        code,
        name: e.name,
        atomicNumber: section === 'inorganic' ? (ATOMIC_BY_SYMBOL[code] ?? null) : null,
        totalEq: e.totalEq,
        uniqueTasks: e.tasks.size,
        finalEq: e.finalEq,
        regionEq: e.regionEq,
        finalTasks: e.finalTasks.size,
        regionTasks: e.regionTasks.size,
        gradeCounts: e.gradeCounts,
        occurrences: e.occurrences,
      });
    }
    return list;
  }, [filteredEntries, section]);

  const aggByCode = useMemo(() => {
    const map = new Map<string, SectionAggregate>();
    for (const a of aggregates) map.set(a.code, a);
    return map;
  }, [aggregates]);

  const topItems = useMemo(() => {
    const copy = [...aggregates];
    if (metric === 'tasks') {
      copy.sort((a, b) => b.uniqueTasks - a.uniqueTasks || b.totalEq - a.totalEq);
    } else {
      copy.sort((a, b) => b.totalEq - a.totalEq || b.uniqueTasks - a.uniqueTasks);
    }
    return copy.slice(0, 15);
  }, [aggregates, metric]);

  const topMaxVal = useMemo(() => {
    if (topItems.length === 0) return 1;
    return Math.max(1e-6, ...topItems.map((r) => (metric === 'tasks' ? r.uniqueTasks : r.totalEq)));
  }, [topItems, metric]);

  const ptMaxVal = useMemo(() => {
    if (aggregates.length === 0) return 1;
    return Math.max(1e-6, ...aggregates.map((r) => (metric === 'tasks' ? r.uniqueTasks : r.totalEq)));
  }, [aggregates, metric]);

  const sortedTable = useMemo(() => {
    const copy = [...aggregates];
    const effectiveSort = tableSort === 'atomic' && section !== 'inorganic' ? 'eq' : tableSort;
    copy.sort((a, b) => {
      switch (effectiveSort) {
        case 'tasks':
          return b.uniqueTasks - a.uniqueTasks || b.totalEq - a.totalEq;
        case 'final':
          return metric === 'tasks'
            ? b.finalTasks - a.finalTasks || b.uniqueTasks - a.uniqueTasks
            : b.finalEq - a.finalEq || b.totalEq - a.totalEq;
        case 'region':
          return metric === 'tasks'
            ? b.regionTasks - a.regionTasks || b.uniqueTasks - a.uniqueTasks
            : b.regionEq - a.regionEq || b.totalEq - a.totalEq;
        case 'name':
          return a.name.localeCompare(b.name, 'ru');
        case 'atomic':
          return (a.atomicNumber ?? 999) - (b.atomicNumber ?? 999);
        case 'eq':
        default:
          return b.totalEq - a.totalEq || b.uniqueTasks - a.uniqueTasks;
      }
    });
    return copy;
  }, [aggregates, tableSort, metric, section]);

  const yearBars = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<
      string,
      { finalEq: number; regionEq: number; finalTasks: Set<string>; regionTasks: Set<string> }
    >();
    for (const y of YEARS_ORDER) {
      map.set(y, { finalEq: 0, regionEq: 0, finalTasks: new Set(), regionTasks: new Set() });
    }
    for (const task of data.tasks) {
      if (stageFilter !== 'all' && task.stage !== stageFilter) continue;
      const g = taskGradeLabel(task);
      if (gradeFilter !== 'all' && g !== gradeFilter) continue;
      const focusHit = (task.focus ?? '').toLowerCase().includes(q);
      const taskHit = task.task.toLowerCase().includes(q) || task.year.toLowerCase().includes(q);
      const bucket = map.get(task.year);
      if (!bucket) continue;
      for (const dist of task.distribution) {
        if (dist.section !== section) continue;
        if (
          q &&
          !dist.code.toLowerCase().includes(q) &&
          !dist.name.toLowerCase().includes(q) &&
          !focusHit &&
          !taskHit
        ) {
          continue;
        }
        const w = dist.percent / 100;
        if (task.stage === 'Заключительный') {
          bucket.finalEq += w;
          bucket.finalTasks.add(task.id);
        } else if (task.stage === 'Региональный') {
          bucket.regionEq += w;
          bucket.regionTasks.add(task.id);
        }
      }
    }
    return YEARS_ORDER.map((y) => {
      const b = map.get(y)!;
      const finalVal = metric === 'tasks' ? b.finalTasks.size : b.finalEq;
      const regionVal = metric === 'tasks' ? b.regionTasks.size : b.regionEq;
      return {
        year: y,
        short: y.slice(2),
        finalVal,
        regionVal,
        total: finalVal + regionVal,
      };
    });
  }, [data, section, stageFilter, gradeFilter, searchQuery, metric]);

  const maxYearVal = useMemo(() => Math.max(1e-6, ...yearBars.map((b) => b.total)), [yearBars]);

  const gradeBreakdown = useMemo(() => {
    const eqCounts: Record<string, number> = { '2 тур': 0, '11': 0, '10': 0, '9': 0 };
    const taskSets: Record<string, Set<string>> = {
      '2 тур': new Set(),
      '11': new Set(),
      '10': new Set(),
      '9': new Set(),
    };
    for (const { task, dist, gradeLabel } of filteredEntries) {
      if (gradeLabel in eqCounts) {
        eqCounts[gradeLabel] += dist.percent / 100;
        taskSets[gradeLabel].add(task.id);
      }
    }
    const vals: Record<string, number> = {
      '2 тур': metric === 'tasks' ? taskSets['2 тур'].size : eqCounts['2 тур'],
      '11': metric === 'tasks' ? taskSets['11'].size : eqCounts['11'],
      '10': metric === 'tasks' ? taskSets['10'].size : eqCounts['10'],
      '9': metric === 'tasks' ? taskSets['9'].size : eqCounts['9'],
    };
    const total = Math.max(1e-6, vals['2 тур'] + vals['11'] + vals['10'] + vals['9']);
    return {
      totalLabel: metric === 'tasks' ? String(summary.uniqueTasks) : fmtEq(summary.totalEq),
      items: [
        { key: '2 тур', label: '2 тур', val: vals['2 тур'], pct: (vals['2 тур'] / total) * 100, color: 'var(--v2-btn-primary-bg)' },
        { key: '11', label: '11 класс', val: vals['11'], pct: (vals['11'] / total) * 100, color: 'var(--v2-teal)' },
        { key: '10', label: '10 класс', val: vals['10'], pct: (vals['10'] / total) * 100, color: 'var(--v2-amber)' },
        { key: '9', label: '9 класс', val: vals['9'], pct: (vals['9'] / total) * 100, color: 'var(--v2-ink-muted)' },
      ],
    };
  }, [filteredEntries, metric, summary.uniqueTasks, summary.totalEq]);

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

  const focusCodeInTable = (code: string) => {
    setExpandedCode((cur) => (cur === code ? null : code));
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(code);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  if (loading) {
    return (
      <div className="v2-card" style={{ padding: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div className="spinner" />
        <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)' }}>Загрузка архива 2016–2026…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="v2-card" style={{ padding: 36, textAlign: 'center', color: 'var(--v2-error)', fontSize: 13.5 }}>
        {error || 'Не удалось загрузить данные разделов ВсОШ'}
      </div>
    );
  }

  const maxTableVal = Math.max(
    1e-6,
    ...sortedTable.map((r) => (metric === 'tasks' ? r.uniqueTasks : r.totalEq)),
  );

  return (
    <>
      {/* 4-cell Flat Summary Bar */}
      <div className="v2-stats-summary-bar">
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Эквивалентных задач</span>
          <span className="v2-stats-num">{fmtEq(summary.totalEq)}</span>
          <span className="v2-stats-sub">{summary.sharePct}% от {matchingTasks.length} задач выборки</span>
        </div>
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Задач с разделом</span>
          <span className="v2-stats-num">{summary.uniqueTasks}</span>
          <span className="v2-stats-sub">из них {summary.mixedTasks} смешанных</span>
        </div>
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">{meta.itemNounPlural}</span>
          <span className="v2-stats-num">{summary.uniqueCodes}</span>
          <span className="v2-stats-sub">из {summary.totalCodesArchive} за 10 сезонов</span>
        </div>
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Закл. / Регион</span>
          <span className="v2-stats-num">
            {metric === 'tasks' ? summary.finalTasks : fmtEq(summary.finalEq)}{' '}
            <span style={{ color: 'var(--v2-ink-muted)', fontWeight: 500 }}>/</span>{' '}
            {metric === 'tasks' ? summary.regionTasks : fmtEq(summary.regionEq)}
          </span>
          <span className="v2-stats-sub">
            {metric === 'tasks' ? 'задач по этапам' : 'экв. задач по этапам'}
          </span>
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

        {hasActiveFilters && (
          <button type="button" className="v2-pill-btn" style={{ height: 32, fontSize: 12 }} onClick={resetAllFilters}>
            Сбросить фильтры
          </button>
        )}
      </div>

      {/* Charts Row */}
      <div className="v2-stats-charts-grid">
        {/* Top-15 Horizontal Stacked Bar Chart */}
        <div className="v2-card">
          <div className="v2-card-head">
            <h2 className="v2-card-title">{meta.topTitle}</h2>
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
                  className={`v2-seg-item ${metric === 'eq' ? 'active' : ''}`}
                  style={{ height: 24, fontSize: 11.5 }}
                  onClick={() => setMetric('eq')}
                >
                  Экв.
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
            {topItems.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--v2-ink-muted)' }}>
                Нет данных по выбранным фильтрам
              </div>
            ) : (
              <div className="v2-bar-list">
                {topItems.map((item) => {
                  const total = metric === 'tasks' ? item.uniqueTasks : item.totalEq;
                  const finalPart = metric === 'tasks' ? item.finalTasks : item.finalEq;
                  const regionPart = metric === 'tasks' ? item.regionTasks : item.regionEq;
                  const barPct = (total / topMaxVal) * 100;
                  const splitSum = Math.max(1e-6, finalPart + regionPart);
                  const finalShare = (finalPart / splitSum) * barPct;
                  const regionShare = (regionPart / splitSum) * barPct;
                  const label = section === 'inorganic' ? `${item.code} · ${item.name}` : item.name;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      className={`v2-bar-row ${expandedCode === item.code ? 'active' : ''}`}
                      onClick={() => focusCodeInTable(item.code)}
                      title={`${label}: ${item.totalEq.toFixed(2)} экв. задач, ${item.uniqueTasks} задач`}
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
                      <span className="v2-bar-val">
                        {metric === 'tasks' ? item.uniqueTasks : item.totalEq.toFixed(1)}
                      </span>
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
            <div className="v2-year-chart" aria-label="Распределение по учебным годам">
              {yearBars.map((yb) => {
                const totalH = yb.total > 0 ? Math.max(6, Math.round((yb.total / maxYearVal) * 124)) : 0;
                const finalH = yb.total > 0 ? Math.round((yb.finalVal / yb.total) * totalH) : 0;
                const regionH = Math.max(0, totalH - finalH);
                const isActive = yearFilter === yb.year;
                const valLabel =
                  yb.total > 0 ? (metric === 'tasks' ? String(Math.round(yb.total)) : yb.total.toFixed(1)) : '';
                const tipExtra = yb.year === '2019-20' ? ' (Закл. отсутствует в архиве)' : '';

                return (
                  <button
                    key={yb.year}
                    type="button"
                    className={`v2-year-col ${isActive ? 'active' : ''}`}
                    onClick={() => setYearFilter((cur) => (cur === yb.year ? 'all' : yb.year))}
                    title={`${yb.year}${tipExtra}: ${valLabel || '0'} (Закл: ${
                      metric === 'tasks' ? Math.round(yb.finalVal) : yb.finalVal.toFixed(1)
                    }, Рег: ${metric === 'tasks' ? Math.round(yb.regionVal) : yb.regionVal.toFixed(1)})`}
                  >
                    <span className="v2-year-val">{valLabel}</span>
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
                  {gradeBreakdown.totalLabel}
                </span>
              </div>
              <div className="v2-grade-track">
                {gradeBreakdown.items.map(
                  (g) =>
                    g.val > 0 && (
                      <div
                        key={g.key}
                        style={{ width: `${g.pct}%`, background: g.color }}
                        title={`${g.label}: ${metric === 'tasks' ? g.val : g.val.toFixed(1)}`}
                      />
                    ),
                )}
              </div>
              <div className="v2-grade-legend">
                {gradeBreakdown.items.map((g) => (
                  <span key={g.key} className="v2-stats-legend-item">
                    <span className="v2-stats-swatch" style={{ background: g.color }} />
                    <span>
                      {g.label}:{' '}
                      <strong className="mono">
                        {metric === 'tasks' ? g.val : g.val.toFixed(1)}
                      </strong>
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inorganic-only Periodic Table Heatmap */}
      {section === 'inorganic' && (
        <div className="v2-card">
          <div className="v2-card-head">
            <h2 className="v2-card-title">Тепловая карта элементов</h2>
            <div className="v2-pt-legend" aria-label="Шкала интенсивности">
              <span>меньше</span>
              {[0, 1, 2, 3, 4, 5].map((lvl) => (
                <span key={lvl} className={`v2-pt-swatch lvl-${lvl}`} />
              ))}
              <span>больше</span>
            </div>
          </div>
          <div className="v2-pt-scroll">
            <div className="v2-pt-grid" role="grid" aria-label="Периодическая таблица частоты элементов">
              {PT_CELLS.map(([z, sym, row, col]) => {
                const agg = aggByCode.get(sym);
                const val = agg ? (metric === 'tasks' ? agg.uniqueTasks : agg.totalEq) : 0;
                const lvl = heatLevel(val, ptMaxVal);
                const isSelected = expandedCode === sym;
                return (
                  <button
                    key={sym}
                    type="button"
                    disabled={!agg}
                    className={`v2-pt-cell lvl-${lvl} ${isSelected ? 'selected' : ''}`}
                    style={{ gridRow: row, gridColumn: col }}
                    onClick={() => agg && focusCodeInTable(sym)}
                    title={
                      agg
                        ? `${z} ${sym} · ${agg.name}: ${agg.totalEq.toFixed(2)} экв. задач, ${agg.uniqueTasks} задач`
                        : `${z} ${sym}: не встречался в выборке`
                    }
                  >
                    <span className="v2-pt-z">{z}</span>
                    <span className="v2-pt-sym">{sym}</span>
                    <span className="v2-pt-val">
                      {agg ? (metric === 'tasks' ? agg.uniqueTasks : agg.totalEq.toFixed(1)) : ''}
                    </span>
                  </button>
                );
              })}
              <div className="v2-pt-gap-marker" style={{ gridRow: 6, gridColumn: 3 }}>57–71</div>
              <div className="v2-pt-gap-marker" style={{ gridRow: 7, gridColumn: 3 }}>89–103</div>
              <div className="v2-pt-row-label" style={{ gridRow: 8, gridColumn: '1 / 4' }}>Лантаноиды</div>
              <div className="v2-pt-row-label" style={{ gridRow: 9, gridColumn: '1 / 4' }}>Актиноиды</div>
            </div>
          </div>
        </div>
      )}

      {/* Full Expandable Registry Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            {section === 'inorganic' ? `Все элементы (${sortedTable.length})` : `Все темы (${sortedTable.length})`}
          </div>

          <div className="v2-segmented">
            {(
              [
                ['eq', 'Экв. задачи'],
                ['tasks', 'Задачи'],
                ['final', 'Закл.'],
                ['region', 'Регион'],
                ...(section === 'inorganic' ? ([['atomic', '№ Z']] as const) : []),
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
            {meta.emptyText}
          </div>
        ) : (
          <div className="v2-stats-table-wrap">
            <div className="v2-stats-table-head">
              <div>#</div>
              <div>{section === 'inorganic' ? 'Элемент' : 'Тема'}</div>
              <div>{metric === 'tasks' ? 'Задач' : 'Экв. задач'}</div>
              <div>{metric === 'tasks' ? 'Экв.' : 'Задач'}</div>
              <div>Закл / Рег</div>
              <div>Классы</div>
              <div />
            </div>

            {sortedTable.map((item, idx) => {
              const isExpanded = expandedCode === item.code;
              const primaryVal = metric === 'tasks' ? item.uniqueTasks : item.totalEq;
              const barW = Math.max(4, Math.round((primaryVal / maxTableVal) * 100));
              const gradeSummary = Object.entries(item.gradeCounts)
                .sort((a, b) => b[1] - a[1])
                .map(([g, c]) => `${g}: ${c}`)
                .slice(0, 3)
                .join(' · ');

              return (
                <div
                  key={item.code}
                  ref={(el) => {
                    if (el) rowRefs.current.set(item.code, el);
                    else rowRefs.current.delete(item.code);
                  }}
                  className="v2-stats-row-wrap"
                >
                  <button
                    type="button"
                    className="v2-stats-row"
                    onClick={() => setExpandedCode((cur) => (cur === item.code ? null : item.code))}
                    aria-expanded={isExpanded}
                  >
                    <span className="mono" style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                      {idx + 1}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {section === 'inorganic' && (
                        <span className="v2-stats-el-badge">
                          <small>{item.atomicNumber ?? ''}</small>
                          <strong>{item.code}</strong>
                        </span>
                      )}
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
                          {item.name}
                        </div>
                        {section !== 'inorganic' && (
                          <div style={{ fontSize: 11, color: 'var(--v2-ink-muted)', fontFamily: 'var(--v2-font-mono)' }}>
                            {item.code}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="v2-stats-col-hide-sm" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="mono" style={{ fontSize: 12.5, fontWeight: 700, minWidth: 34 }}>
                        {metric === 'tasks' ? item.uniqueTasks : item.totalEq.toFixed(1)}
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
                      {metric === 'tasks' ? item.totalEq.toFixed(1) : item.uniqueTasks}
                    </span>

                    <span className="mono v2-stats-col-hide-sm" style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                      {metric === 'tasks'
                        ? `${item.finalTasks} / ${item.regionTasks}`
                        : `${item.finalEq.toFixed(1)} / ${item.regionEq.toFixed(1)}`}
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
                      <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--v2-ink-muted)' }}>
                        Задачи с упоминанием ({item.occurrences.length}):
                      </div>

                      <div className="v2-occ-list">
                        {item.occurrences.map((occ, oIdx) => {
                          const isMixed = Object.keys(occ.task.sections).length > 1;
                          return (
                            <div key={`${occ.task.id}-${oIdx}`} className="v2-occ-item">
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <span className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--v2-ink)' }}>
                                  {occ.task.year} · {occ.task.stage} ·{' '}
                                  {occ.gradeLabel === '2 тур' ? '2 тур' : `${occ.gradeLabel} кл.`} · Задача {occ.task.task}
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span className="v2-occ-pill accent">
                                    {occ.percent.toFixed(occ.percent % 1 === 0 ? 0 : 1)}% задачи
                                  </span>
                                  {isMixed && occ.withinSectionPercent !== occ.percent && (
                                    <span className="v2-occ-pill">
                                      {occ.withinSectionPercent.toFixed(occ.withinSectionPercent % 1 === 0 ? 0 : 1)}% в разделе
                                    </span>
                                  )}
                                  <span className="v2-occ-pill">
                                    {METHOD_LABEL[occ.task.method] ?? occ.task.method}
                                  </span>
                                  {occ.task.pages?.length === 2 && (
                                    <span className="mono" style={{ fontSize: 11, color: 'var(--v2-ink-muted)' }}>
                                      стр. {occ.task.pages[0]}–{occ.task.pages[1]}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {occ.task.focus && (
                                <div style={{ fontSize: 12, color: 'var(--v2-ink-muted)', lineHeight: 1.4 }}>
                                  {occ.task.focus}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Methodology Notes */}
      <details className="v2-card v2-stats-notes">
        <summary>
          <span>Методика подсчёта и состав выборки</span>
          <span className="mono" style={{ fontSize: 11.5, color: 'var(--v2-ink-muted)' }}>
            {data.summary.tasks} задач · смешанных: {data.summary.mixed} · критерии: {data.summary.methods.rubric ?? 0} / оценка: {data.summary.methods.estimated ?? 0} / одна тема: {data.summary.methods.single ?? 0}
          </span>
        </summary>
        <div className="v2-stats-notes-body">
          <div style={{ fontWeight: 500, color: 'var(--v2-ink)' }}>{data.scope}</div>
          <ul>
            {data.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      </details>
    </>
  );
};
