import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  LayoutGrid,
  List,
  Search,
} from 'lucide-react';
import type { CatalogFilter, CatalogItem, SortOption } from '../../types/models';
import { MoleculeGalleryCard } from '../components/MoleculeGalleryCard';
import { hapticLight } from '../../utils/telegram';

export type OrganicStudyFilter = 'all' | 'todo' | 'favorites' | 'done';
type CatalogLayout = 'gallery' | 'list';

interface CatalogScreenV2Props {
  items: CatalogItem[];
  totalCount: number;
  query: string;
  filter: CatalogFilter;
  sort: SortOption;
  studyFilter: OrganicStudyFilter;
  favorites: Set<string>;
  completed: Set<string>;
  isDark: boolean;
  adaptiveDark: boolean;
  selectedRandomPath: string | null;
  randomScrollRequest: number;
  onResetFilters: () => void;
  onToggleFavorite: (path: string) => void;
  onToggleCompleted: (path: string) => void;
  onOpenItem: (item: CatalogItem) => void;
  onSelectRandom: () => void;
}

const PAGE_STEP = 60;

export const CatalogScreenV2: React.FC<CatalogScreenV2Props> = ({
  items,
  totalCount,
  query,
  filter,
  sort,
  studyFilter,
  favorites,
  completed,
  isDark,
  adaptiveDark,
  selectedRandomPath,
  randomScrollRequest,
  onResetFilters,
  onToggleFavorite,
  onToggleCompleted,
  onOpenItem,
  onSelectRandom,
}) => {
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [layout, setLayout] = useState<CatalogLayout>(() =>
    localStorage.getItem('aufstieg_v2_org_layout') === 'list' ? 'list' : 'gallery',
  );
  const listRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastHandledReq = useRef(0);

  const displayItems = useMemo(() => {
    if (studyFilter === 'all') return items;
    if (studyFilter === 'todo') return items.filter((it) => !completed.has(it.path));
    if (studyFilter === 'favorites') return items.filter((it) => favorites.has(it.path));
    return items.filter((it) => completed.has(it.path));
  }, [items, studyFilter, completed, favorites]);

  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [query, filter, sort, studyFilter]);

  useEffect(() => {
    if (randomScrollRequest > lastHandledReq.current && selectedRandomPath) {
      lastHandledReq.current = randomScrollRequest;
      const idx = displayItems.findIndex((it) => it.path === selectedRandomPath);
      if (idx >= 0) {
        if (idx >= visibleCount) {
          setVisibleCount(idx + 24);
        }
        requestAnimationFrame(() => {
          const targetEl = cardRefs.current.get(selectedRandomPath);
          targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }
  }, [randomScrollRequest, selectedRandomPath, displayItems, visibleCount]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 460) {
      if (visibleCount < displayItems.length) {
        setVisibleCount((c) => Math.min(displayItems.length, c + PAGE_STEP));
      }
    }
  };

  const hasActiveFilters =
    query.trim().length > 0 || filter !== 'all' || studyFilter !== 'all' || sort !== 'name_asc';

  const visibleItems = displayItems.slice(0, visibleCount);

  return (
    <div className="v2-catalog-shell">
      <div className="v2-catalog-header">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">Органические синтезы</h1>
            <div className="v2-page-subtitle">
              Показано {displayItems.length.toLocaleString('ru-RU')} из{' '}
              {totalCount.toLocaleString('ru-RU')} · изучено {completed.size}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {hasActiveFilters && (
              <button type="button" className="v2-pill-btn" onClick={onResetFilters}>
                Сбросить фильтры
              </button>
            )}

            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => {
                hapticLight();
                onSelectRandom();
              }}
            >
              <Dices size={15} />
              <span>Случайный синтез</span>
            </button>

            <div className="v2-segmented" aria-label="Режим отображения каталога">
              <button
                type="button"
                className={`v2-seg-item ${layout === 'gallery' ? 'active' : ''}`}
                onClick={() => {
                  setLayout('gallery');
                  localStorage.setItem('aufstieg_v2_org_layout', 'gallery');
                }}
                title="Крупные карточки со структурами"
              >
                <LayoutGrid size={14} />
                <span>Галерея</span>
              </button>
              <button
                type="button"
                className={`v2-seg-item ${layout === 'list' ? 'active' : ''}`}
                onClick={() => {
                  setLayout('list');
                  localStorage.setItem('aufstieg_v2_org_layout', 'list');
                }}
                title="Компактный список"
              >
                <List size={14} />
                <span>Список</span>
              </button>
            </div>
          </div>
        </div>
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
          <div className={layout === 'gallery' ? 'v2-mol-grid' : 'v2-mol-list'}>
            {visibleItems.map((item) => {
              const isRandom = item.path === selectedRandomPath;
              return (
                <MoleculeGalleryCard
                  key={item.path}
                  item={item}
                  layout={layout}
                  isFavorite={favorites.has(item.path)}
                  isCompleted={completed.has(item.path)}
                  isDark={isDark}
                  adaptiveDark={adaptiveDark}
                  isHighlighted={isRandom}
                  trailingBadge={isRandom ? 'Случайный выбор' : null}
                  onToggleFavorite={onToggleFavorite}
                  onToggleCompleted={onToggleCompleted}
                  onOpen={onOpenItem}
                  cardRef={(el) => {
                    if (el) cardRefs.current.set(item.path, el);
                    else cardRefs.current.delete(item.path);
                  }}
                />
              );
            })}
          </div>

          {visibleCount < displayItems.length && (
            <div style={{ maxWidth: 1380, margin: '0 auto', padding: '0 26px 36px' }}>
              <button
                type="button"
                className="v2-btn secondary"
                style={{ width: '100%' }}
                onClick={() => setVisibleCount((c) => Math.min(displayItems.length, c + PAGE_STEP))}
              >
                Показать ещё ({displayItems.length - visibleCount})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
