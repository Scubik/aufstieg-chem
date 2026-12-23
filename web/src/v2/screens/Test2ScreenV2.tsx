import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Database,
  Dices,
  LayoutGrid,
  List,
  Search,
  X,
} from 'lucide-react';
import type { CatalogItem, SequenceModel, ViewMode } from '../../types/models';
import { repository } from '../../data/cbydRepository';
import { MoleculeGalleryCard } from '../components/MoleculeGalleryCard';
import { SynthesisScreenV2 } from './SynthesisScreenV2';
import { exportSynthesisPdf } from '../../pdf/pdfExporter';
import {
  REACTION_MAP, LEVELS, aliases, DIFFICULTY, reactionColor, reactionStyle,
  REACTIONS,
} from '../../data/namedReactions';
import { hapticLight } from '../../utils/telegram';

type Test2Layout = 'gallery' | 'list';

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

const RXN_ALIASES: Record<string, string[]> = {
  'Dess-Martin Oxidation': ['dmp', 'десс мартин', 'десс мартина'],
  'Friedel-Crafts Acylation': ['фридел', 'крафтс', 'friedel', 'фридель крафтс', 'фриделя крафтса'],
  'Appel Reaction': ['аппель'],
  'Dieckmann Condensation': ['дикман', 'дикманн'],
  'Claisen Condensation': ['клайзен'],
  'Vilsmeier-Haack Formylation': ['вильсмайер хаак', 'вильсмейер'],
  'Suzuki-Miyaura Coupling': ['сузуки мияура'],
  'Mitsunobu Reaction': ['митсунобу'],
  'Riley Oxidation': ['райли', 'seo2'],
  'Haloform Reaction': ['йодоформ', 'иодоформ'],
  'Corey-Suggs Oxidation': ['кори саггс', 'pcc'],
  'Wacker Tsuji Oxidation': ['вакер', 'вакер цудзи', 'wacker oxidation'],
  'Corey-Fuchs Reaction': ['кори фукс'],
  'Favorskii Reaction': ['фаворский', 'favorsky', 'реппе'],
  'Hell-Volhard-Zelinsky Reaction': ['гелль фольгард зелинский', 'гфз'],
  'Knoevenagel Condensation': ['кневенагель', 'кноевенагель'],
  'Buchwald-Hartwig Coupling': ['бухвальд хартвиг'],
  'McMurry Coupling': ['макмурри', 'мак мурри'],
  'Hofmann Rearrangement': ['гофман', 'hoffmann rearrangement'],
  'Tollens Oxidation': ['серебряное зеркало', 'толленс'],
  'Mizoroki-Heck Reaction': ['хек', 'хека', 'heck reaction'],
  'Wolff-Kishner Reduction': ['вольф кижнер', 'кижнер вольф', 'вольфа кижнера'],
  'Hock Rearrangement': ['хок', 'кумольный метод'],
  'Diels-Alder Reaction': ['дильс альдер', 'дильс', 'альдер', 'imda', 'diels'],
  'Grignard Reaction': ['гриньяр', 'grignard'],
  'Aldol Condensation': ['альдол', 'aldol'],
  'Wittig Reaction': ['виттиг', 'wittig'],
  'Williamson Ether Synthesis': ['вильямсон', 'williamson'],
  'Michael Addition': ['михаэл', 'михаел', 'майкл', 'michael'],
  'Fischer Esterification': ['фишер', 'fischer'],
  'Lindlar Hydrogenation': ['линдлар', 'линдляр', 'lindlar'],
  'Sonogashira Coupling': ['соногашир', 'соногасир', 'sonogashira'],
  'Brown Hydroboration': ['браун', 'гидроборирован', 'brown'],
  'Swern Oxidation': ['сверн', 'свёрн', 'swern'],
  'Friedel-Crafts Alkylation': ['фридел', 'крафтс', 'friedel', 'фридель крафтс', 'фриделя крафтса'],
  'Nozaki-Hiyama-Kishi Reaction': ['nhk', 'нозаки', 'киши'],
  'Huisgen 1,3-Dipolar Cycloaddition': ['cuaac', 'клик-реакция', 'хюисген', 'хюсген'],
  'Pauson-Khand Reaction': ['посона-канда', 'паусон'],
  'Dakin Oxidation': ['дэйкин', 'дейкин'],
  'Upjohn Dihydroxylation': ['апджон', 'упджон'],
  'Tsuji-Trost Reaction': ['цудзи трост', 'тсуджи'],
  'Strecker Synthesis': ['штрекер'],
  '[NEW] Bönnemann Cyclization': ['bonnemann', 'boennemann', 'бённеман'],
  'Ozonolysis': ['озонолиз', 'гарриес', 'ozon'],
  'Prilezhaev Reaction': ['прилежаев', 'прилежаева', 'prilezhaev'],
  'Horner-Wadsworth-Emmons Reaction': ['хорнер', 'эммонс', 'уодсворт', 'hwe', 'хуэ', 'хвэ'],
};

