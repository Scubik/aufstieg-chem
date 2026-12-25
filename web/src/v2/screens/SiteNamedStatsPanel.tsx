import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { CatalogItem } from '../../types/models';
import {
  REACTIONS,
  aliases,
  reactionColorById,
} from '../../data/namedReactions';

interface Test2ChainEntry {
  rxns: string[];
  steps: Record<number, string[]>;
  ghId: string;
  ghSteps: number;
  ourSteps: number;
  exactSteps: boolean;
  method: string;
}

interface Test2IndexPayload {
  version: number;
  source: string;
  status: string;
  totalDb: number;
  totalGh: number;
  matchedCount: number;
  exactStepsCount: number;
  taggedCount: number;
  matchedDrugs: number;
  matchedTotal: number;
  chains: Record<string, Test2ChainEntry>;
}

interface SiteReactionRow {
  id: string;
  ru: string;
  short: string;
  vsoshCount: number;
  siteChains: number;
  siteSteps: number;
  exactChains: number;
  aliasesList: string[];
  examplePaths: { path: string; name: string; stepsCount: number }[];
}

type PresenceFilter = 'all' | 'with' | 'empty';
type RankMetric = 'chains' | 'steps';
type TableSort = 'chains' | 'steps' | 'vsosh' | 'name';

let cachedIndex: Test2IndexPayload | null = null;

interface SiteNamedStatsPanelProps {
  allItems: CatalogItem[];
  isDark: boolean;
  searchQuery: string;
  vsoshCountsByName: Record<string, number>;
  onClearSearch?: () => void;
  onOpenReactionInTest2?: (reactionId: string) => void;
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/й/g, 'и')
    .replace(/ø/g, 'o')
    .replace(/β/g, 'beta')
    .trim();
}

