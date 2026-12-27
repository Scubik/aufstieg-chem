import { PeriodicPreview } from '../components/PeriodicPreview';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Atom,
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
  SvgMoleculeTuple,
} from '../../types/models';
import { repository } from '../../data/cbydRepository';
import { svgRepository } from '../../data/svgRepository';
import { ELEMENT_GALAXIES, type GalaxyElementStar } from '../../data/galaxies';
import { ElementGalaxyObservatory } from '../../components/ElementGalaxyObservatory';
import { ChemDiagramImage } from '../../components/ChemDiagramImage';
import { ElementPixelIcon } from '../components/ElementPixelIcon';

interface OverviewScreenV2Props {
  practice?:React.ReactNode;
  allItems: CatalogItem[];
  inorganicItems: InorganicChainMeta[];
  completedOrganic: Set<string>;
  completedInorganic: Set<string>;
  recentOrganic: Array<{ item: CatalogItem; history: HistoryEntry }>;
  recentInorganic: InorganicChainMeta[];
  isDark: boolean;
  adaptiveDark: boolean;
  useSvg?: boolean;
  onSelectGalaxy: (galaxyId: GalaxyId) => void;
  onOpenInorganicChain: (chainId: string) => void;
  onGoSection: (section: AppSection) => void;
  onRandomOrganic: () => void;
  onRandomInorganic: () => void;
  onOpenOrganicItem: (item: CatalogItem) => void;
  onOpenPeriodicTable: (z?:number) => void;
  onInfoToast?: (msg: string) => void;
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

const ruPlural = (n: number, one: string, few: string, many: string): string => {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
};

const formatXCount = (n: number) => `${n} ${ruPlural(n, 'вещество', 'вещества', 'веществ')} X`;

const STAR_BY_CHAIN_ID = new Map<string, GalaxyElementStar>();
for (const gal of ELEMENT_GALAXIES) {
  for (const st of gal.stars) {
    if (st.chainId) STAR_BY_CHAIN_ID.set(st.chainId, st);
  }
}

export const OverviewScreenV2: React.FC<OverviewScreenV2Props> = ({
  practice,
  allItems,
  inorganicItems,
  completedOrganic,
  completedInorganic,
  recentOrganic,
  recentInorganic,
  isDark,
  adaptiveDark,
  useSvg = true,
  onSelectGalaxy,
  onOpenInorganicChain,
  onGoSection,
  onRandomOrganic,
  onRandomInorganic,
  onOpenOrganicItem,
  onOpenPeriodicTable,
  onInfoToast,
}) => {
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
          kicker: !hasAnyHistory && slots.length === 0 ? 'Начать с элемента' : 'Рекомендуемый элемент',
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

  const [svgPreviewMap, setSvgPreviewMap] = useState<Record<string, SvgMoleculeTuple | undefined>>(() => {
    const init: Record<string, SvgMoleculeTuple | undefined> = {};
    if (!useSvg) return init;
    for (const slot of organicSlots) {
      init[slot.item.path] = svgRepository.getCachedTargetSvg(slot.item.path);
    }
    if (dailyOrganicItem) {
      init[dailyOrganicItem.path] = svgRepository.getCachedTargetSvg(dailyOrganicItem.path);
    }
    return init;
  });

  useEffect(() => {
    if (!useSvg) return;
    let cancelled = false;
    const paths = Array.from(
      new Set([
        ...organicSlots.map((s) => s.item.path),
        ...(dailyOrganicItem ? [dailyOrganicItem.path] : []),
      ]),
    );
    const immediate: Record<string, SvgMoleculeTuple | undefined> = {};
    const toLoad: string[] = [];
    for (const p of paths) {
      const cached = svgRepository.getCachedTargetSvg(p);
      if (cached) immediate[p] = cached;
      else toLoad.push(p);
    }
    if (Object.keys(immediate).length > 0) {
      setSvgPreviewMap((prev) => ({ ...prev, ...immediate }));
    }
    if (toLoad.length === 0) return;
    Promise.all(
      toLoad.map((p) => svgRepository.loadTargetSvg(p).then((tup) => [p, tup ?? undefined] as const)),
    ).then((entries) => {
      if (cancelled) return;
      setSvgPreviewMap((prev) => {
        const next = { ...prev };
        for (const [p, tup] of entries) next[p] = tup;
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [organicPathKey, organicSlots, dailyOrganicItem, useSvg]);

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
  const dailyOrganicSvg = dailyOrganicItem && useSvg
    ? svgPreviewMap[dailyOrganicItem.path] ?? svgRepository.getCachedTargetSvg(dailyOrganicItem.path)
    : undefined;

  return (
    <div className="v2-scroll">
      <div className="v2-container">
        {/* Panoramic Pixel-Art Element Observatory */}
        <section className="v2-observatory-card" aria-label="Обсерватория химических элементов">
          <div className="v2-observatory-stage">
            <ElementGalaxyObservatory
              isDark={isDark}
              onSelectGalaxy={onSelectGalaxy}
              onOpenChain={onOpenInorganicChain}
              onInfoToast={onInfoToast}
            />
          </div>
        </section>

        {practice}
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
                  const svgTuple = useSvg
                    ? svgPreviewMap[slot.item.path] ?? svgRepository.getCachedTargetSvg(slot.item.path)
                    : undefined;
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
                        {preview || svgTuple ? (
                          <ChemDiagramImage
                            chem={preview}
                            svgTuple={useSvg ? svgTuple : null}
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
                    <span>
                      {inorganicItems.length} {ruPlural(inorganicItems.length, 'элемент', 'элемента', 'элементов')} и {ruPlural(inorganicItems.length, 'схема', 'схемы', 'схем')} превращений
                    </span>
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
                          {`${formatXCount(slot.item.xCount)} · ${star?.visualLabel || slot.item.groupTitle}`}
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
              <button type="button" className="v2-btn secondary" onClick={()=>onOpenPeriodicTable()}>
                <Grid3X3 size={16} />
                <span>Таблица Менделеева</span>
              </button>
            </div>
          </div>
        </section>

        {/* Daily Spotlight Cards matching the dual track card style */}
        <section className="v2-tracks-grid" aria-label="Цепочка дня и элемент дня">
          {/* Synthesis Chain of the Day */}
          <div className="v2-track-card">
            <div className="v2-track-head">
              <div className="v2-track-title-row">
                <Sparkles size={18} style={{ color: 'var(--v2-accent)', marginTop: 3, flexShrink: 0 }} />
                <div>
                  <h2 className="v2-track-title">Цепочка дня</h2>
                  <div className="v2-track-sub">
                    {dailyOrganicItem
                      ? [dailyOrganicItem.author, dailyOrganicItem.year].filter(Boolean).join(' · ') ||
                        'Chemistry By Design'
                      : 'Органический синтез дня'}
                  </div>
                </div>
              </div>
              <span className="v2-track-progress-pill">{todayLabel}</span>
            </div>

            <div className="v2-progress-track" aria-hidden="true">
              <div className="v2-progress-fill" style={{ width: '100%', opacity: 0.25 }} />
            </div>

            {dailyOrganicItem && (
              <button
                type="button"
                className="v2-resume-card compact"
                onClick={() => onOpenOrganicItem(dailyOrganicItem)}
              >
                <div className="v2-resume-info">
                  <span className="v2-kicker">
                    {dailyOrganicItem.isDrug ? 'Лекарство · выбор дня' : 'Выбор дня'}
                  </span>
                  <span className="v2-resume-name">{dailyOrganicItem.displayTitle}</span>
                  <span className="v2-resume-meta">
                    {[dailyOrganicItem.author, dailyOrganicItem.year].filter(Boolean).join(' · ') ||
                      'Интерактивный атлас синтезов'}
                  </span>
                </div>
                <div className="v2-resume-plate">
                  {dailyOrganicPreview || dailyOrganicSvg ? (
                    <ChemDiagramImage
                      chem={dailyOrganicPreview}
                      svgTuple={useSvg ? dailyOrganicSvg : null}
                      alt={dailyOrganicItem.displayTitle}
                      isDark={isDark}
                      adaptiveDark={adaptiveDark}
                    />
                  ) : (
                    <FlaskConical size={22} style={{ opacity: 0.35 }} />
                  )}
                </div>
              </button>
            )}

            <div className="v2-track-actions">
              <button
                type="button"
                className="v2-btn primary"
                onClick={() =>
                  dailyOrganicItem ? onOpenOrganicItem(dailyOrganicItem) : onGoSection('organic')
                }
              >
                <FlaskConical size={16} />
                <span>Открыть синтез</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="v2-btn secondary" onClick={onRandomOrganic}>
                <Dices size={16} />
                <span>Случайный синтез</span>
              </button>
            </div>
          </div>

          {/* Element of the Day */}
          <div className="v2-track-card">
            <div className="v2-track-head">
              <div className="v2-track-title-row">
                <Sparkles size={18} style={{ color: 'var(--v2-teal)', marginTop: 3, flexShrink: 0 }} />
                <div>
                  <h2 className="v2-track-title">Элемент дня</h2>
                  <div className="v2-track-sub v2-track-sub-wrap">
                    <span>Неорганическая химия</span>
                    <span className="v2-track-author-pill">Н.&nbsp;В.&nbsp;Мещеряков</span>
                  </div>
                </div>
              </div>
              <span className="v2-track-progress-pill">{todayLabel}</span>
            </div>

            <div className="v2-progress-track" aria-hidden="true">
              <div
                className="v2-progress-fill"
                style={{ width: '100%', background: 'var(--v2-teal)', opacity: 0.28 }}
              />
            </div>

            {dailyInorganicItem && (
              <button
                type="button"
                className="v2-resume-card compact"
                onClick={() => onOpenInorganicChain(dailyInorganicItem.id)}
              >
                <div className="v2-resume-info">
                  <span className="v2-kicker teal">Выбор дня</span>
                  <span className="v2-resume-name">{dailyInorganicItem.title}</span>
                  <span className="v2-resume-meta">
                    {`${formatXCount(dailyInorganicItem.xCount)} · ${dailyStar?.visualLabel || dailyInorganicItem.groupTitle}`}
                  </span>
                </div>
                <div className="v2-resume-el-plate">
                  {dailyStar && (
                    <ElementPixelIcon
                      visualKind={dailyStar.visualKind}
                      shape={dailyStar.shape}
                      colors={dailyStar.colors}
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
                    {dailyInorganicItem.element}
                  </span>
                </div>
              </button>
            )}

            <div className="v2-track-actions">
              <button
                type="button"
                className="v2-btn teal"
                onClick={() =>
                  dailyInorganicItem
                    ? onOpenInorganicChain(dailyInorganicItem.id)
                    : onGoSection('inorganic')
                }
              >
                <Atom size={16} />
                <span>Открыть схему</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="v2-btn secondary" onClick={onRandomInorganic}>
                <Dices size={16} />
                <span>Случайный элемент</span>
              </button>
            </div>
          </div>
        </section>
        <PeriodicPreview items={inorganicItems} completed={completedInorganic} onOpen={onOpenPeriodicTable}/>
      </div>
    </div>
  );
};
