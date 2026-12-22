import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Dices,
  LayoutGrid,
  List,
  Search,
  X,
} from 'lucide-react';
import type { CatalogItem, SequenceModel, ViewMode } from '../../types/models';
import { repository } from '../../data/cbydRepository';
import { MoleculeGalleryCard } from '../components/MoleculeGalleryCard';
import { OcsrComparePopover } from '../components/OcsrComparePopover';
import { SynthesisScreenV2 } from './SynthesisScreenV2';
import { SynArchiveTestView } from './SynArchiveTestView';
import { exportSynthesisPdf } from '../../pdf/pdfExporter';
import { loadSynthesisOcsr, type SlotModelsMap } from '../../data/ocsrShards';
import {
  TOP_15_MAP,
  TOP_15_NAMED_REACTIONS,
  type TestNamedReactionsIndex,
} from '../../data/top15Reactions';
import { hapticLight } from '../../utils/telegram';

type TestLayout = 'gallery' | 'list';
type TestEngine = 'synarchive' | 'legacy';

interface TestScreenV2Props {
  searchRef: React.RefObject<HTMLInputElement>;
  allItems: CatalogItem[];
  favorites: Set<string>;
  completed: Set<string>;
  defaultViewMode: ViewMode;
  isDark: boolean;
  adaptiveDark: boolean;
  onToggleFavorite: (path: string) => void;
  onToggleCompleted: (path: string) => void;
}

let cachedIndex: TestNamedReactionsIndex | null = null;

