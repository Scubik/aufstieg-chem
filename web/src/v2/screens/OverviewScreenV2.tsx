import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Compass,
  Dices,
  FlaskConical,
  Grid3X3,
  Sparkles,
} from 'lucide-react';
import type {
  AppSection,
  CatalogItem,
  ChemBitmap,
  GalaxyId,
  HistoryEntry,
  InorganicChainMeta,
} from '../../types/models';
import { repository } from '../../data/cbydRepository';
import { ELEMENT_GALAXIES, type GalaxyElementStar } from '../../data/galaxies';
import { ElementGalaxyObservatory } from '../../components/ElementGalaxyObservatory';
import { ChemDiagramImage } from '../../components/ChemDiagramImage';
import { ElementPixelIcon } from '../components/ElementPixelIcon';

interface OverviewScreenV2Props {
  allItems: CatalogItem[];
  inorganicItems: InorganicChainMeta[];
  completedOrganic: Set<string>;
  completedInorganic: Set<string>;
  recentOrganic: Array<{ item: CatalogItem; history: HistoryEntry }>;
  recentInorganic: InorganicChainMeta[];
  isDark: boolean;
  adaptiveDark: boolean;
  onSelectGalaxy: (galaxyId: GalaxyId) => void;
  onOpenInorganicChain: (chainId: string) => void;
  onGoSection: (section: AppSection) => void;
  onRandomOrganic: () => void;
  onRandomInorganic: () => void;
  onOpenOrganicItem: (item: CatalogItem) => void;
  onOpenPeriodicTable: () => void;
}

interface OrganicSlot {
  item: CatalogItem;
  history: HistoryEntry | null;
  isHistory: boolean;
  kicker: string;
}

interface InorganicSlot {
  item: InorganicChainMeta;
  isHistory: boolean;
  kicker: string;
}

const STAR_BY_CHAIN_ID = new Map<string, GalaxyElementStar>();
for (const gal of ELEMENT_GALAXIES) {
  for (const st of gal.stars) {
    if (st.chainId) STAR_BY_CHAIN_ID.set(st.chainId, st);
  }
}