function normalizeReaction(text: string) {
  return text.toLowerCase().normalize('NFC').replace(/é/g, 'e').replace(/ö/g, 'o').replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim();
}

const searchNames = REACTIONS.map(({ id, short, ru }) => ({
  id,
  forms: [id, short, ru, ...(aliases[id] ?? []), ...(RXN_ALIASES[id] ?? [])].map(normalizeReaction),
}));

function reactionIds(query: string) {
  const q = normalizeReaction(query);
  if (q.length < 2) return [];
  const exact = searchNames.filter(({ forms }) => forms.includes(q));
  const matches = exact.length ? exact : searchNames.filter(({ forms }) =>
    q.length >= 3 && forms.some((form) => form.includes(q)));
  return matches.map(({ id }) => id);
}

interface Test2ScreenV2Props {
  searchRef: React.RefObject<HTMLInputElement>;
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
  searchRef,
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
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [level, setLevel] = useState(0);
  const [selectedRxn, setSelectedRxn] = useState<string>('all');
  const [onlyMatched, setOnlyMatched] = useState(false);
  const [onlyWithNamed, setOnlyWithNamed] = useState(false);
  const [layout, setLayout] = useState<Test2Layout>(() =>
    localStorage.getItem('aufstieg_v2_test2_layout') === 'list' ? 'list' : 'gallery',
  );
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
    fetch('./data/test2_named_reactions_index.json?v=6')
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