export const TestScreenV2: React.FC<TestScreenV2Props> = ({
  allItems,
  searchRef,
  favorites,
  completed,
  defaultViewMode,
  isDark,
  adaptiveDark,
  onToggleFavorite,
  onToggleCompleted,
}) => {
  const [engine, setEngine] = useState<TestEngine>(() =>
    window.location.hash !== '#test' && localStorage.getItem('aufstieg_v2_test_engine') === 'legacy' ? 'legacy' : 'synarchive',
  );
  const [rxnIndex, setRxnIndex] = useState<TestNamedReactionsIndex | null>(cachedIndex);
  const [query, setQuery] = useState('');
  const [selectedRxn, setSelectedRxn] = useState<string>('all');
  const [onlyWithNamed, setOnlyWithNamed] = useState(false);
  const [layout, setLayout] = useState<TestLayout>(() =>
    localStorage.getItem('aufstieg_v2_test_layout') === 'list' ? 'list' : 'gallery',
  );

  // Selected chain detail state (uses exact same SynthesisScreenV2 as regular chains)
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [seqStack, setSeqStack] = useState<SequenceModel[]>([]);
  const [seqLoading, setSeqLoading] = useState(false);
  const [seqError, setSeqError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [popover, setPopover] = useState<{
    models: SlotModelsMap | null;
    loading: boolean;
    x: number;
    y: number;
    title: string;
  } | null>(null);

  // Virtualization state (exact same metrics as CatalogScreenV2)
  const listRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (engine !== 'legacy' || cachedIndex) return;
    let cancelled = false;
    fetch('./data/test_named_reactions_index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: TestNamedReactionsIndex | null) => {
        if (!cancelled && data && data.chains) {
          cachedIndex = data;
          setRxnIndex(data);
        }
      })
      .catch(() => {
        // optional index not yet generated
      });
    return () => {
      cancelled = true;
    };
  }, [engine]);

  const dbCountsByRxn = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of TOP_15_NAMED_REACTIONS) counts[r.id] = 0;
    if (!rxnIndex) return counts;
    for (const entry of Object.values(rxnIndex.chains)) {
      for (const rxn of entry.rxns) {
        if (rxn in counts) counts[rxn] += 1;
      }
    }
    return counts;
  }, [rxnIndex]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      const entry = rxnIndex?.chains[item.path];
      if (selectedRxn !== 'all') {
        if (!entry || !entry.rxns.includes(selectedRxn)) return false;
      } else if (onlyWithNamed) {
        if (!entry || entry.rxns.length === 0) return false;
      }

      if (!q) return true;
      if (item.searchBlob.includes(q)) return true;
      if (entry && entry.rxns.length > 0) {
        for (const rId of entry.rxns) {
          if (rId.toLowerCase().includes(q)) return true;
          const meta = TOP_15_MAP[rId];
          if (meta && (meta.short.toLowerCase().includes(q) || meta.ru.toLowerCase().includes(q))) {
            return true;
          }
        }
      }
      return false;
    });
  }, [allItems, rxnIndex, query, selectedRxn, onlyWithNamed]);

  const totalTaggedChains = useMemo(() => {
    if (!rxnIndex) return 0;
    return Object.values(rxnIndex.chains).filter((e) => e.rxns.length > 0).length;
  }, [rxnIndex]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || selectedItem) return;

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
  }, [engine, filteredItems.length, selectedItem]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = 0;
    setScrollTop(0);
  }, [query, selectedRxn, onlyWithNamed, layout]);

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

  const handleScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = listRef.current;
      if (el) setScrollTop(el.scrollTop);
    });
  };

  const openItem = useCallback((item: CatalogItem) => {
    setSelectedItem(item);
    setSeqStack([]);
    setSeqError(null);
    setSeqLoading(true);
    repository
      .loadSequence(item.path)
      .then((seq) => {
        if (seq) {
          setSeqStack([seq]);
        } else {
          setSeqError('Синтез не найден');
        }
        setSeqLoading(false);
      })
      .catch((err) => {
        setSeqError(err instanceof Error ? err.message : 'Не удалось загрузить синтез');
        setSeqLoading(false);
      });
  }, []);

  const handleBack = useCallback(() => {
    if (seqStack.length > 1) {
      setSeqStack((prev) => prev.slice(0, -1));
      return;
    }
    setSelectedItem(null);
    setSeqStack([]);
    setSeqError(null);
  }, [seqStack.length]);

  const handleSelectRandom = useCallback(() => {
    if (filteredItems.length === 0) return;
    hapticLight();
    const pick = filteredItems[Math.floor(Math.random() * filteredItems.length)];
    openItem(pick);
  }, [filteredItems, openItem]);

  const handleExportPdf = useCallback(
    async (revealed: Set<number>) => {
      const seq = seqStack[seqStack.length - 1];
      if (!selectedItem || !seq) return;
      setIsExportingPdf(true);
      try {
        await exportSynthesisPdf(selectedItem, seq, revealed);
      } finally {
        setIsExportingPdf(false);
      }
    },
    [selectedItem, seqStack],
  );

  const changeLayout = (next: TestLayout) => {
    hapticLight();
    setLayout(next);
    localStorage.setItem('aufstieg_v2_test_layout', next);
  };

  const switchEngine = (next: TestEngine) => {
    hapticLight();
    setEngine(next);
    localStorage.setItem('aufstieg_v2_test_engine', next);
  };

  const modeSwitch = (
    <div className="v2-segmented" style={{ marginLeft: 4 }}>
      <button
        type="button"
        className={`v2-seg-item ${engine === 'synarchive' ? 'active' : ''}`}
        onClick={() => switchEngine('synarchive')}
        style={{ fontSize: 11.5, padding: '3px 10px' }}
      >
        SynArchive (3 502)
      </button>
      <button
        type="button"
        className={`v2-seg-item ${engine === 'legacy' ? 'active' : ''}`}
        onClick={() => switchEngine('legacy')}
        style={{ fontSize: 11.5, padding: '3px 10px' }}
      >
        OCSR база
      </button>
    </div>
  );

  if (engine === 'synarchive') {
    return (
      <SynArchiveTestView
        isDark={isDark}
        adaptiveDark={adaptiveDark}
        modeSwitch={modeSwitch}
        searchRef={searchRef}
      />
    );
  }

  // Detail view: exact same SynthesisScreenV2 as regular chains, with named-reaction highlights on feed + scheme
  if (selectedItem) {
    const activeSeq = seqStack.length > 0 ? seqStack[seqStack.length - 1] : null;
    const isInSub = seqStack.length > 1;
    const chainEntry = !isInSub ? rxnIndex?.chains[selectedItem.path] : undefined;

    return (
      <>
        <SynthesisScreenV2
          item={selectedItem}
          activeSeq={activeSeq}
          isInSubsequence={isInSub}
          isLoading={seqLoading}
          error={seqError}
          isExportingPdf={isExportingPdf}
          defaultViewMode={defaultViewMode}
          isFavorite={favorites.has(selectedItem.path)}
          isCompleted={completed.has(selectedItem.path)}
          isDark={isDark}
          adaptiveDark={adaptiveDark}
          onBack={() => {
            setPopover(null);
            handleBack();
          }}
          onToggleFavorite={() => onToggleFavorite(selectedItem.path)}
          onToggleCompleted={() => onToggleCompleted(selectedItem.path)}
          onExportPdf={handleExportPdf}
          onPushSubsequence={(sub) => {
            setPopover(null);
            setSeqStack((prev) => [...prev, sub]);
          }}
          onStepChanged={() => {}}
          highlightedSteps={chainEntry?.steps}
          activeHighlightReaction={selectedRxn === 'all' ? null : selectedRxn}
          onMoleculeContextMenu={
            !isInSub
              ? (slotKey, cx, cy, title) => {
                  setPopover({ models: null, loading: true, x: cx, y: cy, title });
                  loadSynthesisOcsr(selectedItem.path).then((slots) => {
                    setPopover((prev) =>
                      prev && prev.x === cx && prev.y === cy
                        ? { ...prev, models: slots?.[slotKey] ?? null, loading: false }
                        : prev,
                    );
                  });
                }
              : undefined
          }
        />
        {popover && (
          <OcsrComparePopover
            models={popover.models}
            loading={popover.loading}
            anchorX={popover.x}
            anchorY={popover.y}
            title={popover.title}
            onClose={() => setPopover(null)}
          />
        )}
      </>
    );
  }

  const totalRows = Math.ceil(filteredItems.length / gridMetrics.cols);
  const startRow = Math.max(0, Math.floor(scrollTop / gridMetrics.rowPitch) - 2);
  const endRow = Math.min(
    Math.max(0, totalRows - 1),
    Math.ceil((scrollTop + Math.max(400, viewport.height)) / gridMetrics.rowPitch) + 2,
  );
  const startIdx = startRow * gridMetrics.cols;
  const endIdx = Math.min(filteredItems.length, (endRow + 1) * gridMetrics.cols);
  const visibleSlice = filteredItems.slice(startIdx, endIdx);
  const topPad = startRow * gridMetrics.rowPitch;
  const bottomPad = Math.max(0, (totalRows - 1 - endRow) * gridMetrics.rowPitch);

  const hasActiveFilters = query.trim().length > 0 || selectedRxn !== 'all' || onlyWithNamed;

  return (
    <div
      ref={listRef}
      onScroll={handleScroll}
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      <div className="v2-page">
        <div className="v2-page-head">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="v2-page-title">Тест · Все цепочки</h1>
              {modeSwitch}
              <span className="v2-stage-badge amber" style={{ fontSize: 11.5 }}>
                <BookOpen size={12} />
                <span>MolScribe + IDEA-OCSR</span>
              </span>
            </div>
            <div className="v2-page-subtitle">
              {filteredItems.length === allItems.length
                ? `${allItems.length} полных синтезов`
                : `Найдено ${filteredItems.length} из ${allItems.length}`}
              {totalTaggedChains > 0
                ? ` · размечено именными реакциями: ${totalTaggedChains}`
                : ' · индекс именных реакций готовится на Kaggle'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="v2-pill-btn tonal"
              onClick={handleSelectRandom}
              title="Открыть случайную цепочку из выборки"
            >
              <Dices size={15} />
              <span>Случайная</span>
            </button>

            <div className="v2-segmented">
              <button
                type="button"
                className={`v2-seg-item ${layout === 'gallery' ? 'active' : ''}`}
                onClick={() => changeLayout('gallery')}
                aria-label="Сетка"
                title="Сетка"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={`v2-seg-item ${layout === 'list' ? 'active' : ''}`}
                onClick={() => changeLayout('list')}
                aria-label="Список"
                title="Список"
              >
                <List size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Search + Top 15 Named Reactions filter bar */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            marginBottom: 16,
          }}
        >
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
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию, автору, году или именной реакции…"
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
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--v2-ink-muted)',
                    cursor: 'pointer',
                    padding: 2,
                    display: 'flex',
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {totalTaggedChains > 0 && (
              <button
                type="button"
                className={`v2-pill-btn ${onlyWithNamed && selectedRxn === 'all' ? 'tonal' : ''}`}
                onClick={() => {
                  hapticLight();
                  setSelectedRxn('all');
                  setOnlyWithNamed((v) => !v);
                }}
              >
                <BookOpen size={14} />
                <span>Только с именными ({totalTaggedChains})</span>
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                className="v2-pill-btn"
                onClick={() => {
                  setQuery('');
                  setSelectedRxn('all');
                  setOnlyWithNamed(false);
                }}
              >
                Сбросить
              </button>
            )}
          </div>

          {/* Top 15 Named Reactions from vsosh_organic_stats.json */}
          <div
            style={{
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              paddingBottom: 4,
              scrollbarWidth: 'thin',
            }}
          >
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setSelectedRxn('all');
              }}
              className={`v2-chip ${selectedRxn === 'all' ? 'active' : ''}`}
              style={{ flexShrink: 0 }}
            >
              Все реакции
            </button>
            {TOP_15_NAMED_REACTIONS.map((rxn) => {
              const active = selectedRxn === rxn.id;
              const dbCnt = dbCountsByRxn[rxn.id] ?? 0;
              return (
                <button
                  key={rxn.id}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setOnlyWithNamed(false);
                    setSelectedRxn(active ? 'all' : rxn.id);
                  }}
                  title={`${rxn.ru} · ВсОШ: ${rxn.statsCount}${dbCnt > 0 ? ` · в базе: ${dbCnt}` : ''}`}
                  className={`v2-chip ${active ? 'active' : ''}`}
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    borderColor: active ? '#d97706' : dbCnt > 0 ? 'rgba(217, 119, 6, 0.38)' : undefined,
                    background: active ? '#d97706' : undefined,
                    color: active ? '#fff' : undefined,
                  }}
                >
                  <span>{rxn.short}</span>
                  <span
                    style={{
                      fontSize: 10.5,
                      opacity: active ? 0.92 : 0.65,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {dbCnt > 0 ? dbCnt : `★${rxn.statsCount}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="v2-empty" style={{ padding: '48px 16px' }}>
            <Search size={30} style={{ opacity: 0.35 }} />
            <div style={{ fontSize: 15, fontWeight: 600 }}>Ничего не найдено</div>
            <div style={{ fontSize: 13, color: 'var(--v2-ink-muted)', maxWidth: 420 }}>
              {selectedRxn !== 'all' && dbCountsByRxn[selectedRxn] === 0
                ? 'Классификация по всей базе обновляется после завершения прогона MolScribe + IDEA-OCSR на Kaggle.'
                : 'Попробуйте изменить поисковый запрос или выбрать другую именную реакцию.'}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                className="v2-btn secondary"
                onClick={() => {
                  setQuery('');
                  setSelectedRxn('all');
                  setOnlyWithNamed(false);
                }}
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <div style={{ paddingTop: topPad, paddingBottom: bottomPad }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  layout === 'list'
                    ? `repeat(${gridMetrics.cols}, minmax(0, 1fr))`
                    : `repeat(${gridMetrics.cols}, minmax(0, 1fr))`,
                gap: layout === 'list' ? 10 : 14,
              }}
            >
              {visibleSlice.map((item) => {
                const entry = rxnIndex?.chains[item.path];
                const hasNamed = Boolean(entry && entry.rxns.length > 0);
                let badge: string | null = null;
                if (hasNamed && entry) {
                  if (selectedRxn !== 'all' && entry.rxns.includes(selectedRxn)) {
                    const m = TOP_15_MAP[selectedRxn];
                    const stepCnt = Object.values(entry.steps).filter((arr) =>
                      arr.includes(selectedRxn),
                    ).length;
                    badge = `${m ? m.short : selectedRxn}${stepCnt > 1 ? ` ×${stepCnt}` : ''}`;
                  } else if (entry.rxns.length === 1) {
                    const r0 = entry.rxns[0];
                    badge = TOP_15_MAP[r0]?.short ?? r0;
                  } else {
                    badge = `${entry.rxns.length} именных`;
                  }
                }

                return (
                  <MoleculeGalleryCard
                    key={item.path}
                    item={item}
                    layout={layout}
                    isFavorite={favorites.has(item.path)}
                    isCompleted={completed.has(item.path)}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                    isHighlighted={hasNamed && (selectedRxn !== 'all' || onlyWithNamed)}
                    trailingBadge={badge}
                    onToggleFavorite={onToggleFavorite}
                    onToggleCompleted={onToggleCompleted}
                    onOpen={openItem}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
