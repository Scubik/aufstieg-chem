import React, { useEffect, useState } from 'react';
import { ArrowRight, Atom, Dices, FlaskConical } from 'lucide-react';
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
        : 'Откройте любой синтез из каталога';

  return (
    <div className="page-scroll">
      <div className="page-container home-container">
        <section className="home-stage-card" aria-label="Интерактивная карта элементов">
          <div className="home-stage-canvas">
            <ElementGalaxyObservatory
              isDark={isDark}
              onSelectGalaxy={onSelectGalaxy}
              onOpenChain={onOpenInorganicChain}
            />
          </div>
        </section>

        <section className="home-decks-grid">
          <div className="home-deck-card">
            <div className="home-deck-head">
              <div className="home-deck-title-group">
                <FlaskConical size={18} className="home-deck-icon" />
                <div>
                  <h2 className="home-deck-title">Органический синтез</h2>
                  <div className="home-deck-sub">Полные синтезы Chemistry By Design</div>
                </div>
              </div>
              <button type="button" className="home-deck-link" onClick={onGoOrganic}>
                <span>Каталог</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <button
              type="button"
              className="home-resume-btn"
              onClick={() => (lastOrganicItem ? onOpenOrganicItem(lastOrganicItem) : onGoOrganic())}
              title={
                lastOrganicItem
                  ? `Продолжить: ${lastOrganicItem.displayTitle}`
                  : 'Открыть каталог органических синтезов'
              }
            >
              <div className="home-resume-text">
                <span className="home-resume-kicker">
                  {lastOrganicItem ? 'Продолжить синтез' : 'Начать изучение'}
                </span>
                <span className="home-resume-title">
                  {lastOrganicItem ? lastOrganicItem.displayTitle : 'Нет недавних синтезов'}
                </span>
                <span className="home-resume-sub">{organicStepText}</span>
              </div>
              <div className="home-resume-visual home-resume-mol">
                {lastOrganicItem && organicPreview ? (
                  <ChemDiagramImage
                    chem={organicPreview}
                    alt={lastOrganicItem.displayTitle}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                  />
                ) : (
                  <FlaskConical size={22} style={{ opacity: 0.4 }} />
                )}
              </div>
            </button>

            <div className="home-deck-actions">
              <button type="button" className="btn-cta-secondary" onClick={onGoOrganic}>
                <FlaskConical size={15} />
                Открыть каталог
              </button>
              <button
                type="button"
                className="btn-cta-secondary"
                onClick={onRandomOrganic}
                title="Случайный органический синтез"
              >
                <Dices size={15} />
                Случайный синтез
              </button>
            </div>
          </div>

          <div className="home-deck-card">
            <div className="home-deck-head">
              <div className="home-deck-title-group">
                <Atom size={18} className="home-deck-icon" />
                <div>
                  <h2 className="home-deck-title">Неорганическая химия</h2>
                  <div className="home-deck-sub">Цепочки элементов Н.&nbsp;В.&nbsp;Мещерякова</div>
                </div>
              </div>
              <button type="button" className="home-deck-link" onClick={onGoInorganic}>
                <span>Каталог</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <button
              type="button"
              className="home-resume-btn"
              onClick={() =>
                lastInorganicItem ? onOpenInorganicChain(lastInorganicItem.id) : onGoInorganic()
              }
              title={
                lastInorganicItem
                  ? `Продолжить: ${lastInorganicItem.title}`
                  : 'Открыть каталог неорганических цепочек'
              }
            >
              <div className="home-resume-text">
                <span className="home-resume-kicker">
                  {lastInorganicItem ? 'Продолжить цепочку' : 'Начать изучение'}
                </span>
                <span className="home-resume-title">
                  {lastInorganicItem ? lastInorganicItem.title : 'Нет недавних цепочек'}
                </span>
                <span className="home-resume-sub">
                  {lastInorganicItem
                    ? `${lastInorganicItem.xCount} превращений`
                    : 'Выберите элемент на карте или в каталоге'}
                </span>
              </div>
              <div className="home-resume-visual home-resume-el">
                {lastInorganicItem ? (
                  <span className="home-resume-symbol mono">{lastInorganicItem.element}</span>
                ) : (
                  <Atom size={22} style={{ opacity: 0.4 }} />
                )}
              </div>
            </button>

            <div className="home-deck-actions">
              <button type="button" className="btn-cta-secondary" onClick={onGoInorganic}>
                <Atom size={15} />
                Открыть каталог
              </button>
              <button
                type="button"
                className="btn-cta-secondary"
                onClick={onRandomInorganic}
                title="Случайная неорганическая цепочка"
              >
                <Dices size={15} />
                Случайный элемент
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
