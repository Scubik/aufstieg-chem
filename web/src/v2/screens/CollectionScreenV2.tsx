import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Heart,
  History,
  Trash2,
} from 'lucide-react';
import type { CatalogItem, GalaxyId, HistoryEntry, InorganicChainMeta } from '../../types/models';
import { ELEMENT_GALAXIES, getGalaxyById, type GalaxyElementStar } from '../../data/galaxies';
import { MoleculeGalleryCard } from '../components/MoleculeGalleryCard';
import { ElementPixelIcon } from '../components/ElementPixelIcon';

interface CollectionScreenV2Props {
  itemsByPath: Map<string, CatalogItem>;
  inorganicById: Map<string, InorganicChainMeta>;
  favorites: Set<string>;
  completed: Set<string>;
  inorganicFavorites: Set<string>;
  inorganicCompleted: Set<string>;
  history: HistoryEntry[];
  searchQuery?: string;
  isDark: boolean;
  adaptiveDark: boolean;
  useSvg?: boolean;
  onToggleFavorite: (path: string) => void;
  onToggleCompleted: (path: string) => void;
  onToggleInorganicFavorite: (id: string) => void;
  onToggleInorganicCompleted: (id: string) => void;
  onClearHistory: () => void;
  onOpenItem: (item: CatalogItem) => void;
  onOpenInorganicChain: (id: string) => void;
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

export const CollectionScreenV2: React.FC<CollectionScreenV2Props> = ({
  itemsByPath,
  inorganicById,
  favorites,
  completed,
  inorganicFavorites,
  inorganicCompleted,
  history,
  searchQuery = '',
  isDark,
  adaptiveDark,
  useSvg = true,
  onToggleFavorite,
  onToggleCompleted,
  onToggleInorganicFavorite,
  onToggleInorganicCompleted,
  onClearHistory,
  onOpenItem,
  onOpenInorganicChain,
}) => {
  const [tab, setTab] = useState<'favorites' | 'completed' | 'history'>('favorites');

  const normalizedQuery = searchQuery.trim().toLowerCase().replace(/ё/g, 'е');

  const matchesOrganic = (item: CatalogItem) =>
    !normalizedQuery || item.searchBlob.replace(/ё/g, 'е').includes(normalizedQuery);

  const matchesInorganic = (ch: InorganicChainMeta) =>
    !normalizedQuery ||
    ch.element.toLowerCase().includes(normalizedQuery) ||
    ch.title.toLowerCase().replace(/ё/g, 'е').includes(normalizedQuery) ||
    ch.groupTitle.toLowerCase().replace(/ё/g, 'е').includes(normalizedQuery);

  const favoriteOrganic = useMemo(
    () =>
      Array.from(favorites)
        .map((p) => itemsByPath.get(p))
        .filter((x): x is CatalogItem => Boolean(x) && matchesOrganic(x!))
        .sort((a, b) => a.displayTitle.localeCompare(b.displayTitle, 'ru')),
    [favorites, itemsByPath, normalizedQuery],
  );

  const completedOrganic = useMemo(
    () =>
      Array.from(completed)
        .map((p) => itemsByPath.get(p))
        .filter((x): x is CatalogItem => Boolean(x) && matchesOrganic(x!))
        .sort((a, b) => a.displayTitle.localeCompare(b.displayTitle, 'ru')),
    [completed, itemsByPath, normalizedQuery],
  );

  const favoriteInorg = useMemo(
    () =>
      Array.from(inorganicFavorites)
        .map((id) => inorganicById.get(id))
        .filter((x): x is InorganicChainMeta => Boolean(x) && matchesInorganic(x!)),
    [inorganicFavorites, inorganicById, normalizedQuery],
  );

  const completedInorg = useMemo(
    () =>
      Array.from(inorganicCompleted)
        .map((id) => inorganicById.get(id))
        .filter((x): x is InorganicChainMeta => Boolean(x) && matchesInorganic(x!)),
    [inorganicCompleted, inorganicById, normalizedQuery],
  );

  const historyItems = useMemo(
    () =>
      history
        .map((h) => {
          const item = itemsByPath.get(h.path);
          return item && matchesOrganic(item) ? { item, entry: h } : null;
        })
        .filter((x): x is { item: CatalogItem; entry: HistoryEntry } => Boolean(x)),
    [history, itemsByPath, normalizedQuery],
  );

  const favTotal = favoriteOrganic.length + favoriteInorg.length;
  const compTotal = completedOrganic.length + completedInorg.length;

  const renderInorganicList = (list: InorganicChainMeta[]) => (
    <div className="v2-el-grid" style={{ padding: 0, maxWidth: 'none' }}>
      {list.map((ch) => {
        const star = STAR_BY_CHAIN_ID.get(ch.id);
        const isFav = inorganicFavorites.has(ch.id);
        const isDone = inorganicCompleted.has(ch.id);
        return (
          <div
            key={ch.id}
            role="button"
            tabIndex={0}
            style={{ '--el-accent': GALAXY_CSS_VAR[ch.galaxyId] } as React.CSSProperties}
            className="v2-el-card"
            onClick={() => onOpenInorganicChain(ch.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenInorganicChain(ch.id);
              }
            }}
          >
            <div className="v2-el-top">
              <div className="v2-el-badge-group">
                <div className="v2-el-tile">
                  {star && <span className="v2-el-z">{star.atomicNumber}</span>}
                  <span className="v2-el-sym">{ch.element}</span>
                </div>
                {star && (
                  <ElementPixelIcon
                    visualKind={star.visualKind}
                    shape={star.shape}
                    colors={star.colors}
                    isDark={isDark}
                    size={30}
                  />
                )}
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="v2-mini-action"
                  aria-label={isFav ? 'Убрать из избранного' : 'Добавить в избранное'}
                  title={isFav ? 'Убрать из избранного' : 'В избранное'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleInorganicFavorite(ch.id);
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
                  aria-label={isDone ? 'Снять отметку об изучении' : 'Отметить как изученное'}
                  title={isDone ? 'Изучено' : 'Отметить изученным'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleInorganicCompleted(ch.id);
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
              <div className="v2-el-name">{ch.title}</div>
              <div className="v2-el-mineral">{getGalaxyById(ch.galaxyId).label}</div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="v2-scroll">
      <div className="v2-container">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">Коллекция</h1>
            <div className="v2-page-subtitle">
              В избранном: {favTotal} · Изучено: {completedOrganic.length} орг., {completedInorg.length} неорг. · История: {historyItems.length}
            </div>
          </div>
          {tab === 'history' && historyItems.length > 0 && (
            <button type="button" className="v2-pill-btn" onClick={onClearHistory}>
              <Trash2 size={14} />
              <span>Очистить историю</span>
            </button>
          )}
        </div>

        <div className="v2-segmented" style={{ width: 'fit-content' }}>
          <button
            type="button"
            className={`v2-seg-item ${tab === 'favorites' ? 'active' : ''}`}
            onClick={() => setTab('favorites')}
          >
            <Heart size={13} />
            <span>Избранное ({favTotal})</span>
          </button>
          <button
            type="button"
            className={`v2-seg-item ${tab === 'completed' ? 'active' : ''}`}
            onClick={() => setTab('completed')}
          >
            <CheckCircle2 size={13} />
            <span>Изучено ({compTotal})</span>
          </button>
          <button
            type="button"
            className={`v2-seg-item ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={13} />
            <span>История ({historyItems.length})</span>
          </button>
        </div>

        {tab === 'favorites' && (
          favTotal === 0 ? (
            <div className="v2-card" style={{ padding: 48, textAlign: 'center' }}>
              <Heart size={36} strokeWidth={1.5} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontSize: 16, fontWeight: 600 }}>
                {normalizedQuery ? 'Ничего не найдено' : 'В избранном пока пусто'}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)', marginTop: 4 }}>
                {normalizedQuery
                  ? `В избранном нет совпадений по запросу «${searchQuery.trim()}»`
                  : 'Нажимайте на сердечко на карточках молекул или химических элементов'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              {favoriteInorg.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="v2-kicker teal">Неорганические цепочки ({favoriteInorg.length})</div>
                  {renderInorganicList(favoriteInorg)}
                </div>
              )}
              {favoriteOrganic.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="v2-kicker">Органические синтезы ({favoriteOrganic.length})</div>
                  <div className="v2-mol-grid" style={{ padding: 0, maxWidth: 'none' }}>
                    {favoriteOrganic.map((item) => (
                      <MoleculeGalleryCard
                        key={item.path}
                        item={item}
                        layout="gallery"
                        isFavorite
                        isCompleted={completed.has(item.path)}
                        isDark={isDark}
                        adaptiveDark={adaptiveDark}
                        useSvg={useSvg}
                        onToggleFavorite={onToggleFavorite}
                        onToggleCompleted={onToggleCompleted}
                        onOpen={onOpenItem}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}

        {tab === 'completed' && (
          compTotal === 0 ? (
            <div className="v2-card" style={{ padding: 48, textAlign: 'center' }}>
              <CheckCircle2 size={36} strokeWidth={1.5} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontSize: 16, fontWeight: 600 }}>
                {normalizedQuery ? 'Ничего не найдено' : 'Пока нет отмеченных материалов'}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)', marginTop: 4 }}>
                {normalizedQuery
                  ? `В изученном нет совпадений по запросу «${searchQuery.trim()}»`
                  : 'Отмечайте разобранные синтезы и цепочки галочкой, чтобы отслеживать пройденные темы'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              {completedInorg.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="v2-kicker teal">Неорганические цепочки ({completedInorg.length})</div>
                  {renderInorganicList(completedInorg)}
                </div>
              )}
              {completedOrganic.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="v2-kicker">Органические синтезы ({completedOrganic.length})</div>
                  <div className="v2-mol-grid" style={{ padding: 0, maxWidth: 'none' }}>
                    {completedOrganic.map((item) => (
                      <MoleculeGalleryCard
                        key={item.path}
                        item={item}
                        layout="gallery"
                        isFavorite={favorites.has(item.path)}
                        isCompleted
                        isDark={isDark}
                        adaptiveDark={adaptiveDark}
                        useSvg={useSvg}
                        onToggleFavorite={onToggleFavorite}
                        onToggleCompleted={onToggleCompleted}
                        onOpen={onOpenItem}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}

        {tab === 'history' && (
          historyItems.length === 0 ? (
            <div className="v2-card" style={{ padding: 48, textAlign: 'center' }}>
              <History size={36} strokeWidth={1.5} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontSize: 16, fontWeight: 600 }}>
                {normalizedQuery ? 'Ничего не найдено' : 'История просмотров пуста'}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)', marginTop: 4 }}>
                {normalizedQuery
                  ? `В истории нет совпадений по запросу «${searchQuery.trim()}»`
                  : 'Здесь автоматически сохраняются последние открытые органические синтезы и номер шага'}
              </div>
            </div>
          ) : (
            <div className="v2-mol-grid" style={{ padding: 0, maxWidth: 'none' }}>
              {historyItems.map(({ item, entry }) => {
                const badge =
                  entry.totalSteps > 0 ? `Шаг ${entry.lastStep + 1}/${entry.totalSteps}` : null;
                return (
                  <MoleculeGalleryCard
                    key={item.path}
                    item={item}
                    layout="gallery"
                    isFavorite={favorites.has(item.path)}
                    isCompleted={completed.has(item.path)}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                    useSvg={useSvg}
                    trailingBadge={badge}
                    onToggleFavorite={onToggleFavorite}
                    onToggleCompleted={onToggleCompleted}
                    onOpen={onOpenItem}
                  />
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
};