export const SiteNamedStatsPanel: React.FC<SiteNamedStatsPanelProps> = ({
  allItems,
  isDark,
  searchQuery,
  vsoshCountsByName,
  onClearSearch,
  onOpenReactionInTest2,
}) => {
  const [index, setIndex] = useState<Test2IndexPayload | null>(cachedIndex);
  const [loading, setLoading] = useState(!cachedIndex);
  const [error, setError] = useState<string | null>(null);

  const [presenceFilter, setPresenceFilter] = useState<PresenceFilter>('all');
  const [metric, setMetric] = useState<RankMetric>('chains');
  const [tableSort, setTableSort] = useState<TableSort>('chains');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (cachedIndex) return;
    let cancelled = false;
    setLoading(true);
    fetch('./data/test2_named_reactions_index.json?v=10')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Test2IndexPayload>;
      })
      .then((json) => {
        cachedIndex = json;
        if (!cancelled) {
          setIndex(json);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const itemNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allItems) {
      const label = [item.name, item.author, item.year].filter(Boolean).join(' · ');
      map.set(item.path, label || item.full || item.path);
    }
    return map;
  }, [allItems]);

  const { allRows, totalVisibleSteps, totalUniqueExamples } = useMemo(() => {
    const chainCounts = new Map<string, number>();
    const stepCounts = new Map<string, number>();
    const exactCounts = new Map<string, number>();
    const examples = new Map<string, { path: string; name: string; stepsCount: number }[]>();
    let visSteps = 0;

    if (index?.chains) {
      for (const [path, ch] of Object.entries(index.chains)) {
        const perRxnSteps = new Map<string, number>();
        for (const rxns of Object.values(ch.steps)) {
          for (const rx of rxns) {
            perRxnSteps.set(rx, (perRxnSteps.get(rx) ?? 0) + 1);
            visSteps++;
          }
        }
        for (const [rx, cnt] of perRxnSteps.entries()) {
          chainCounts.set(rx, (chainCounts.get(rx) ?? 0) + 1);
          stepCounts.set(rx, (stepCounts.get(rx) ?? 0) + cnt);
          if (ch.exactSteps) exactCounts.set(rx, (exactCounts.get(rx) ?? 0) + 1);
          const list = examples.get(rx) ?? [];
          if (list.length < 10) {
            list.push({
              path,
              name: itemNameMap.get(path) || ch.ghId,
              stepsCount: cnt,
            });
            examples.set(rx, list);
          }
        }
      }
    }

    const rows: SiteReactionRow[] = REACTIONS.map((meta) => ({
      id: meta.id,
      ru: meta.ru,
      short: meta.short,
      vsoshCount: vsoshCountsByName[meta.id] ?? meta.statsCount ?? 0,
      siteChains: chainCounts.get(meta.id) ?? 0,
      siteSteps: stepCounts.get(meta.id) ?? 0,
      exactChains: exactCounts.get(meta.id) ?? 0,
      aliasesList: aliases[meta.id] ?? [],
      examplePaths: (examples.get(meta.id) ?? []).sort((a, b) => b.stepsCount - a.stepsCount),
    }));

    return {
      allRows: rows,
      totalVisibleSteps: visSteps,
      totalUniqueExamples: rows.filter((r) => r.siteChains > 0).length,
    };
  }, [index, itemNameMap, vsoshCountsByName]);

  const filteredRows = useMemo(() => {
    const q = norm(searchQuery);
    return allRows.filter((row) => {
      if (presenceFilter === 'with' && row.siteChains === 0) return false;
      if (presenceFilter === 'empty' && row.siteChains > 0) return false;
      if (!q) return true;
      return (
        norm(row.id).includes(q) ||
        norm(row.ru).includes(q) ||
        norm(row.short).includes(q) ||
        row.aliasesList.some((a) => norm(a).includes(q))
      );
    });
  }, [allRows, presenceFilter, searchQuery]);

  const topReactions = useMemo(() => {
    const copy = filteredRows.filter((r) => (metric === 'steps' ? r.siteSteps : r.siteChains) > 0);
    if (metric === 'steps') {
      copy.sort((a, b) => b.siteSteps - a.siteSteps || b.siteChains - a.siteChains);
    } else {
      copy.sort((a, b) => b.siteChains - a.siteChains || b.siteSteps - a.siteSteps);
    }
    return copy.slice(0, 15);
  }, [filteredRows, metric]);

  const topMaxVal = useMemo(() => {
    if (topReactions.length === 0) return 1;
    return Math.max(1, ...topReactions.map((r) => (metric === 'steps' ? r.siteSteps : r.siteChains)));
  }, [topReactions, metric]);

  const sortedTable = useMemo(() => {
    const copy = [...filteredRows];
    copy.sort((a, b) => {
      switch (tableSort) {
        case 'steps':
          return b.siteSteps - a.siteSteps || b.siteChains - a.siteChains || a.ru.localeCompare(b.ru, 'ru');
        case 'vsosh':
          return b.vsoshCount - a.vsoshCount || b.siteChains - a.siteChains || a.ru.localeCompare(b.ru, 'ru');
        case 'name':
          return a.ru.localeCompare(b.ru, 'ru');
        case 'chains':
        default:
          return b.siteChains - a.siteChains || b.siteSteps - a.siteSteps || a.ru.localeCompare(b.ru, 'ru');
      }
    });
    return copy;
  }, [filteredRows, tableSort]);

  const maxTableChains = Math.max(1, ...sortedTable.map((r) => r.siteChains));
  const hasActiveFilters = presenceFilter !== 'all' || searchQuery.trim().length > 0;

  const focusReactionInTable = (id: string) => {
    setExpandedId((cur) => (cur === id ? null : id));
    requestAnimationFrame(() => {
      rowRefs.current.get(id)?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    });
  };

  if (loading) {
    return (
      <div className="center-screen" style={{ minHeight: '40dvh' }}>
        <div className="spinner" />
        <div style={{ fontSize: 14, color: 'var(--v2-ink-muted)' }}>
          Загрузка статистики CbyD…
        </div>
      </div>
    );
  }

  if (error || !index) {
    return (
      <div className="center-screen" style={{ minHeight: '40dvh' }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Не удалось загрузить индекс CbyD</div>
        <div style={{ fontSize: 13.5, color: 'var(--v2-error)' }}>{error || 'Данные не найдены'}</div>
      </div>
    );
  }

  const taggedPct = index.matchedCount > 0 ? Math.round((index.taggedCount / index.matchedCount) * 100) : 0;
  const matchedPct = index.totalDb > 0 ? Math.round((index.matchedCount / index.totalDb) * 100) : 0;
  const exactPct = index.matchedCount > 0 ? Math.round((index.exactStepsCount / index.matchedCount) * 100) : 0;

  return (
    <>
      {/* 4-cell Summary Bar */}
      <div className="v2-stats-summary-bar">
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Синтезов с метками</span>
          <span className="v2-stats-num">{index.taggedCount.toLocaleString('ru-RU')}</span>
          <span className="v2-stats-sub">
            {taggedPct}% от {index.matchedCount.toLocaleString('ru-RU')} сопоставленных ({matchedPct}% каталога)
          </span>
        </div>
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Видимых меток на этапах</span>
          <span className="v2-stats-num">{totalVisibleSteps.toLocaleString('ru-RU')}</span>
          <span className="v2-stats-sub">подсвечено на стрелках</span>
        </div>
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Правил именных реакций</span>
          <span className="v2-stats-num">{REACTIONS.length}</span>
          <span className="v2-stats-sub">
            {totalUniqueExamples} с видимыми примерами в CbyD
          </span>
        </div>
        <div className="v2-stats-cell">
          <span className="v2-stats-lbl">Точное совпадение цепочек</span>
          <span className="v2-stats-num">{exactPct}%</span>
          <span className="v2-stats-sub">
            {index.exactStepsCount.toLocaleString('ru-RU')} из {index.matchedCount.toLocaleString('ru-RU')} синтезов
          </span>
        </div>
      </div>

      {/* Presence filter only (no difficulty levels per user request) */}
      <div className="v2-stats-filters">
        <div className="v2-segmented" aria-label="Фильтр по наличию примеров">
          {(
            [
              ['all', 'Все'],
              ['with', 'С примерами'],
              ['empty', 'Без примеров'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`v2-seg-item ${presenceFilter === val ? 'active' : ''}`}
              onClick={() => setPresenceFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="v2-pill-btn"
            onClick={() => {
              setPresenceFilter('all');
              onClearSearch?.();
            }}
          >
            Сбросить фильтры
          </button>
        )}
      </div>

      {/* Full-width Top-15 Chart */}
      <div className="v2-card">
        <div className="v2-card-head">
          <h2 className="v2-card-title">Топ-15 реакций в базе CbyD</h2>
          <div className="v2-segmented">
            <button
              type="button"
              className={`v2-seg-item ${metric === 'chains' ? 'active' : ''}`}
              style={{ height: 24, fontSize: 11.5 }}
              onClick={() => setMetric('chains')}
            >
              Синтезы
            </button>
            <button
              type="button"
              className={`v2-seg-item ${metric === 'steps' ? 'active' : ''}`}
              style={{ height: 24, fontSize: 11.5 }}
              onClick={() => setMetric('steps')}
            >
              Этапы
            </button>
          </div>
        </div>

        <div className="v2-card-body">
          {topReactions.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--v2-ink-muted)' }}>
              Нет реакций с примерами по выбранным фильтрам
            </div>
          ) : (
            <div className="v2-bar-list">
              {topReactions.map((rx) => {
                const total = metric === 'steps' ? rx.siteSteps : rx.siteChains;
                const pct = Math.max(2, (total / topMaxVal) * 100);
                const color = reactionColorById(rx.id, isDark);
                return (
                  <button
                    key={rx.id}
                    type="button"
                    className={`v2-bar-row ${expandedId === rx.id ? 'active' : ''}`}
                    onClick={() => focusReactionInTable(rx.id)}
                    title={`${rx.ru} (${rx.id}): ${rx.siteChains} синтезов, ${rx.siteSteps} этапов`}
                  >
                    <span className="v2-bar-name">{rx.ru}</span>
                    <span className="v2-bar-track">
                      <span
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: color,
                          borderRadius: 4,
                          display: 'block',
                        }}
                      />
                    </span>
                    <span className="v2-bar-val">{total}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full Registry Table (no level column / sort) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            Все реакции CbyD ({sortedTable.length})
          </div>

          <div className="v2-segmented">
            {(
              [
                ['chains', 'По синтезам'],
                ['steps', 'По этапам'],
                ['vsosh', 'По ВсОШ'],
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
            <div className="v2-stats-table-head" style={{ gridTemplateColumns: '36px minmax(200px, 1.8fr) minmax(120px, 1fr) 80px 80px 32px' }}>
              <div>#</div>
              <div>Реакция</div>
              <div>Синтезов</div>
              <div>Этапов</div>
              <div>ВсОШ</div>
              <div />
            </div>

            {sortedTable.map((rx, idx) => {
              const isExpanded = expandedId === rx.id;
              const barW = rx.siteChains > 0 ? Math.max(4, Math.round((rx.siteChains / maxTableChains) * 100)) : 0;
              const col = reactionColorById(rx.id, isDark);

              return (
                <div
                  key={rx.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(rx.id, el);
                    else rowRefs.current.delete(rx.id);
                  }}
                  className="v2-stats-row-wrap"
                >
                  <button
                    type="button"
                    className="v2-stats-row"
                    style={{ gridTemplateColumns: '36px minmax(200px, 1.8fr) minmax(120px, 1fr) 80px 80px 32px' }}
                    onClick={() => setExpandedId((cur) => (cur === rx.id ? null : rx.id))}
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
                        {rx.ru}
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--v2-ink-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rx.id}
                      </div>
                    </div>

                    <div className="v2-stats-col-hide-sm" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className="mono"
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          minWidth: 28,
                          color: rx.siteChains > 0 ? 'var(--v2-ink)' : 'var(--v2-ink-muted)',
                        }}
                      >
                        {rx.siteChains}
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
                        {barW > 0 && (
                          <div style={{ width: `${barW}%`, height: '100%', background: col }} />
                        )}
                      </div>
                    </div>

                    <span className="mono v2-stats-col-hide-sm" style={{ fontSize: 12.5, color: 'var(--v2-ink-2)' }}>
                      {rx.siteSteps}
                    </span>

                    <span className="mono v2-stats-col-hide-sm" style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                      {rx.vsoshCount}
                    </span>

                    <span style={{ display: 'inline-flex', justifyContent: 'flex-end', color: 'var(--v2-ink-muted)' }}>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="v2-stats-row-detail">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ fontSize: 12.5, color: 'var(--v2-ink-2)', lineHeight: 1.5 }}>
                          <strong>В CbyD:</strong> {rx.siteChains} синтезов ({rx.exactChains} с точным совпадением цепочки), {rx.siteSteps} видимых этапов ·{' '}
                          <strong>В ВсОШ:</strong> {rx.vsoshCount}
                        </div>

                        {onOpenReactionInTest2 && rx.siteChains > 0 && (
                          <button
                            type="button"
                            className="v2-pill-btn"
                            style={{ height: 30, fontSize: 12 }}
                            onClick={() => onOpenReactionInTest2(rx.id)}
                          >
                            <span>Показать в Органике</span>
                            <ArrowRight size={13} />
                          </button>
                        )}
                      </div>

                      {rx.aliasesList.length > 0 && (
                        <div style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                          Синонимы в поиске: {rx.aliasesList.join(' · ')}
                        </div>
                      )}

                      {rx.examplePaths.length > 0 ? (
                        <>
                          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--v2-ink-muted)' }}>
                            Примеры синтезов ({Math.min(rx.examplePaths.length, 10)} из {rx.siteChains}):
                          </div>
                          <div className="v2-occ-list">
                            {rx.examplePaths.map((ex) => (
                              <div key={ex.path} className="v2-occ-item">
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                  <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--v2-ink)' }}>
                                    {ex.name}
                                  </span>
                                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--v2-ink-muted)' }}>
                                    {ex.stepsCount} {ex.stepsCount === 1 ? 'этап' : 'эт.'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                          На видимых этапах синтезов примеров этой реакции пока не найдено.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