  const dbCountsByRxn = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of REACTIONS) counts[r.id] = 0;
    if (!rxnIndex) return counts;
    for (const entry of Object.values(rxnIndex.chains)) {
      for (const rxn of entry.rxns) {
        if (rxn in counts) counts[rxn] += 1;
      }
    }
    return counts;
  }, [rxnIndex]);

  const totalMatchedChains = rxnIndex ? Object.keys(rxnIndex.chains).length : 0;
  const totalTaggedChains = useMemo(() => {
    if (!rxnIndex) return 0;
    return Object.values(rxnIndex.chains).filter((e) => e.rxns.length > 0).length;
  }, [rxnIndex]);

  const searchedReactions = useMemo(() => reactionIds(query), [query]);
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    return allItems.filter((item) => {
      const entry = rxnIndex?.chains[item.path];
      if (level && !entry?.rxns.some(n => LEVELS[n] === level)) return false;
      if (selectedRxn !== 'all') {
        if (!entry || !entry.rxns.includes(selectedRxn)) return false;
      } else {
        if (onlyWithNamed && (!entry || entry.rxns.length === 0)) return false;
        if (onlyMatched && !entry) return false;
      }

      if (!q) return true;
      if (searchedReactions.length) {
        return entry?.rxns.some((name) => searchedReactions.includes(name)) ?? false;
      }
      return item.searchBlob.includes(q) || Boolean(entry?.ghId.toLowerCase().includes(q));
    });
  }, [level, allItems, rxnIndex, query, searchedReactions, selectedRxn, onlyMatched, onlyWithNamed]);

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
  }, [level, query, selectedRxn, onlyMatched, onlyWithNamed, layout]);

  const gridMetrics = useMemo(() => {
    const vw = viewport.width;
    const hPad = vw <= 960 ? 28 : 52;
    const innerW = Math.max(200, Math.min(1380, vw) - hPad);
    if (layout === 'list') {
      const gap = 10;
      const cols = vw <= 640 ? 1 : Math.max(1, Math.floor((innerW + gap) / (360 + gap)));
      return { cols, rowPitch: 92 };
    }
    const gap = 14;
    const minCol = vw <= 640 ? 220 : 270;
    const cols = Math.max(1, Math.floor((innerW + gap) / (minCol + gap)));
    return { cols, rowPitch: 238 };
  }, [viewport.width, layout]);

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
        await exportSynthesisPdf(selectedItem, seq, revealed);
      } finally {
        setIsExportingPdf(false);
      }
    },
    [selectedItem, seqStack],
  );

  const changeLayout = (next: Test2Layout) => {
    hapticLight();
    setLayout(next);
    localStorage.setItem('aufstieg_v2_test2_layout', next);
  };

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
        activeHighlightReaction={selectedRxn === 'all' ? (searchedReactions.length === 1 ? searchedReactions[0] : null) : selectedRxn}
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
  const hasActiveFilters = level !== 0 || query.trim().length > 0 || selectedRxn !== 'all' || onlyWithNamed || onlyMatched;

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
        <div className="v2-page-head">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="v2-page-title">Тест 2 · Органика</h1>
              <span className="v2-stage-badge amber" style={{ fontSize: 11.5 }}>
                <Database size={12} />
                <span>Поиск по CbyD (CC-BY-4.0)</span>
              </span>
            </div>
            <div className="v2-page-subtitle">
              {loadingIdx
                ? 'Загрузка сопоставлений с официальным датасетом CbyD…'
                : `${filteredItems.length === allItems.length ? `${allItems.length} синтезов` : `Найдено ${filteredItems.length} из ${allItems.length}`} · сопоставлено с CbyD: ${totalMatchedChains} · с именными реакциями: ${totalTaggedChains}`}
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

        {/* Search + Named reactions filter bar */}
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
                ref={searchRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setLevel(0); setSelectedRxn('all'); }}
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

            {totalMatchedChains > 0 && (
              <button
                type="button"
                className={`v2-pill-btn ${onlyMatched && selectedRxn === 'all' ? 'tonal' : ''}`}
                onClick={() => {
                  hapticLight();
                  setLevel(0); setSelectedRxn('all');
                  setOnlyMatched((v) => !v);
                }}
              >
                <Database size={14} />
                <span>В датасете ({totalMatchedChains})</span>
              </button>
            )}

            {totalTaggedChains > 0 && (
              <button
                type="button"
                className={`v2-pill-btn ${onlyWithNamed && selectedRxn === 'all' ? 'tonal' : ''}`}
                onClick={() => {
                  hapticLight();
                  setLevel(0); setSelectedRxn('all');
                  setOnlyWithNamed((v) => !v);
                }}
              >
                <BookOpen size={14} />
                <span>С именными ({totalTaggedChains})</span>
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                className="v2-pill-btn"
                onClick={() => {
                  setQuery('');
                  setLevel(0); setSelectedRxn('all');
                  setOnlyMatched(false);
                  setOnlyWithNamed(false);
                }}
              >
                Сбросить
              </button>
            )}
          </div>

          <div className="rxn-levels" aria-label="Сложность распознавания">
            <span>Распознавание</span>
            {DIFFICULTY.map((title, i) => {
              const count = REACTIONS.filter(r => !i || LEVELS[r.id] === i).length;
              return <button key={i} type="button" className="v2-chip" aria-pressed={level === i}
                disabled={!count} title={count ? title : 'Пока нет реакций этого уровня'}
                style={i ? reactionStyle(i, isDark, level === i) : undefined}
                onClick={() => {setSelectedRxn('all'); setQuery(''); setOnlyMatched(false); setOnlyWithNamed(false); setLevel(i);}}>
                {title} · {count}
              </button>;
            })}
            <button type="button" className="v2-chip" aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}>{expanded ? 'Свернуть ↑' : 'Развернуть ↓'}</button>
          </div>
          {level === 1 && <span style={{fontSize: 12, color: 'var(--v2-ink-muted)'}}>44 названия · 40 фильтров с учётом синонимов</span>}
          <div key={level}
            style={{
              display: 'flex',
              gap: 6,
              flexWrap: 'wrap', maxHeight: expanded ? undefined : 108, overflowY: 'auto',
              paddingBottom: 0,
              scrollbarWidth: 'thin',
            }}
          >
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setLevel(0); setSelectedRxn('all'); setQuery(''); setOnlyMatched(false); setOnlyWithNamed(false);
              }}
              className={`v2-chip ${selectedRxn === 'all' ? 'active' : ''}`}
              style={{ flexShrink: 0 }}
            >
              Все реакции
            </button>
            {REACTIONS.filter(r => !level || LEVELS[r.id] === level).map((rxn) => {
              const active = selectedRxn === rxn.id;
              const dbCnt = dbCountsByRxn[rxn.id] ?? 0;
              return (
                <button
                  key={rxn.id}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setOnlyWithNamed(false);
                    setOnlyMatched(false);
                    setQuery(''); setSelectedRxn(active ? 'all' : rxn.id); setExpanded(false);
                  }}
                  aria-pressed={active} title={`${[rxn.ru, ...(aliases[rxn.id] ?? [])].join(" / ")} · ${DIFFICULTY[LEVELS[rxn.id]]} · ВсОШ: ${rxn.statsCount} · в датасете CbyD: ${dbCnt}`}
                  className={`v2-chip ${active ? 'active' : ''}`}
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    ...reactionStyle(LEVELS[rxn.id], isDark, active),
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
                    {dbCnt}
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
              Попробуйте изменить поисковый запрос или выбрать другую именную реакцию.
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                className="v2-btn secondary"
                onClick={() => {
                  setQuery('');
                  setLevel(0); setSelectedRxn('all');
                  setOnlyMatched(false);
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
                gridTemplateColumns: `repeat(${gridMetrics.cols}, minmax(0, 1fr))`,
                gap: layout === 'list' ? 10 : 14,
              }}
            >
              {visibleSlice.map((item) => {
                const entry = rxnIndex?.chains[item.path];
                const hasNamed = Boolean(entry && entry.rxns.length > 0);
                const focus = selectedRxn !== 'all' ? selectedRxn : (entry?.rxns.find(n =>
                  searchedReactions.includes(n) || (level && LEVELS[n] === level)) ?? (entry?.rxns.length === 1 ? entry.rxns[0] : ''));
                let badge: string | null = null;
                if (hasNamed && entry) {
                  if (focus && entry.rxns.includes(focus)) {
                    const m = REACTION_MAP[focus];
                    const stepCnt = Object.values(entry.steps).filter((arr) =>
                      arr.includes(focus),
                    ).length;
                    badge = `${m ? m.short : focus}${stepCnt > 1 ? ` ×${stepCnt}` : ''}`;
                  } else if (entry.rxns.length === 1) {
                    const r0 = entry.rxns[0];
                    badge = REACTION_MAP[r0]?.short ?? r0;
                  } else {
                    badge = `${entry.rxns.length} именных`;
                  }
                } else if (entry) {
                  badge = 'CbyD';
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
                    isHighlighted={hasNamed && Boolean(level || selectedRxn !== 'all' || searchedReactions.length || onlyWithNamed)}
                    reactionLevel={LEVELS[focus]}
                    trailingBadge={badge}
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
