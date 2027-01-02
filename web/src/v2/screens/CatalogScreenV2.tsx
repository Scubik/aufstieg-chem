import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown, Check, ChevronDown, Search, X,
} from 'lucide-react';
import type { CatalogFilter, CatalogItem, SortOption } from '../../types/models';
import { REACTION_MAP, reactionColorById } from '../../data/namedReactions';
import { MoleculeGalleryCard } from '../components/MoleculeGalleryCard';

export type OrganicStudyFilter = 'all' | 'todo' | 'favorites' | 'done';
type CatalogLayout = 'gallery' | 'list';
export type CatalogRange = { from?: number; to?: number };

interface RangeProps {
  options: number[];
  range: CatalogRange;
  onChange: (range: CatalogRange) => void;
}

const YearPicker = React.memo(function YearPicker({ options, range, onChange }: RangeProps) {
  const rail = useRef<HTMLDivElement>(null);
  if (!options.length) return null;
  const min = Math.min(...options);
  const max = Math.max(...options);
  const from = range.from ?? min;
  const to = range.to ?? max;
  const span = max - min || 1;
  const active = Boolean(range.from || range.to);

  function update(bound: keyof CatalogRange, year: number) {
    const next = bound === 'from'
      ? Math.max(min, Math.min(to, year))
      : Math.min(max, Math.max(from, year));
    // At the outer stops the filter is open, including undated items at full width.
    const value = next === (bound === 'from' ? min : max) ? undefined : next;
    if (range[bound] !== value) onChange({ ...range, [bound]: value });
  }

  function field(bound: keyof CatalogRange, value: number) {
    return (
      <input key={bound + value} className="v2-year-value" type="text" inputMode="numeric"
        aria-label={bound === 'from' ? 'Год публикации с' : 'Год публикации по'}
        maxLength={4} defaultValue={value} onFocus={event => event.target.select()}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            event.currentTarget.value = String(value);
          }
          if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
        }}
        onBlur={event => {
          const text = event.currentTarget.value.trim();
          event.currentTarget.value = String(value);
          if (!text) update(bound, bound === 'from' ? min : max);
          else if (/^\d{4}$/.test(text)) update(bound, Number(text));
        }} />
    );
  }

  function jumpToYear(event: React.MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !rail.current) return;
    const { left, width } = rail.current.getBoundingClientRect();
    const offset = (event.clientX - left) / width;
    const lower = offset * span < (from + to) / 2 - min;
    // Each thumb travels the width of the inner rail, offset by half a thumb.
    const shift = (lower ? 1 : -1) * (event.currentTarget.clientWidth - width) / 4;
    update(lower ? 'from' : 'to', min + Math.round((offset + shift / width) * span));
  }

  return (
    <div className={`v2-year-picker ${active ? 'active' : ''}`} role="group" aria-label="Год публикации">
      <div className="v2-year-heading">
        {field('from', from)}
        <span>Год публикации</span>
        {active && <button type="button" className="v2-range-reset" onClick={() => onChange({})}
          aria-label="Сбросить период" title="Сбросить период"><X size={13} /></button>}
        {field('to', to)}
      </div>
      <div className="v2-year-track" onClick={jumpToYear}>
        <div className="v2-year-rail" ref={rail}>
          <div style={{ left: `${100 * (from - min) / span}%`, right: `${100 * (max - to) / span}%` }} />
        </div>
        <input type="range" min={min} max={max} value={from} aria-label="Начало периода"
          aria-valuemax={to} onChange={event => update('from', event.target.valueAsNumber)} />
        <input type="range" min={min} max={max} value={to} aria-label="Конец периода"
          aria-valuemin={from} onChange={event => update('to', event.target.valueAsNumber)} />
      </div>
    </div>
  );
});

