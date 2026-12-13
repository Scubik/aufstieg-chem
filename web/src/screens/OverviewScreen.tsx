import React, { useEffect, useState } from 'react';
import { Atom, Dices, FlaskConical } from 'lucide-react';
import type {
  CatalogItem,
  ChemBitmap,
  GalaxyId,
  HistoryEntry,
  InorganicChainMeta,
} from '../types/models';
import { repository } from '../data/cbydRepository';
import { ElementGalaxyObservatory } from '../components/ElementGalaxyObservatory';
import { ChemDiagramImage } from '../components/ChemDiagramImage';

interface OverviewScreenProps {
  lastOrganicItem: CatalogItem | null;
  lastOrganicHistory: HistoryEntry | null;
  lastInorganicItem: InorganicChainMeta | null;
  isDark: boolean;
  adaptiveDark: boolean;
  onSelectGalaxy: (galaxyId: GalaxyId) => void;
  onOpenInorganicChain: (chainId: string) => void;
  onGoOrganic: () => void;
  onGoInorganic: () => void;
  onRandomOrganic: () => void;
  onRandomInorganic: () => void;
  onOpenOrganicItem: (item: CatalogItem) => void;
}

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  lastOrganicItem,
  lastOrganicHistory,
  lastInorganicItem,
  isDark,
  adaptiveDark,
  onSelectGalaxy,
  onOpenInorganicChain,
  onGoOrganic,
  onGoInorganic,
  onRandomOrganic,
  onRandomInorganic,
  onOpenOrganicItem,
}) => {
  const [organicPreview, setOrganicPreview] = useState<ChemBitmap | undefined>(() =>
    lastOrganicItem ? repository.getCachedPreview(lastOrganicItem.path) : undefined,
  );

  useEffect(() => {
    if (!lastOrganicItem) {
      setOrganicPreview(undefined);
      return;
    }
    const cached = repository.getCachedPreview(lastOrganicItem.path);
    if (cached) {
      setOrganicPreview(cached);
      return;
    }
    let cancelled = false;
    repository.loadTargetPreview(lastOrganicItem.path).then((bmp) => {
      if (!cancelled) setOrganicPreview(bmp ?? undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [lastOrganicItem]);

  const organicStepText =
    lastOrganicHistory && lastOrganicHistory.totalSteps > 0
      ? `Шаг ${Math.min(lastOrganicHistory.lastStep + 1, lastOrganicHistory.totalSteps)} из ${lastOrganicHistory.totalSteps}`
      : lastOrganicItem
        ? [lastOrganicItem.author, lastOrganicItem.year].filter(Boolean).join(' · ')
        : 'Выбрать синтез';

  return (
    <div className="page-scroll">
      <div className="page-container">
        <section className="observatory-hero">
          <div className="observatory-sidebar">
            <div>
              <h1 className="hero-headline" style={{ marginTop: 0 }}>
                Тоталсинтезы и&nbsp;химия элементов
              </h1>
              <p className="hero-lead">
                Интерактивные цепочки по неорганической химии Н.&nbsp;В.&nbsp;Мещерякова и&nbsp;база
                полных органических синтезов Chemistry By Design.
              </p>
            </div>

            <div className="hero-continue-grid">
              <button
                type="button"
                className="hero-continue-btn"
                onClick={() => (lastOrganicItem ? onOpenOrganicItem(lastOrganicItem) : onGoOrganic())}
                title={
                  lastOrganicItem
                    ? `Продолжить: ${lastOrganicItem.displayTitle}`
                    : 'Открыть каталог органических синтезов'
                }
              >
                <div className="hero-continue-text">
                  <span className="hero-continue-kicker">Продолжить · Органика</span>
                  <span className="hero-continue-title">
                    {lastOrganicItem ? lastOrganicItem.displayTitle : 'Нет недавних'}
                  </span>
                  <span className="hero-continue-sub">{organicStepText}</span>
                </div>
                <div className="hero-continue-visual hero-continue-mol">
                  {lastOrganicItem && organicPreview ? (
                    <ChemDiagramImage
                      chem={organicPreview}
                      alt={lastOrganicItem.displayTitle}
                      isDark={isDark}
                      adaptiveDark={adaptiveDark}
                    />
                  ) : (
                    <FlaskConical size={20} style={{ opacity: 0.45 }} />
                  )}
                </div>
              </button>

              <button
                type="button"
                className="hero-continue-btn"
                onClick={() =>
                  lastInorganicItem ? onOpenInorganicChain(lastInorganicItem.id) : onGoInorganic()
                }
                title={
                  lastInorganicItem
                    ? `Продолжить: ${lastInorganicItem.title}`
                    : 'Открыть каталог неорганических цепочек'
                }
              >
                <div className="hero-continue-text">
                  <span className="hero-continue-kicker">Продолжить · Неорганика</span>
                  <span className="hero-continue-title">
                    {lastInorganicItem ? lastInorganicItem.title : 'Нет недавних'}
                  </span>
                  <span className="hero-continue-sub">
                    {lastInorganicItem ? `${lastInorganicItem.xCount} превращений` : 'Выбрать элемент'}
                  </span>
                </div>
                <div className="hero-continue-visual hero-continue-el">
                  {lastInorganicItem ? (
                    <span className="hero-continue-symbol mono">{lastInorganicItem.element}</span>
                  ) : (
                    <Atom size={20} style={{ opacity: 0.45 }} />
                  )}
                </div>
              </button>
            </div>

            <div className="hero-cta-row">
              <button type="button" className="btn-cta-secondary" onClick={onGoOrganic}>
                <FlaskConical size={16} />
                Органика
              </button>
              <button type="button" className="btn-cta-secondary" onClick={onGoInorganic}>
                <Atom size={16} />
                Неорганика
              </button>
              <button
                type="button"
                className="btn-cta-secondary"
                onClick={onRandomOrganic}
                title="Случайный органический синтез"
              >
                <Dices size={16} />
                Случайный синтез
              </button>
              <button
                type="button"
                className="btn-cta-secondary"
                onClick={onRandomInorganic}
                title="Случайная неорганическая цепочка"
              >
                <Dices size={16} />
                Случайный элемент
              </button>
            </div>
          </div>

          <ElementGalaxyObservatory
            isDark={isDark}
            onSelectGalaxy={onSelectGalaxy}
            onOpenChain={onOpenInorganicChain}
          />
        </section>
      </div>
    </div>
  );
};