export const OverviewScreenV2: React.FC<OverviewScreenV2Props> = ({
  allItems,
  inorganicItems,
  completedOrganic,
  completedInorganic,
  recentOrganic,
  recentInorganic,
  isDark,
  adaptiveDark,
  onSelectGalaxy,
  onOpenInorganicChain,
  onGoSection,
  onRandomOrganic,
  onRandomInorganic,
  onOpenOrganicItem,
  onOpenPeriodicTable,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'daily'>('overview');

  // Deterministic daily spotlight molecules & elements based on current calendar day
  const daySeed = useMemo(() => {
    const now = new Date();
    return now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
  }, []);

  const todayLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return 'Сегодня';
    }
  }, []);

  const dailyOrganicItem = useMemo<CatalogItem | null>(() => {
    if (allItems.length === 0) return null;
    const idx = (daySeed * 2654435761) >>> 0;
    return allItems[idx % allItems.length];
  }, [allItems, daySeed]);

  const dailyInorganicItem = useMemo<InorganicChainMeta | null>(() => {
    if (inorganicItems.length === 0) return null;
    const idx = ((daySeed + 17) * 2246822519) >>> 0;
    return inorganicItems[idx % inorganicItems.length];
  }, [inorganicItems, daySeed]);

  const organicSlots = useMemo<OrganicSlot[]>(() => {
    const slots: OrganicSlot[] = [];
    const seen = new Set<string>();

    for (const entry of recentOrganic) {
      if (slots.length >= 2) break;
      if (seen.has(entry.item.path)) continue;
      seen.add(entry.item.path);
      slots.push({
        item: entry.item,
        history: entry.history,
        isHistory: true,
        kicker: 'Продолжить синтез',
      });
    }

    if (slots.length < 2 && allItems.length > 0) {
      const hasAnyHistory = slots.length > 0;
      const baseIdx = (daySeed * 2654435761) >>> 0;
      const maxTries = Math.min(allItems.length, 32);
      for (let offset = 0; offset < maxTries && slots.length < 2; offset++) {
        const candidate = allItems[(baseIdx + offset * 7) % allItems.length];
        if (seen.has(candidate.path)) continue;
        seen.add(candidate.path);
        slots.push({
          item: candidate,
          history: null,
          isHistory: false,
          kicker: !hasAnyHistory && slots.length === 0 ? 'Начать изучение' : 'Рекомендуемый синтез',
        });
      }
    }

    return slots;
  }, [recentOrganic, allItems, daySeed]);

  const inorganicSlots = useMemo<InorganicSlot[]>(() => {
    const slots: InorganicSlot[] = [];
    const seen = new Set<string>();

    for (const item of recentInorganic) {
      if (slots.length >= 2) break;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      slots.push({
        item,
        isHistory: true,
        kicker: 'Продолжить цепочку',
      });
    }

    if (slots.length < 2 && inorganicItems.length > 0) {
      const hasAnyHistory = slots.length > 0;
      const baseIdx = ((daySeed + 17) * 2246822519) >>> 0;
      const maxTries = Math.min(inorganicItems.length, 32);
      for (let offset = 0; offset < maxTries && slots.length < 2; offset++) {
        const candidate = inorganicItems[(baseIdx + offset * 5) % inorganicItems.length];
        if (seen.has(candidate.id)) continue;
        seen.add(candidate.id);
        slots.push({
          item: candidate,
          isHistory: false,
          kicker: !hasAnyHistory && slots.length === 0 ? 'Начать с элемента' : 'Элемент дня',
        });
      }
    }

    return slots;
  }, [recentInorganic, inorganicItems, daySeed]);

  const organicPathKey = useMemo(
    () =>
      [...organicSlots.map((s) => s.item.path), dailyOrganicItem?.path ?? '']
        .filter(Boolean)
        .join('|'),
    [organicSlots, dailyOrganicItem],
  );

  const [previewMap, setPreviewMap] = useState<Record<string, ChemBitmap | undefined>>(() => {
    const init: Record<string, ChemBitmap | undefined> = {};
    for (const slot of organicSlots) {
      init[slot.item.path] = repository.getCachedPreview(slot.item.path) ?? undefined;
    }
    if (dailyOrganicItem) {
      init[dailyOrganicItem.path] = repository.getCachedPreview(dailyOrganicItem.path) ?? undefined;
    }
    return init;
  });

  useEffect(() => {
    let cancelled = false;
    const paths = Array.from(
      new Set([
        ...organicSlots.map((s) => s.item.path),
        ...(dailyOrganicItem ? [dailyOrganicItem.path] : []),
      ]),
    );
    const immediate: Record<string, ChemBitmap | undefined> = {};
    const toLoad: string[] = [];

    for (const p of paths) {
      const cached = repository.getCachedPreview(p);
      if (cached) {
        immediate[p] = cached;
      } else {
        toLoad.push(p);
      }
    }

    if (Object.keys(immediate).length > 0) {
      setPreviewMap((prev) => ({ ...prev, ...immediate }));
    }

    if (toLoad.length === 0) return;

    Promise.all(
      toLoad.map((p) =>
        repository.loadTargetPreview(p).then((bmp) => [p, bmp ?? undefined] as const),
      ),
    ).then((entries) => {
      if (cancelled) return;
      setPreviewMap((prev) => {
        const next = { ...prev };
        for (const [p, bmp] of entries) next[p] = bmp;
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [organicPathKey, organicSlots, dailyOrganicItem]);

  const orgPct =
    allItems.length > 0 ? Math.min(100, (completedOrganic.size / allItems.length) * 100) : 0;
  const inorgPct =
    inorganicItems.length > 0
      ? Math.min(100, (completedInorganic.size / inorganicItems.length) * 100)
      : 0;

  const dailyStar = dailyInorganicItem ? STAR_BY_CHAIN_ID.get(dailyInorganicItem.id) : undefined;
  const dailyOrganicPreview = dailyOrganicItem
    ? previewMap[dailyOrganicItem.path] ?? repository.getCachedPreview(dailyOrganicItem.path) ?? undefined
    : undefined;

  return (
    <div className="v2-scroll">
      <div className="v2-container">
        {/* Overview Sub-Tabs */}
        <div className="v2-overview-tabs-row">
          <div className="v2-segmented" role="tablist" aria-label="Вкладки главной страницы">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`v2-seg-item ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <Compass size={14} />
              <span>Обзор</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'daily'}
              className={`v2-seg-item ${activeTab === 'daily' ? 'active' : ''}`}
              onClick={() => setActiveTab('daily')}
            >
              <Sparkles size={14} />
              <span>Элемент и цепочка дня</span>
            </button>
          </div>

          {activeTab === 'daily' && (
            <span className="v2-daily-date">{todayLabel}</span>
          )}
        </div>

        {activeTab === 'daily' ? (
          <section className="v2-daily-grid" aria-label="Элемент дня и цепочка дня">
            {/* Element of the Day */}
            <div className="v2-daily-card is-teal">
              <div className="v2-daily-card-head">
                <span className="v2-kicker teal">Элемент дня</span>
                <span className="v2-track-author-pill">Н.&nbsp;В.&nbsp;Мещеряков</span>
              </div>

              {dailyInorganicItem ? (
                <>
                  <div className="v2-daily-el-hero">
                    <div className="v2-daily-el-tile">
                      {dailyStar && <span className="v2-el-z">{dailyStar.atomicNumber}</span>}
                      <span className="v2-daily-el-sym">{dailyInorganicItem.element}</span>
                    </div>
                    {dailyStar && (
                      <ElementPixelIcon
                        visualKind={dailyStar.visualKind}
                        shape={dailyStar.shape}
                        colors={dailyStar.colors}
                        isDark={isDark}
                        size={52}
                      />
                    )}
                    <div className="v2-daily-el-meta">
                      <h2 className="v2-daily-title">{dailyInorganicItem.title}</h2>
                      <div className="v2-daily-sub">
                        {dailyStar?.visualLabel || dailyInorganicItem.groupTitle}
                      </div>
                      <div className="v2-daily-pills">
                        <span className="v2-x-pill">{dailyInorganicItem.xCount} веществ X</span>
                        {dailyInorganicItem.bookPage && (
                          <span className="v2-daily-page">
                            <BookOpen size={12} /> стр. {dailyInorganicItem.bookPage}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="v2-track-actions">
                    <button
                      type="button"
                      className="v2-btn teal"
                      onClick={() => onOpenInorganicChain(dailyInorganicItem.id)}
                    >
                      <Atom size={16} />
                      <span>Открыть схему</span>
                      <ArrowRight size={15} />
                    </button>
                    <button
                      type="button"
                      className="v2-btn secondary"
                      onClick={onOpenPeriodicTable}
                    >
                      <Grid3X3 size={16} />
                      <span>Таблица Менделеева</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="v2-daily-sub">Загрузка элемента дня…</div>
              )}
            </div>

            {/* Organic Synthesis Chain of the Day */}
            <div className="v2-daily-card is-accent">
              <div className="v2-daily-card-head">
                <span className="v2-kicker">Цепочка дня</span>
                {dailyOrganicItem?.isDrug && (
                  <span className="v2-daily-badge">Лекарство</span>
                )}
              </div>

              {dailyOrganicItem ? (
                <>
                  <div className="v2-daily-org-body">
                    <h2 className="v2-daily-title">{dailyOrganicItem.displayTitle}</h2>
                    <div className="v2-daily-sub">
                      {[dailyOrganicItem.author, dailyOrganicItem.year].filter(Boolean).join(' · ') ||
                        'Chemistry By Design'}
                    </div>
                    <button
                      type="button"
                      className="v2-daily-preview"
                      onClick={() => onOpenOrganicItem(dailyOrganicItem)}
                      aria-label={`Открыть синтез ${dailyOrganicItem.displayTitle}`}
                    >
                      {dailyOrganicPreview ? (
                        <ChemDiagramImage
                          chem={dailyOrganicPreview}
                          alt={dailyOrganicItem.displayTitle}
                          isDark={isDark}
                          adaptiveDark={adaptiveDark}
                        />
                      ) : (
                        <FlaskConical size={34} style={{ opacity: 0.3 }} />
                      )}
                    </button>
                  </div>

                  <div className="v2-track-actions">
                    <button
                      type="button"
                      className="v2-btn primary"
                      onClick={() => onOpenOrganicItem(dailyOrganicItem)}
                    >
                      <FlaskConical size={16} />
                      <span>Открыть синтез</span>
                      <ArrowRight size={15} />
                    </button>
                    <button
                      type="button"
                      className="v2-btn secondary"
                      onClick={onRandomOrganic}
                    >
                      <Dices size={16} />
                      <span>Случайный синтез</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="v2-daily-sub">Загрузка цепочки дня…</div>
              )}
            </div>
          </section>
        ) : (
          <>
        {/* Panoramic Pixel-Art Element Observatory */}
        <section className="v2-observatory-card" aria-label="Обсерватория химических элементов">
          <div className="v2-observatory-stage">
            <ElementGalaxyObservatory
              isDark={isDark}
              onSelectGalaxy={onSelectGalaxy}
              onOpenChain={onOpenInorganicChain}
            />
          </div>
        </section>

        {/* Primary Dual Study Tracks */}
        <section className="v2-tracks-grid">
          {/* Organic Total Synthesis Deck */}
          <div className="v2-track-card">
            <div className="v2-track-head">
              <div className="v2-track-title-row">
                <FlaskConical size={18} style={{ color: 'var(--v2-accent)', marginTop: 3, flexShrink: 0 }} />
                <div>
                  <h2 className="v2-track-title">Органический синтез</h2>
                  <div className="v2-track-sub">
                    {allItems.length.toLocaleString('ru-RU')} полных синтезов · Chemistry By Design
                  </div>
                </div>
              </div>
              <span className="v2-track-progress-pill" title="Изучено органических синтезов">
                {completedOrganic.size} / {allItems.length}
              </span>
            </div>

            <div className="v2-progress-track" aria-hidden="true">
              <div className="v2-progress-fill" style={{ width: `${Math.max(orgPct, completedOrganic.size > 0 ? 2 : 0)}%` }} />
            </div>

            <div className="v2-resume-list">
              {organicSlots.length > 0 ? (
                organicSlots.map((slot) => {
                  const preview = previewMap[slot.item.path] ?? repository.getCachedPreview(slot.item.path) ?? undefined;
                  const metaText =
                    slot.isHistory && slot.history && slot.history.totalSteps > 0
                      ? `Шаг ${Math.min(slot.history.lastStep + 1, slot.history.totalSteps)} из ${slot.history.totalSteps}`
                      : [slot.item.author, slot.item.year].filter(Boolean).join(' · ') ||
                        'Интерактивный атлас синтезов';
                  return (
                    <button
                      key={slot.item.path}
                      type="button"
                      className="v2-resume-card compact"
                      onClick={() => onOpenOrganicItem(slot.item)}
                    >
                      <div className="v2-resume-info">
                        <span className="v2-kicker">{slot.kicker}</span>
                        <span className="v2-resume-name">{slot.item.displayTitle}</span>
                        <span className="v2-resume-meta">{metaText}</span>
                      </div>
                      <div className="v2-resume-plate">
                        {preview ? (
                          <ChemDiagramImage
                            chem={preview}
                            alt={slot.item.displayTitle}
                            isDark={isDark}
                            adaptiveDark={adaptiveDark}
                          />
                        ) : (
                          <FlaskConical size={22} style={{ opacity: 0.35 }} />
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <button
                  type="button"
                  className="v2-resume-card compact"
                  onClick={() => onGoSection('organic')}
                >
                  <div className="v2-resume-info">
                    <span className="v2-kicker">Начать изучение</span>
                    <span className="v2-resume-name">Каталог синтезов</span>
                    <span className="v2-resume-meta">Интерактивный атлас синтезов</span>
                  </div>
                  <div className="v2-resume-plate">
                    <FlaskConical size={22} style={{ opacity: 0.35 }} />
                  </div>
                </button>
              )}
            </div>

            <div className="v2-track-actions">
              <button type="button" className="v2-btn primary" onClick={() => onGoSection('organic')}>
                <FlaskConical size={16} />
                <span>Открыть каталог</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="v2-btn secondary" onClick={onRandomOrganic}>
                <Dices size={16} />
                <span>Случайный синтез</span>
              </button>
            </div>
          </div>

          {/* Inorganic Element Chains Deck */}
          <div className="v2-track-card">
            <div className="v2-track-head">
              <div className="v2-track-title-row">
                <Atom size={18} style={{ color: 'var(--v2-teal)', marginTop: 3, flexShrink: 0 }} />
                <div>
                  <h2 className="v2-track-title">Неорганическая химия</h2>
                  <div className="v2-track-sub v2-track-sub-wrap">
                    <span>{inorganicItems.length} элементов и схем превращений</span>
                    <span className="v2-track-author-pill">Н.&nbsp;В.&nbsp;Мещеряков</span>
                  </div>
                </div>
              </div>
              <span className="v2-track-progress-pill" title="Изучено неорганических цепочек">
                {completedInorganic.size} / {inorganicItems.length}
              </span>
            </div>

            <div className="v2-progress-track" aria-hidden="true">
              <div
                className="v2-progress-fill"
                style={{
                  width: `${Math.max(inorgPct, completedInorganic.size > 0 ? 3 : 0)}%`,
                  background: 'var(--v2-teal)',
                }}
              />
            </div>

            <div className="v2-resume-list">
              {inorganicSlots.length > 0 ? (
                inorganicSlots.map((slot) => {
                  const star = STAR_BY_CHAIN_ID.get(slot.item.id);
                  return (
                    <button
                      key={slot.item.id}
                      type="button"
                      className="v2-resume-card compact"
                      onClick={() => onOpenInorganicChain(slot.item.id)}
                    >
                      <div className="v2-resume-info">
                        <span className="v2-kicker teal">{slot.kicker}</span>
                        <span className="v2-resume-name">{slot.item.title}</span>
                        <span className="v2-resume-meta">
                          {`${slot.item.xCount} веществ X · ${star?.visualLabel || slot.item.groupTitle}`}
                        </span>
                      </div>
                      <div className="v2-resume-el-plate">
                        {star && (
                          <ElementPixelIcon
                            visualKind={star.visualKind}
                            shape={star.shape}
                            colors={star.colors}
                            isDark={isDark}
                            size={24}
                          />
                        )}
                        <span
                          style={{
                            fontFamily: 'var(--v2-font-display)',
                            fontSize: 19,
                            fontWeight: 700,
                            color: 'var(--v2-teal)',
                          }}
                        >
                          {slot.item.element}
                        </span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <button
                  type="button"
                  className="v2-resume-card compact"
                  onClick={() => onGoSection('inorganic')}
                >
                  <div className="v2-resume-info">
                    <span className="v2-kicker teal">Начать с элемента</span>
                    <span className="v2-resume-name">Таблица и цепочки</span>
                    <span className="v2-resume-meta">Выберите элемент в таблице Менделеева</span>
                  </div>
                  <div className="v2-resume-el-plate">
                    <span
                      style={{
                        fontFamily: 'var(--v2-font-display)',
                        fontSize: 19,
                        fontWeight: 700,
                        color: 'var(--v2-teal)',
                      }}
                    >
                      El
                    </span>
                  </div>
                </button>
              )}
            </div>

            <div className="v2-track-actions">
              <button type="button" className="v2-btn teal" onClick={() => onGoSection('inorganic')}>
                <Atom size={16} />
                <span>Неорг. цепочки</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="v2-btn secondary" onClick={onOpenPeriodicTable}>
                <Grid3X3 size={16} />
                <span>Таблица Менделеева</span>
              </button>
            </div>
          </div>
        </section>
          </>
        )}
      </div>
    </div>
  );
};