const StagePicker = React.memo(function StagePicker({ options, range, onChange }: RangeProps) {
  const label = 'Количество стадий';
  const reset = 'Сбросить диапазон стадий';
  const hasRange = Boolean(range.from || range.to);
  return (
    <div className={`v2-catalog-range ${hasRange ? 'active' : ''}`} role="group" aria-label={label}>
      <span className="v2-range-label">Стадии</span>
      {(['from', 'to'] as const).map((bound, idx) => {
        const start = bound === 'from';
        const prefix = start ? 'от' : 'до';
        return (
          <React.Fragment key={bound}>
            {idx === 1 && <span className="v2-range-sep" aria-hidden="true">–</span>}
            <select
              aria-label={`${label} ${prefix}`}
              value={range[bound] ?? ''}
              onChange={event => onChange({ ...range, [bound]: Number(event.target.value) || undefined })}
            >
              <option value="">—</option>
              {options.map(n => (
                <option key={n} value={n} disabled={start ? n > (range.to ?? Infinity) : n < (range.from ?? 0)}>
                  {n}
                </option>
              ))}
            </select>
          </React.Fragment>
        );
      })}
      {hasRange && (
        <button
          type="button"
          className="v2-range-reset"
          onClick={() => onChange({})}
          aria-label={reset}
          title={reset}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
});

interface CatalogScreenV2Props {
  items: CatalogItem[];
  totalCount: number;
  query: string;
  filter: CatalogFilter;
  sort: SortOption;
  onSort: (sort: SortOption) => void;
  publicationYears: number[];
  years: CatalogRange;
  onYears: (range: CatalogRange) => void;
  stepCounts: number[];
  stages: CatalogRange;
  onStages: (range: CatalogRange) => void;
  studyFilter: OrganicStudyFilter;
  favorites: Set<string>;
  completed: Set<string>;
  isDark: boolean;
  adaptiveDark: boolean;
  useSvg?: boolean;
  selectedRandomPath: string | null;
  randomScrollRequest: number;
  rxnChains?: Record<string, { rxns: string[]; steps: Record<number, string[]> }>;
  searchedReactions?: string[];
  onResetFilters: () => void;
  onToggleFavorite: (path: string) => void;
  onToggleCompleted: (path: string) => void;
  onOpenItem: (item: CatalogItem) => void;
  onSelectRandom: () => void;
}

const SORT_OPTIONS: Array<[SortOption, string]> = [
  ['name_asc', 'По названию'],
  ['year_desc', 'Сначала новые'],
  ['year_asc', 'Сначала ранние'],
  ['steps_asc', 'Сначала короткие'],
  ['steps_desc', 'Сначала длинные'],
  ['author_asc', 'По автору'],
  ['named_desc', 'Больше именных реакций'],
  ['named_asc', 'Меньше именных реакций'],
];

const SortDropdown: React.FC<{ value: SortOption; onChange: (next: SortOption) => void }> = ({
  value,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentLabel = SORT_OPTIONS.find(([id]) => id === value)?.[1] ?? 'По названию';

  return (
    <div ref={rootRef} className="v2-sort-dropdown">
      <button
        type="button"
        className={`v2-publication-sort ${value !== 'name_asc' ? 'active' : ''} ${open ? 'open' : ''}`}
        aria-label="Сортировка синтезов"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ArrowUpDown size={13} className="v2-sort-icon-left" aria-hidden="true" />
        <span className="v2-sort-value">{currentLabel}</span>
        <ChevronDown
          size={13}
          className={`v2-sort-icon-right ${open ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div className="v2-sort-menu" role="listbox" aria-label="Варианты сортировки">
          {SORT_OPTIONS.map(([id, label]) => {
            const selected = id === value;
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={selected}
                className={`v2-sort-option ${selected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(id);
                  setOpen(false);
                }}
              >
                <span>{label}</span>
                {selected && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CatalogScreenV2: React.FC<CatalogScreenV2Props> = ({
  items: displayItems,
  totalCount,
  query,
  filter,
  sort,
  onSort,
  publicationYears,
  years,
  onYears,
  stepCounts,
  stages,
  onStages,
  studyFilter,
  favorites,
  completed,
  isDark,
  adaptiveDark,
  useSvg = false,
  selectedRandomPath,
  randomScrollRequest,
  rxnChains,
  searchedReactions = [],
  onResetFilters,
  onToggleFavorite,
  onToggleCompleted,
  onOpenItem,
  onSelectRandom: _onSelectRandom,
}) => {
  const [layout] = useState<CatalogLayout>(() => {
    try {
      return localStorage.getItem('aufstieg_v2_org_layout') === 'list' ? 'list' : 'gallery';
    } catch {
      return 'gallery';
    }
  });
  const listRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRafRef = useRef<number | null>(null);
  const lastHandledReq = useRef(0);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const updateSize = () => {
      setViewport({
        width: el.clientWidth || window.innerWidth,
        height: el.clientHeight || window.innerHeight,
      });
    };

    updateSize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateSize);
      ro.observe(el);
    }
    window.addEventListener('resize', updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [displayItems.length]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const gridMetrics = useMemo(() => {
    const vw = viewport.width;
    const hPad = vw <= 960 ? 28 : 52;
    const innerW = Math.max(200, Math.min(1380, vw) - hPad);

    if (layout === 'list') {
      const gap = 10;
      const cols = vw <= 640 ? 1 : Math.max(1, Math.floor((innerW + gap) / (360 + gap)));
      return { cols, rowHeight: 82, rowPitch: 92 };
    }

    const gap = 14;
    const minCol = vw <= 640 ? 220 : 270;
    const cols = Math.max(1, Math.floor((innerW + gap) / (minCol + gap)));
    return { cols, rowHeight: 224, rowPitch: 238 };
  }, [viewport.width, layout]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = 0;
    setScrollTop(0);
  }, [query, filter, sort, studyFilter, layout, years, stages]);

  useEffect(() => {
    if (randomScrollRequest > lastHandledReq.current && selectedRandomPath) {
      lastHandledReq.current = randomScrollRequest;
      const idx = displayItems.findIndex((it) => it.path === selectedRandomPath);
      const el = listRef.current;
      if (idx >= 0 && el) {
        const targetRow = Math.floor(idx / gridMetrics.cols);
        const vh = el.clientHeight || viewport.height;
        const targetTop = Math.max(
          0,
          targetRow * gridMetrics.rowPitch - Math.max(0, (vh - gridMetrics.rowHeight) / 2),
        );
        el.scrollTop = targetTop;
        setScrollTop(targetTop);
      }
    }
  }, [randomScrollRequest, selectedRandomPath, displayItems, gridMetrics, viewport.height]);

  const handleScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = listRef.current;
      if (el) setScrollTop(el.scrollTop);
    });
  };

  const totalRows = Math.ceil(displayItems.length / gridMetrics.cols);
  const startRow = Math.max(0, Math.floor(scrollTop / gridMetrics.rowPitch) - 2);
  const endRow = Math.min(
    Math.max(0, totalRows - 1),
    Math.ceil((scrollTop + Math.max(400, viewport.height)) / gridMetrics.rowPitch) + 2,
  );
  const visibleItems =
    displayItems.length === 0
      ? []
      : displayItems.slice(startRow * gridMetrics.cols, (endRow + 1) * gridMetrics.cols);
  const topPad = startRow * gridMetrics.rowPitch;
  const bottomPad = Math.max(0, (totalRows - 1 - endRow) * gridMetrics.rowPitch);

  return (
    <div className="v2-catalog-shell">
      <div className="v2-publications">
        <SortDropdown value={sort} onChange={onSort} />
        <YearPicker options={publicationYears} range={years} onChange={onYears} />
        <StagePicker options={stepCounts} range={stages} onChange={onStages} />
        <span className="v2-publication-count" role="status">
          {displayItems.length.toLocaleString('ru')} из {totalCount.toLocaleString('ru')}
        </span>
      </div>
      {displayItems.length === 0 ? (
        <div className="center-screen">
          <Search size={44} style={{ opacity: 0.35 }} />
          <div style={{ fontSize: 16.5, fontWeight: 700 }}>Синтезы не найдены</div>
          <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)' }}>
            Попробуйте изменить запрос или переключить фильтр
          </div>
          <button type="button" className="v2-pill-btn" onClick={onResetFilters}>
            Показать весь каталог
          </button>
        </div>
      ) : (
        <div ref={listRef} className="v2-scroll" onScroll={handleScroll}>
          <div style={{ paddingTop: topPad, paddingBottom: bottomPad }}>
            <div
              className={layout === 'gallery' ? 'v2-mol-grid' : 'v2-mol-list'}
              style={{ gridTemplateColumns: `repeat(${gridMetrics.cols}, minmax(0, 1fr))` }}
            >
              {visibleItems.map((item) => {
                const isRandom = item.path === selectedRandomPath;
                const entry = rxnChains?.[item.path];
                const matchedRxn = entry?.rxns.find((n) => searchedReactions.includes(n)) ??
                  (entry?.rxns.length === 1 ? entry.rxns[0] : '');
                let badge: string | null = null;
                if (isRandom) {
                  badge = 'Случайный выбор';
                } else if (entry && entry.rxns.length > 0) {
                  if (sort === 'named_desc' || sort === 'named_asc') {
                    badge = entry.rxns.length === 1 ? '1 именная' : `${entry.rxns.length} именных`;
                  } else if (matchedRxn) {
                    badge = REACTION_MAP[matchedRxn]?.short ?? matchedRxn;
                  } else {
                    badge = `${entry.rxns.length} именных`;
                  }
                } else if (sort === 'named_desc' || sort === 'named_asc') {
                  badge = '0 именных';
                }
                const badgeColor = matchedRxn ? reactionColorById(matchedRxn, isDark) : undefined;
                return (
                  <MoleculeGalleryCard
                    key={item.path}
                    item={item}
                    layout={layout}
                    isFavorite={favorites.has(item.path)}
                    isCompleted={completed.has(item.path)}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                    useSvg={useSvg}
                    isHighlighted={isRandom || Boolean(matchedRxn && searchedReactions.includes(matchedRxn))}
                    trailingBadge={badge}
                    trailingBadgeColor={badgeColor}
                    onToggleFavorite={onToggleFavorite}
                    onToggleCompleted={onToggleCompleted}
                    onOpen={onOpenItem}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
