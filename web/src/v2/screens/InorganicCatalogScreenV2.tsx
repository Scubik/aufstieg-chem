import { CHAIN_BY_Z } from '../components/periodicChains';
import { track } from '../../data/traffic';
import { StatusBadge } from '../../Membership';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Heart,
  Minimize2,
} from 'lucide-react';
import type { GalaxyId, InorganicChainMeta } from '../../types/models';
import {
  ELEMENT_GALAXIES,
  getGalaxyById,
  type GalaxyElementStar,
} from '../../data/galaxies';
import { ElementPixelIcon } from '../components/ElementPixelIcon';
import { hapticLight } from '../../utils/telegram';

export type InorganicViewMode = 'chains' | 'interactive';

interface InorganicCatalogScreenV2Props {
  items: InorganicChainMeta[];
  query: string;
  activeGalaxy: GalaxyId | 'all';
  favorites: Set<string>;
  completed: Set<string>;
  isDark: boolean;
  viewMode: InorganicViewMode;
  expanded: boolean;
  selectedRandomId: string | null;
  randomScrollRequest: number;
  previewZ?: number;
  onExpandedChange: (expanded: boolean) => void;
  onQueryChange: (q: string) => void;
  onGalaxyChange: (g: GalaxyId | 'all') => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompleted: (id: string) => void;
  onOpenChain: (id: string) => void;
}

const GALAXY_CSS_VAR: Record<GalaxyId, string> = {
  s: 'var(--gal-s)',
  p: 'var(--gal-p)',
  'noble-gases': 'var(--gal-noble)',
  d: 'var(--gal-d)',
  'platinum-noble': 'var(--gal-pt)',
  f: 'var(--gal-f)',
};

const STAR_BY_CHAIN_ID = new Map<string, GalaxyElementStar>();
for (const g of ELEMENT_GALAXIES) {
  for (const s of g.stars) {
    if (s.chainId) STAR_BY_CHAIN_ID.set(s.chainId, s);
  }
}

function InteractiveTable({
  items,
  query,
  activeGalaxy,
  favorites,
  completed,
  isDark,
  selectedRandomId,
  randomScrollRequest,
  previewZ,
  onOpenChain,
  matches,
  expanded,
  setExpanded,
}: Pick<
  InorganicCatalogScreenV2Props,
  | 'items'
  | 'query'
  | 'activeGalaxy'
  | 'favorites'
  | 'completed'
  | 'isDark'
  | 'selectedRandomId'
  | 'randomScrollRequest'
  | 'previewZ'
  | 'onOpenChain'
> & {
  matches: Set<string>;
  expanded: boolean;
  setExpanded: (value: boolean) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const settings = useMemo(
    () => ({
      type: 'aufstieg:catalog',
      dark: isDark,
      query: query.trim(),
      grouped: activeGalaxy !== 'all',
      chains: items.map((item) => ({
        id: item.id,
        count: item.xCount,
        favorite: favorites.has(item.id),
        done: completed.has(item.id),
        matches: matches.has(item.id),
      })),
      elements: Object.fromEntries(CHAIN_BY_Z),
      random: selectedRandomId,
      request: randomScrollRequest,
      previewZ,
    }),
    [items, isDark, query, activeGalaxy, favorites, completed, matches, selectedRandomId, randomScrollRequest, previewZ],
  );

  const sync = React.useCallback(() => {
    frame.current?.contentWindow?.postMessage(settings, location.origin);
  }, [settings]);

  useEffect(sync, [sync]);

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'aufstieg:element' && Number.isInteger(event.data.z) &&
          event.data.z >= 1 && event.data.z <= 118 && typeof event.data.name === 'string') {
        track('element', event.data.name);
      }
      if (event.data?.type === 'aufstieg:chain') {
        const id = CHAIN_BY_Z.get(event.data.z);
        if (id && items.some((item) => item.id === id)) {
          hapticLight();
          onOpenChain(id);
        }
      }
      if (event.data?.type === 'aufstieg:collapse') setExpanded(false);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [items, onOpenChain, setExpanded]);

  return (
    <div className={'interactive-table' + (expanded ? ' expanded' : '')}>
      {expanded && (
        <div className="interactive-toolbar">
          <button type="button" className="v2-pill-btn" onClick={() => setExpanded(false)}>
            <Minimize2 size={15} /> Выйти из полного экрана
          </button>
          <StatusBadge />
        </div>
      )}
      <iframe
        ref={frame}
        title="Интерактивная таблица Менделеева"
        src="./mendeleev/index.html"
        onLoad={sync}
      />
    </div>
  );
}

