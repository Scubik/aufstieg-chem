import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, LayoutGrid, List, Search, Sparkles, X } from 'lucide-react';
import {
  loadCbydGhIndex,
  loadCbydGhRoute,
  type CbydGhIndex,
  type CbydGhIndexItem,
  type CbydGhRoute,
} from '../../data/cbydGhRepo';
import { renderSmilesToAcs1996Svg } from '../utils/acs1996Renderer';
import { SynArchiveScheme } from '../components/SynArchiveScheme';
import '../components/synarchive.css';

type FilterMode = 'all' | 'total' | 'drug' | 'short' | 'long';
type ViewLayout = 'gallery' | 'list';

const SHOWCASE_IDS = [
  { id: 'Strychnine_2011_MacMillan', label: 'Strychnine · MacMillan' },
  { id: 'Taxol_1994_Nicolaou', label: 'Taxol · Nicolaou' },
  { id: 'Morphine_1952_Gates', label: 'Morphine · Gates' },
  { id: 'Oseltamivir_2006_Corey', label: 'Oseltamivir · Corey' },
];

const TargetPreviewSvg: React.FC<{ smiles: string; darkAdapt: boolean; width?: number; height?: number }> =
  React.memo(({ smiles, darkAdapt, width = 220, height = 112 }) => {
    const svg = useMemo(() => (smiles ? renderSmilesToAcs1996Svg(smiles, width, height) : null), [smiles, width, height]);
    if (!svg) {
      return (
        <div
          className={`syn-card-plate ${darkAdapt ? 'dark-adapt' : ''}`}
          style={{ fontSize: 11, color: 'var(--v2-ink-muted)' }}
        >
          нет 2D-структуры
        </div>
      );
    }
    return (
      <div
        className={`syn-card-plate ${darkAdapt ? 'dark-adapt' : ''}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    );
  });

interface SynArchiveTestViewProps {
  isDark: boolean;
  adaptiveDark: boolean;
  modeSwitch?: React.ReactNode;
}

export const SynArchiveTestView: React.FC<SynArchiveTestViewProps> = ({
  isDark,
  adaptiveDark,
  modeSwitch,
}) => {
  const [indexData, setIndexData] = useState<CbydGhIndex | null>(null);
  const [loadingIdx, setLoadingIdx] = useState(true);
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [layout, setLayout] = useState<ViewLayout>(() =>
    localStorage.getItem('aufstieg_syn_layout') === 'list' ? 'list' : 'gallery',
  );

  const [selectedMeta, setSelectedMeta] = useState<CbydGhIndexItem | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<CbydGhRoute | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState({ width: 1200, height: 800 });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadCbydGhIndex().then((data) => {
      if (!cancelled) {
        setIndexData(data);
        setLoadingIdx(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const items = indexData?.items ?? [];
    let drug = 0;
    let total = 0;
    let short = 0;
    let long = 0;
    for (const it of items) {
      if (it.d) drug += 1;
      else total += 1;
      if (it.s > 0 && it.s <= 10) short += 1;
      if (it.s >= 25) long += 1;
    }
    return { all: items.length, total, drug, short, long };
  }, [indexData]);

  const filtered = useMemo(() => {
    const items = indexData?.items ?? [];
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filterMode === 'drug' && !it.d) return false;
      if (filterMode === 'total' && it.d) return false;
      if (filterMode === 'short' && !(it.s > 0 && it.s <= 10)) return false;
      if (filterMode === 'long' && it.s < 25) return false;
      if (!q) return true;
      return (
        it.n.toLowerCase().includes(q) ||
        it.a.toLowerCase().includes(q) ||
        (it.y !== null && String(it.y).includes(q)) ||
        it.d.toLowerCase().includes(q) ||
        it.m.toLowerCase().includes(q) ||
        it.c.toLowerCase().includes(q)
      );
    });
  }, [indexData, query, filterMode]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || selectedMeta) return;
    const measure = () => {
      setViewport({
        width: el.clientWidth || window.innerWidth,
        height: el.clientHeight || window.innerHeight,
      });
    };
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [filtered.length, selectedMeta]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = 0;
    setScrollTop(0);
  }, [query, filterMode, layout]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  const openRoute = useCallback((item: CbydGhIndexItem) => {
    setSelectedMeta(item);
    setSelectedRoute(null);
    setLoadingRoute(true);
    loadCbydGhRoute(item).then((rt) => {
      setSelectedRoute(rt);
      setLoadingRoute(false);
    });
  }, []);

  const handleOpenShowcase = useCallback(
    (id: string) => {
      const hit = indexData?.items.find((x) => x.id === id);
      if (hit) openRoute(hit);
    },
    [indexData, openRoute],
  );

  const handleRandom = useCallback(() => {
    if (filtered.length === 0) return;
    openRoute(filtered[Math.floor(Math.random() * filtered.length)]);
  }, [filtered, openRoute]);

  const gridMetrics = useMemo(() => {
    const vw = viewport.width;
    const hPad = vw <= 960 ? 28 : 52;
    const innerW = Math.max(200, Math.min(1380, vw) - hPad);
    if (layout === 'list') {
      const gap = 10;
      const cols = vw <= 640 ? 1 : Math.max(1, Math.floor((innerW + gap) / (360 + gap)));
      return { cols, rowPitch: 84, gap };
    }
    const gap = 14;
    const minCol = vw <= 640 ? 220 : 258;
    const cols = Math.max(1, Math.floor((innerW + gap) / (minCol + gap)));
    return { cols, rowPitch: 214, gap };
  }, [viewport.width, layout]);

  if (selectedMeta) {
    return (
      <SynArchiveScheme
        meta={selectedMeta}
        route={selectedRoute}
        loading={loadingRoute}
        isDark={isDark}
        onBack={() => {
          setSelectedMeta(null);
          setSelectedRoute(null);
        }}
      />
    );
  }

  const totalRows = Math.ceil(filtered.length / gridMetrics.cols);
  const startRow = Math.max(0, Math.floor(scrollTop / gridMetrics.rowPitch) - 2);
  const endRow = Math.min(
    Math.max(0, totalRows - 1),
    Math.ceil((scrollTop + Math.max(400, viewport.height)) / gridMetrics.rowPitch) + 2,
  );
  const visibleSlice = filtered.slice(startRow * gridMetrics.cols, (endRow + 1) * gridMetrics.cols);
  const topPad = startRow * gridMetrics.rowPitch;
  const bottomPad = Math.max(0, (totalRows - 1 - endRow) * gridMetrics.rowPitch);
  const darkAdapt = isDark && adaptiveDark;

  return (
    <div
      ref={listRef}
      onScroll={() => {
        if (scrollRafRef.current !== null) return;
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null;
          const el = listRef.current;
          if (el) setScrollTop(el.scrollTop);
        });
      }}
      style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}
    >
      <div className="v2-page">
        <div className="v2-page-head">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="v2-page-title">Тест · SynArchive</h1>
              {modeSwitch}
            </div>
            <div className="v2-page-subtitle">
              {loadingIdx
                ? 'Загрузка индекса chemistry-by-design/cbyd…'
                : indexData
                  ? `${filtered.length === indexData.count ? `${indexData.count} маршрутов` : `Найдено ${filtered.length} из ${indexData.count}`} · ${indexData.steps.toLocaleString('ru-RU')} шагов · ACS 1996 SVG · CC-BY-4.0`
                  : 'Не удалось загрузить index.json'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="v2-pill-btn tonal"
              onClick={handleRandom}
              disabled={filtered.length === 0}
              title="Открыть случайный маршрут"
            >
              <Dices size={15} />
              <span>Случайный</span>
            </button>

            <div className="v2-segmented">
              <button
                type="button"
                className={`v2-seg-item ${layout === 'gallery' ? 'active' : ''}`}
                onClick={() => {
                  setLayout('gallery');
                  localStorage.setItem('aufstieg_syn_layout', 'gallery');
                }}
                aria-label="Сетка"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={`v2-seg-item ${layout === 'list' ? 'active' : ''}`}
                onClick={() => {
                  setLayout('list');
                  localStorage.setItem('aufstieg_syn_layout', 'list');
                }}
                aria-label="Список"
              >
                <List size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Search + filters */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div
              className="v2-search-box"
              style={{
                flex: '1 1 280px',
                maxWidth: 460,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '0 12px',
                height: 38,
                borderRadius: 11,
                background: 'var(--v2-surface)',
                border: '1px solid var(--v2-border)',
              }}
            >
              <Search size={15} style={{ color: 'var(--v2-ink-muted)', flexShrink: 0 }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск: молекула, автор, год, препарат, журнал…"
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: 'var(--v2-ink)',
                  fontSize: 13.5,
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Очистить"
                  style={{ border: 'none', background: 'transparent', color: 'var(--v2-ink-muted)', cursor: 'pointer', padding: 2, display: 'flex' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  ['all', `Все (${counts.all})`],
                  ['total', `Тотальные (${counts.total})`],
                  ['drug', `Лекарства (${counts.drug})`],
                  ['short', `≤10 шагов (${counts.short})`],
                  ['long', `25+ шагов (${counts.long})`],
                ] as Array<[FilterMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  className={`v2-chip ${filterMode === mode ? 'active' : ''}`}
                  onClick={() => setFilterMode(mode)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick iconic syntheses showcase */}
          {indexData && !query && filterMode === 'all' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  color: 'var(--v2-ink-muted)',
                  marginRight: 2,
                }}
              >
                <Sparkles size={12} />
                <span>Примеры:</span>
              </span>
              {SHOWCASE_IDS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className="v2-chip"
                  onClick={() => handleOpenShowcase(sc.id)}
                  style={{ fontSize: 11.5 }}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Results */}
        {loadingIdx ? (
          <div className="v2-empty" style={{ padding: '64px 16px', fontSize: 14 }}>
            Загрузка каталога CbyD…
          </div>
        ) : filtered.length === 0 ? (
          <div className="v2-empty" style={{ padding: '48px 16px' }}>
            <Search size={28} style={{ opacity: 0.35 }} />
            <div style={{ fontSize: 15, fontWeight: 600 }}>Ничего не найдено</div>
          </div>
        ) : (
          <div style={{ paddingTop: topPad, paddingBottom: bottomPad }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${gridMetrics.cols}, minmax(0, 1fr))`,
                gap: gridMetrics.gap,
              }}
            >
              {visibleSlice.map((item) => {
                const sub = [
                  [item.a, item.y].filter(Boolean).join(' '),
                  item.d ? `${item.d}${item.m ? ` (${item.m})` : ''}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ');

                if (layout === 'list') {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="syn-card"
                      onClick={() => openRoute(item)}
                      style={{ flexDirection: 'row', alignItems: 'center', height: 74, padding: '8px 12px' }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 14,
                            color: 'var(--v2-ink)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.n}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--v2-ink-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {sub || item.c}
                        </div>
                      </div>
                      <span
                        className="v2-stage-badge"
                        style={{ fontSize: 11, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                      >
                        {item.s} шагов
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    className="syn-card"
                    onClick={() => openRoute(item)}
                    style={{ height: 200 }}
                  >
                    <TargetPreviewSvg smiles={item.t} darkAdapt={darkAdapt} />
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: "Georgia, 'Times New Roman', serif",
                            fontWeight: 700,
                            fontSize: 14,
                            lineHeight: 1.2,
                            color: 'var(--v2-ink)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.n}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: 'var(--v2-ink-muted)',
                            marginTop: 2,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {sub || item.c}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: 'var(--v2-surface-2)',
                          color: 'var(--v2-ink-2)',
                          flexShrink: 0,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {item.s}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
