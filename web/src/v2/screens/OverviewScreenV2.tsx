import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Dices,
  FlaskConical,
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
  lastOrganicItem: CatalogItem | null;
  lastOrganicHistory: HistoryEntry | null;
  lastInorganicItem: InorganicChainMeta | null;
  isDark: boolean;
  adaptiveDark: boolean;
  onSelectGalaxy: (galaxyId: GalaxyId) => void;
  onOpenInorganicChain: (chainId: string) => void;
  onGoSection: (section: AppSection) => void;
  onRandomOrganic: () => void;
  onRandomInorganic: () => void;
  onOpenOrganicItem: (item: CatalogItem) => void;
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
  lastOrganicItem,
  lastOrganicHistory,
  lastInorganicItem,
  isDark,
  adaptiveDark,
  onSelectGalaxy,
  onOpenInorganicChain,
  onGoSection,
  onRandomOrganic,
  onRandomInorganic,
  onOpenOrganicItem,
}) => {
  // Deterministic daily spotlight molecule & element based on current calendar day
  const daySeed = useMemo(() => {
    const now = new Date();
    return now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
  }, []);

  const moleculeOfDay = useMemo(() => {
    if (allItems.length === 0) return null;
    const idx = (daySeed * 2654435761) >>> 0;
    return allItems[idx % allItems.length];
  }, [allItems, daySeed]);

  const elementOfDay = useMemo(() => {
    if (inorganicItems.length === 0) return null;
    const idx = ((daySeed + 17) * 2246822519) >>> 0;
    return inorganicItems[idx % inorganicItems.length];
  }, [inorganicItems, daySeed]);

  const resumeOrganicTarget = lastOrganicItem ?? moleculeOfDay;

  const [resumePreview, setResumePreview] = useState<ChemBitmap | undefined>(() =>
    resumeOrganicTarget ? repository.getCachedPreview(resumeOrganicTarget.path) : undefined,
  );

  useEffect(() => {
    if (!resumeOrganicTarget) {
      setResumePreview(undefined);
      return;
    }
    const cached = repository.getCachedPreview(resumeOrganicTarget.path);
    if (cached) {
      setResumePreview(cached);
      return;
    }
    let cancelled = false;
    repository.loadTargetPreview(resumeOrganicTarget.path).then((bmp) => {
      if (!cancelled) setResumePreview(bmp ?? undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [resumeOrganicTarget]);

  const resumeInorganicTarget = lastInorganicItem ?? elementOfDay;
  const resumeStar = resumeInorganicTarget ? STAR_BY_CHAIN_ID.get(resumeInorganicTarget.id) : undefined;

  const organicStepText =
    lastOrganicItem && lastOrganicHistory && lastOrganicHistory.totalSteps > 0
      ? `Шаг ${Math.min(lastOrganicHistory.lastStep + 1, lastOrganicHistory.totalSteps)} из ${lastOrganicHistory.totalSteps}`
      : resumeOrganicTarget
        ? [resumeOrganicTarget.author, resumeOrganicTarget.year].filter(Boolean).join(' · ')
        : 'Интерактивный атлас синтезов';

  const orgPct =
    allItems.length > 0 ? Math.min(100, (completedOrganic.size / allItems.length) * 100) : 0;
  const inorgPct =
    inorganicItems.length > 0
      ? Math.min(100, (completedInorganic.size / inorganicItems.length) * 100)
      : 0;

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

            <button
              type="button"
              className="v2-resume-card"
              onClick={() =>
                resumeOrganicTarget ? onOpenOrganicItem(resumeOrganicTarget) : onGoSection('organic')
              }
            >
              <div className="v2-resume-info">
                <span className="v2-kicker">
                  {lastOrganicItem ? 'Продолжить синтез' : 'Начать изучение'}
                </span>
                <span className="v2-resume-name">
                  {resumeOrganicTarget ? resumeOrganicTarget.displayTitle : 'Каталог синтезов'}
                </span>
                <span className="v2-resume-meta">{organicStepText}</span>
              </div>
              <div className="v2-resume-plate">
                {resumeOrganicTarget && resumePreview ? (
                  <ChemDiagramImage
                    chem={resumePreview}
                    alt={resumeOrganicTarget.displayTitle}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                  />
                ) : (
                  <FlaskConical size={24} style={{ opacity: 0.35 }} />
                )}
              </div>
            </button>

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
                  <div className="v2-track-sub">
                    {inorganicItems.length} элементов и схем превращений · Н.&nbsp;В.&nbsp;Мещеряков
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

            <button
              type="button"
              className="v2-resume-card"
              onClick={() =>
                resumeInorganicTarget
                  ? onOpenInorganicChain(resumeInorganicTarget.id)
                  : onGoSection('inorganic')
              }
            >
              <div className="v2-resume-info">
                <span className="v2-kicker teal">
                  {lastInorganicItem ? 'Продолжить цепочку' : 'Начать с элемента'}
                </span>
                <span className="v2-resume-name">
                  {resumeInorganicTarget ? resumeInorganicTarget.title : 'Таблица и цепочки'}
                </span>
                <span className="v2-resume-meta">
                  {resumeInorganicTarget
                    ? `${resumeInorganicTarget.xCount} веществ X · ${resumeStar?.visualLabel || resumeInorganicTarget.groupTitle}`
                    : 'Выберите элемент в таблице Менделеева'}
                </span>
              </div>
              <div className="v2-resume-el-plate">
                {resumeStar && (
                  <ElementPixelIcon
                    visualKind={resumeStar.visualKind}
                    shape={resumeStar.shape}
                    colors={resumeStar.colors}
                    isDark={isDark}
                    size={28}
                  />
                )}
                <span
                  style={{
                    fontFamily: 'var(--v2-font-display)',
                    fontSize: 21,
                    fontWeight: 700,
                    color: 'var(--v2-teal)',
                  }}
                >
                  {resumeInorganicTarget?.element || 'El'}
                </span>
              </div>
            </button>

            <div className="v2-track-actions">
              <button type="button" className="v2-btn teal" onClick={() => onGoSection('inorganic')}>
                <Atom size={16} />
                <span>Таблица и каталог</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="v2-btn secondary" onClick={onRandomInorganic}>
                <Dices size={16} />
                <span>Случайный элемент</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