export const InorganicCatalogScreenV2: React.FC<InorganicCatalogScreenV2Props> = ({
  items,
  query,
  activeGalaxy,
  favorites,
  completed,
  isDark,
  viewMode,
  expanded,
  selectedRandomId,
  randomScrollRequest,
  previewZ,
  onExpandedChange,
  onQueryChange,
  onGalaxyChange,
  onToggleFavorite,
  onToggleCompleted,
  onOpenChain,
}) => {
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastHandledReq = useRef(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeGalaxy !== 'all' && item.galaxyId !== activeGalaxy) return false;
      if (!q) return true;
      const star = STAR_BY_CHAIN_ID.get(item.id);
      return (
        item.element.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.groupTitle.toLowerCase().includes(q) ||
        (star?.visualLabel.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, query, activeGalaxy]);

  const filteredIdSet = useMemo(() => new Set(filtered.map((i) => i.id)), [filtered]);

  useEffect(() => {
    if (randomScrollRequest > lastHandledReq.current && selectedRandomId) {
      lastHandledReq.current = randomScrollRequest;
      if (viewMode === 'chains') {
        requestAnimationFrame(() => {
          const targetEl = cardRefs.current.get(selectedRandomId);
          targetEl?.scrollIntoView({ behavior: 'auto', block: 'center' });
        });
      }
    }
  }, [randomScrollRequest, selectedRandomId, viewMode]);

  const hasFilters = query.trim().length > 0 || activeGalaxy !== 'all';

  return (
    <div className="v2-catalog-shell">
      {viewMode === 'interactive' && (
        <InteractiveTable
          items={items}
          query={query}
          activeGalaxy={activeGalaxy}
          matches={filteredIdSet}
          expanded={expanded}
          setExpanded={onExpandedChange}
          favorites={favorites}
          completed={completed}
          isDark={isDark}
          selectedRandomId={selectedRandomId}
          randomScrollRequest={randomScrollRequest}
          previewZ={previewZ}
          onOpenChain={onOpenChain}
        />
      )}

      <div className="v2-scroll" hidden={viewMode === 'interactive'}>
        {viewMode === 'chains' && (
          <div className="v2-inorg-chains-wrap">
            <div className="v2-inorg-author-banner" role="note" aria-label="Автор схем неорганических превращений">
              <div className="v2-inorg-author-main">
                <div className="v2-inorg-author-icon" aria-hidden="true">
                  <BookOpen size={18} />
                </div>
                <div className="v2-inorg-author-copy">
                  <span className="v2-inorg-author-label">
                    Автор схем неорганических превращений
                  </span>
                  <strong className="v2-inorg-author-name">
                    Н.&nbsp;В.&nbsp;Мещеряков
                  </strong>
                </div>
              </div>

              <div className="v2-inorg-author-meta">
                <span className="v2-inorg-author-stat">
                  {filtered.length} из {items.length} цепочек · изучено {completed.size}
                </span>
                {hasFilters && (
                  <button
                    type="button"
                    className="v2-pill-btn v2-inorg-reset-btn"
                    onClick={() => {
                      onQueryChange('');
                      onGalaxyChange('all');
                    }}
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="center-screen" style={{ minHeight: 280 }}>
                <div style={{ fontSize: 17, fontWeight: 700 }}>Элементы не найдены</div>
                <button
                  type="button"
                  className="v2-pill-btn"
                  onClick={() => {
                    onQueryChange('');
                    onGalaxyChange('all');
                  }}
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <div className="v2-el-grid">
                {filtered.map((item) => {
                  const gal = getGalaxyById(item.galaxyId);
                  const star = STAR_BY_CHAIN_ID.get(item.id);
                  const isFav = favorites.has(item.id);
                  const isDone = completed.has(item.id);
                  return (
                    <div
                      key={item.id}
                      ref={(el) => {
                        if (el) cardRefs.current.set(item.id, el);
                        else cardRefs.current.delete(item.id);
                      }}
                      role="button"
                      tabIndex={0}
                      style={{ '--el-accent': GALAXY_CSS_VAR[item.galaxyId] } as React.CSSProperties}
                      className={`v2-el-card ${item.id === selectedRandomId ? 'highlighted' : ''}`}
                      onClick={() => {
                        hapticLight();
                        onOpenChain(item.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenChain(item.id);
                        }
                      }}
                    >
                      <div className="v2-el-top">
                        <div className="v2-el-badge-group">
                          <div className="v2-el-tile">
                            {star && <span className="v2-el-z">{star.atomicNumber}</span>}
                            <span className="v2-el-sym">{item.element}</span>
                          </div>
                          {star && (
                            <ElementPixelIcon
                              visualKind={star.visualKind}
                              shape={star.shape}
                              colors={star.colors}
                              isDark={isDark}
                              size={32}
                            />
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="v2-mini-action"
                            aria-label="В избранное"
                            onClick={(e) => {
                              e.stopPropagation();
                              hapticLight();
                              onToggleFavorite(item.id);
                            }}
                          >
                            <Heart
                              size={15}
                              color={isFav ? 'var(--v2-rose)' : 'currentColor'}
                              fill={isFav ? 'var(--v2-rose)' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            className="v2-mini-action"
                            aria-label="Отметить изученным"
                            onClick={(e) => {
                              e.stopPropagation();
                              hapticLight();
                              onToggleCompleted(item.id);
                            }}
                          >
                            {isDone ? (
                              <CheckCircle2 size={15} color="var(--v2-success)" />
                            ) : (
                              <Circle size={15} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="v2-el-name">{item.title}</div>
                        <div className="v2-el-mineral">
                          {star?.visualLabel || `${gal.label} · ${item.groupTitle}`}
                        </div>
                      </div>

                      <div className="v2-el-foot">
                        <span className="v2-x-pill">
                          {item.xCount} {(() => {
                            const abs = Math.abs(item.xCount) % 100;
                            const last = abs % 10;
                            if (abs >= 11 && abs <= 19) return 'веществ';
                            if (last === 1) return 'вещество';
                            if (last >= 2 && last <= 4) return 'вещества';
                            return 'веществ';
                          })()} X
                        </span>
                        <span>{item.bookPage ? `стр. ${item.bookPage}` : gal.shortLabel}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
