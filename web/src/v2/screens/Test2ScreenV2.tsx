import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
} from 'lucide-react';
import type { CatalogItem, SequenceModel, ViewMode } from '../../types/models';
import { repository } from '../../data/cbydRepository';
import { MoleculeGalleryCard } from '../components/MoleculeGalleryCard';
import { SynthesisScreenV2 } from './SynthesisScreenV2';
import { exportSynthesisPdf } from '../../pdf/pdfExporter';
import { REACTION_MAP, reactionColorById, searchReactionIds } from '../../data/namedReactions';
import { hapticLight } from '../../utils/telegram';

export type NamedSort = 'default' | 'desc' | 'asc';

interface Test2ChainEntry {
  rxns: string[];
  steps: Record<number, string[]>;
  ghId: string;
  ghSteps: number;
  ourSteps: number;
  exactSteps: boolean;
  method: string;
}

interface Test2NamedReactionsIndex {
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

function reactionIds(query: string) {
  return searchReactionIds(query);
}

interface Test2ScreenV2Props {
  query: string;
  onlyWithNamed: boolean;
  sort: NamedSort;
  onClear: () => void;
  randomRef: React.MutableRefObject<(() => void) | null>;
  allItems: CatalogItem[];
  favorites: Set<string>;
  completed: Set<string>;
  defaultViewMode: ViewMode;
  isDark: boolean;
  adaptiveDark: boolean;
  selectedItem: CatalogItem | null;
  seqStack: SequenceModel[];
  seqLoading: boolean;
  seqError: string | null;
  onOpenItem: (item: CatalogItem) => void;
  onBack: () => void;
  onPushSubsequence: (sub: SequenceModel) => void;
  onToggleFavorite: (path: string) => void;
  onToggleCompleted: (path: string) => void;
}

let cachedTest2Index: Test2NamedReactionsIndex | null = null;

export const Test2ScreenV2: React.FC<Test2ScreenV2Props> = ({
  allItems,
  query, onlyWithNamed, sort, onClear, randomRef,
  favorites,
  completed,
  defaultViewMode,
  isDark,
  adaptiveDark,
  selectedItem,
  seqStack,
  seqLoading,
  seqError,
  onOpenItem,
  onBack,
  onPushSubsequence,
  onToggleFavorite,
  onToggleCompleted,
}) => {
  const [rxnIndex, setRxnIndex] = useState<Test2NamedReactionsIndex | null>(cachedTest2Index);
  const [loadingIdx, setLoadingIdx] = useState(!cachedTest2Index);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (cachedTest2Index) {
      setLoadingIdx(false);
      return;
    }
    let cancelled = false;
    fetch('./data/test2_named_reactions_index.json?v=10')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Test2NamedReactionsIndex | null) => {
        if (!cancelled) {
          if (data && data.chains) {
            cachedTest2Index = data;
            setRxnIndex(data);
          }
          setLoadingIdx(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingIdx(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { ids: searchedReactions, exact } = useMemo(() => reactionIds(query), [query]);
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    const counts = rxnIndex?.chains;
    const matches = allItems.filter((item) => {
      const entry = counts?.[item.path];
      if (onlyWithNamed && !entry?.rxns.length) return false;
      if (!q) return true;
      if (searchedReactions.length && entry?.rxns.some(name => searchedReactions.includes(name))) return true;
      if (exact) return false;
      return item.searchBlob.includes(q) || Boolean(entry?.ghId.toLowerCase().includes(q));
    });
    if (sort !== 'default' && counts) {
      const direction = sort === 'desc' ? -1 : 1;
      matches.sort((a, b) => direction * ((counts[a.path]?.rxns.length ?? 0) - (counts[b.path]?.rxns.length ?? 0)));
    }
    return matches;
  }, [allItems, rxnIndex, query, searchedReactions, exact, sort, onlyWithNamed]);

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
  }, [filteredItems.length, selectedItem]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = 0;
    setScrollTop(0);
  }, [query, sort, onlyWithNamed]);

  const gridMetrics = useMemo(() => {
    const vw = viewport.width;
    const hPad = vw <= 960 ? 28 : 52;
    const innerW = Math.max(200, Math.min(1380, vw) - hPad);
    const gap = 14;
    const minCol = vw <= 640 ? 220 : 270;
    const cols = Math.max(1, Math.floor((innerW + gap) / (minCol + gap)));
    return { cols, rowPitch: 238 };
  }, [viewport.width]);

  const handleSelectRandom = useCallback(() => {
    if (filteredItems.length === 0) return;
    hapticLight();
    const pick = filteredItems[Math.floor(Math.random() * filteredItems.length)];
    if (!repository.getCachedSequence(pick.path)) {
      repository.prefetchSequence(pick.path);
    }
    onOpenItem(pick);
  }, [filteredItems, onOpenItem]);

  const handleExportPdf = useCallback(
    async (revealed: Set<number>) => {
      const seq = seqStack[seqStack.length - 1];
      if (!selectedItem || !seq) return;
      setIsExportingPdf(true);
      try {
        await exportSynthesisPdf(selectedItem, seq, revealed, seqStack.length === 1 ? rxnIndex?.chains[selectedItem.path]?.steps : undefined);
      } finally {
        setIsExportingPdf(false);
      }
    },
    [selectedItem, seqStack],
  );

  useEffect(() => {
    randomRef.current = handleSelectRandom;
    return () => { randomRef.current = null; };
  }, [handleSelectRandom, randomRef]);

  // Detail view: exact same SynthesisScreenV2 as regular Органика, with CbyD dataset named-reaction highlights
  if (selectedItem) {
    const activeSeq = seqStack.length > 0 ? seqStack[seqStack.length - 1] : null;
    const isInSub = seqStack.length > 1;
    const chainEntry = !isInSub ? rxnIndex?.chains[selectedItem.path] : undefined;

    return (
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
        onBack={onBack}
        onToggleFavorite={() => onToggleFavorite(selectedItem.path)}
        onToggleCompleted={() => onToggleCompleted(selectedItem.path)}
        onExportPdf={handleExportPdf}
        onPushSubsequence={onPushSubsequence}
        onStepChanged={() => {}}
        highlightedSteps={chainEntry?.steps}
        activeHighlightReaction={searchedReactions.length === 1 ? searchedReactions[0] : null}
      />
    );
  }

  const totalRows = Math.ceil(filteredItems.length / gridMetrics.cols);
  const startRow = Math.max(0, Math.floor(scrollTop / gridMetrics.rowPitch) - 2);
  const endRow = Math.min(
    Math.max(0, totalRows - 1),
    Math.ceil((scrollTop + Math.max(400, viewport.height)) / gridMetrics.rowPitch) + 2,
  );
  const visibleSlice = filteredItems.slice(startRow * gridMetrics.cols, (endRow + 1) * gridMetrics.cols);
  const topPad = startRow * gridMetrics.rowPitch;
  const bottomPad = Math.max(0, (totalRows - 1 - endRow) * gridMetrics.rowPitch);
  const hasActiveFilters = Boolean(query.trim() || onlyWithNamed);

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
      <div className="v2-page rxn-catalog">
        <div className="rxn-results" role="status">
          {loadingIdx ? 'Загрузка реакций…' : !rxnIndex ? 'Не удалось загрузить именные реакции' :
            hasActiveFilters ? `Найдено ${filteredItems.length} из ${allItems.length}` : ''}
        </div>
        {loadingIdx && (onlyWithNamed || searchedReactions.length) ? null : filteredItems.length === 0 ? (
          <div className="v2-empty" style={{ padding: '48px 16px' }}>
            <Search size={30} style={{ opacity: 0.35 }} />
            <div style={{ fontSize: 15, fontWeight: 600 }}>Ничего не найдено</div>
            <div style={{ fontSize: 13, color: 'var(--v2-ink-muted)', maxWidth: 420 }}>
              {exact && rxnIndex && searchedReactions.length === 1
                ? '«' + REACTION_MAP[searchedReactions[0]].ru + '» есть в каталоге. На видимых этапах синтезов примеров пока нет.'
                : 'Попробуйте изменить запрос или сбросить фильтры.'}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                className="v2-btn secondary"
                onClick={onClear}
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
                gridTemplateColumns: `repeat(${gridMetrics.cols}, minmax(0, 1fr))`,
                gap: 14,
              }}
            >
              {visibleSlice.map((item) => {
                const entry = rxnIndex?.chains[item.path];
                const hasNamed = Boolean(entry && entry.rxns.length > 0);
                const focus = entry?.rxns.find(n => searchedReactions.includes(n)) ??
                  (entry?.rxns.length === 1 ? entry.rxns[0] : '');
                let badge: string | null = null;
                if (hasNamed && entry) {
                  if (sort !== 'default') {
                    badge = entry.rxns.length === 1 ? '1 именная' : entry.rxns.length + ' именных';
                  } else if (focus && entry.rxns.includes(focus)) {
                    const m = REACTION_MAP[focus];
                    const stepCnt = Object.values(entry.steps).filter((arr) =>
                      arr.includes(focus),
                    ).length;
                    badge = `${m ? m.short : focus}${stepCnt > 1 ? ` ×${stepCnt}` : ''}`;
                  } else {
                    badge = entry.rxns.length + ' именных';
                  }
                } else if (sort !== 'default') {
                  badge = '0 именных';
                } else if (entry) {
                  badge = 'CbyD';
                }

                return (
                  <MoleculeGalleryCard
                    key={item.path}
                    item={item}
                    layout="gallery"
                    isFavorite={favorites.has(item.path)}
                    isCompleted={completed.has(item.path)}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                    isHighlighted={hasNamed && Boolean((focus && searchedReactions.includes(focus)) || onlyWithNamed)}
                    trailingBadge={badge}
                    trailingBadgeColor={focus ? reactionColorById(focus, isDark) : undefined}
                    onToggleFavorite={onToggleFavorite}
                    onToggleCompleted={onToggleCompleted}
                    onOpen={onOpenItem}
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
