import { REACTION_MAP, reactionColorById, reactionStyleById } from '../../data/namedReactions';
import { StatusBadge } from '../../Membership';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  GitBranch,
  Hand,
  Heart,
  Info,
  List,
  Pill,
  X,
  ZoomIn,
} from 'lucide-react';
import type { CatalogItem, ChemBitmap, SequenceModel, StepModel, ViewMode } from '../../types/models';
import { ChemDiagramImage, ZoomableImageDialog } from '../../components/ChemDiagramImage';
import { SnakeCanvasView } from '../../screens/SnakeCanvasView';
import { pluralSteps } from '../../pdf/pdfExporter';
import { hapticLight, openExternalUrl } from '../../utils/telegram';

interface SynthesisScreenV2Props {
  item: CatalogItem;
  activeSeq: SequenceModel | null;
  isInSubsequence: boolean;
  isLoading: boolean;
  error: string | null;
  isExportingPdf: boolean;
  defaultViewMode: ViewMode;
  isFavorite: boolean;
  isCompleted: boolean;
  isDark: boolean;
  adaptiveDark: boolean;
  onBack: () => void;
  onToggleFavorite: () => void;
  onToggleCompleted: () => void;
  onExportPdf: (revealed: Set<number>) => void;
  onPushSubsequence: (sub: SequenceModel) => void;
  onStepChanged: (stepIndex: number) => void;
  highlightedSteps?: Record<number, string[]>;
  activeHighlightReaction?: string | null;
  onMoleculeContextMenu?: (slotKey: string, clientX: number, clientY: number, title: string) => void;
}

export const SynthesisScreenV2: React.FC<SynthesisScreenV2Props> = ({
  item,
  activeSeq,
  isInSubsequence,
  isLoading,
  error,
  isExportingPdf,
  defaultViewMode,
  isFavorite,
  isCompleted,
  isDark,
  adaptiveDark,
  onBack,
  onToggleFavorite,
  onToggleCompleted,
  onExportPdf,
  onPushSubsequence,
  onStepChanged,
  highlightedSteps,
  activeHighlightReaction = null,
  onMoleculeContextMenu,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);
  const [revealedSchemeNodes, setRevealedSchemeNodes] = useState<Set<number>>(new Set());
  const [showPdfDialog, setShowPdfDialog] = useState(false);
  const [showInfoSheet, setShowInfoSheet] = useState(false);
  const [zoomed, setZoomed] = useState<{ chem: ChemBitmap; title: string } | null>(null);
  const [namedReaction, setNamedReaction] = useState<ChemBitmap | null>(null);

  useEffect(() => {
    setViewMode(defaultViewMode);
  }, [item.path, defaultViewMode]);

  useEffect(() => {
    setRevealedSchemeNodes(new Set());
  }, [activeSeq]);

  const anyModalOpen = Boolean(showPdfDialog || showInfoSheet || zoomed || namedReaction);

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (zoomed) setZoomed(null);
      else if (namedReaction) setNamedReaction(null);
      else if (showPdfDialog) setShowPdfDialog(false);
      else if (showInfoSheet) setShowInfoSheet(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen, zoomed, namedReaction, showPdfDialog, showInfoSheet]);

  const title = activeSeq?.name.trim() || item.displayTitle;
  const metaParts: string[] = [];
  if (isInSubsequence) metaParts.push('Подсинтез');
  if (item.author.trim()) metaParts.push(item.author);
  if (item.year.trim()) metaParts.push(item.year);
  if (activeSeq) metaParts.push(`${activeSeq.steps.length} ${pluralSteps(activeSeq.steps.length)}`);
  const meta = metaParts.join(' · ');

  let decodedDoi = activeSeq?.doi ?? '';
  if (decodedDoi) {
    try {
      decodedDoi = decodeURIComponent(decodedDoi);
    } catch {
      // keep raw
    }
  }

  return (
    <div className="v2-root">
      <div className="v2-studio-shell">
        <header className="v2-studio-bar">
          <div className="v2-studio-bar-inner">
            <div className="v2-studio-title-wrap">
              <button
                type="button"
                className="v2-icon-btn"
                onClick={onBack}
                aria-label="Назад"
                title={isInSubsequence ? 'Вернуться к основному синтезу' : 'Назад в каталог'}
              >
                <ArrowLeft size={18} />
              </button>

              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="v2-studio-title">{title}</div>
                  {item.isDrug && !isInSubsequence && (
                    <span className="v2-tag-drug">
                      <Pill size={11} />
                      <span>{item.drug}</span>
                    </span>
                  )}
                </div>
                {meta && <div className="v2-studio-meta">{meta}</div>}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <StatusBadge />
              <div className="v2-segmented">
                <button
                  type="button"
                  className={`v2-seg-item ${viewMode === 'feed' ? 'active' : ''}`}
                  onClick={() => setViewMode('feed')}
                >
                  <List size={14} />
                  <span>Лента</span>
                </button>
                <button
                  type="button"
                  className={`v2-seg-item ${viewMode === 'canvas' ? 'active' : ''}`}
                  onClick={() => setViewMode('canvas')}
                >
                  <GitBranch size={14} />
                  <span>Схема</span>
                </button>
              </div>

              <button
                type="button"
                className="v2-icon-btn"
                onClick={() => {
                  hapticLight();
                  onToggleFavorite();
                }}
                aria-label="Избранное"
                title={isFavorite ? 'В избранном' : 'Добавить в избранное'}
              >
                <Heart
                  size={17}
                  color={isFavorite ? 'var(--v2-rose)' : 'currentColor'}
                  fill={isFavorite ? 'var(--v2-rose)' : 'none'}
                />
              </button>

              <button
                type="button"
                className={`v2-pill-btn ${isCompleted ? 'tonal' : ''}`}
                onClick={() => {
                  hapticLight();
                  onToggleCompleted();
                }}
                title="Отметить синтез изученным"
              >
                {isCompleted ? (
                  <CheckCircle2 size={15} color="var(--v2-teal)" />
                ) : (
                  <Circle size={15} />
                )}
                <span>{isCompleted ? 'Изучено' : 'Отметить'}</span>
              </button>

              <button
                type="button"
                className="v2-icon-btn"
                disabled={!activeSeq || isExportingPdf}
                onClick={() => setShowPdfDialog(true)}
                aria-label="Экспорт в PDF"
                title="Скачать PDF-флешкарту A4"
              >
                <FileDown size={17} />
              </button>

              <button
                type="button"
                className="v2-icon-btn"
                onClick={() => setShowInfoSheet(true)}
                aria-label="Источник и DOI"
                title="Библиография и DOI статьи"
              >
                <Info size={17} />
              </button>
            </div>
          </div>
        </header>

        {isLoading ? (
          <div className="center-screen">
            <div className="spinner" />
            <div style={{ fontSize: 14, color: 'var(--v2-ink-muted)' }}>
              Загрузка синтеза…
            </div>
          </div>
        ) : error ? (
          <div className="center-screen">
            <div style={{ color: 'var(--v2-error)', fontSize: 15, fontWeight: 600 }}>{error}</div>
          </div>
        ) : activeSeq ? (
          viewMode === 'feed' ? (
            <ReactionTimelineFeed
              sequence={activeSeq}
              isDark={isDark}
              adaptiveDark={adaptiveDark}
              onOpenZoom={(chem, zTitle) => setZoomed({ chem, title: zTitle })}
              onOpenNamedReaction={setNamedReaction}
              onOpenSubsequence={onPushSubsequence}
              onStepChanged={onStepChanged}
              highlightedSteps={highlightedSteps}
              activeHighlightReaction={activeHighlightReaction}
              onMoleculeContextMenu={onMoleculeContextMenu}
              modalOpen={anyModalOpen}
            />
          ) : (
            <SnakeCanvasView
              sequence={activeSeq}
              revealedNodes={revealedSchemeNodes}
              isDark={isDark}
              adaptiveDark={adaptiveDark}
              onRevealedNodesChange={setRevealedSchemeNodes}
              highlightedSteps={highlightedSteps}
              activeHighlightReaction={activeHighlightReaction}
              onNodeContextMenu={
                onMoleculeContextMenu
                  ? (slotKey, cx, cy) =>
                      onMoleculeContextMenu(
                        slotKey,
                        cx,
                        cy,
                        slotKey === 's' ? 'Исходный субстрат' : `Продукт стадии ${Number(slotKey) + 1}`,
                      )
                  : undefined
              }
            />
          )
        ) : null}

        {/* PDF Export Dialog */}
        {showPdfDialog && activeSeq && (
          <div className="modal-backdrop" onClick={() => setShowPdfDialog(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div style={{ fontSize: 17.5, fontWeight: 700, fontFamily: 'var(--v2-font-display)' }}>
                Экспорт PDF-флешкарты (A4)
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)', lineHeight: 1.5 }}>
                {revealedSchemeNodes.size > 0
                  ? `На интерактивной схеме открыто узлов: ${revealedSchemeNodes.size}. Второй лист документа всегда содержит полную схему с ответами.`
                  : 'Первый лист — тренировочная схема с пропусками, второй лист — полный ключ со всеми реагентами и интермедиатами.'}
              </div>
              <button
                type="button"
                className="v2-btn primary"
                style={{ width: '100%', opacity: revealedSchemeNodes.size === 0 ? 0.5 : 1 }}
                disabled={revealedSchemeNodes.size === 0}
                onClick={() => {
                  setShowPdfDialog(false);
                  onExportPdf(revealedSchemeNodes);
                }}
              >
                {revealedSchemeNodes.size > 0
                  ? `С открытыми подсказками (${revealedSchemeNodes.size})`
                  : 'С открытыми подсказками (нет открытых)'}
              </button>
              <button
                type="button"
                className="v2-btn secondary"
                style={{ width: '100%' }}
                onClick={() => {
                  setShowPdfDialog(false);
                  onExportPdf(new Set());
                }}
              >
                Чистый бланк без подсказок
              </button>
              <button
                type="button"
                style={{
                  alignSelf: 'flex-end',
                  color: 'var(--v2-ink-muted)',
                  fontWeight: 600,
                  padding: '6px 10px',
                }}
                onClick={() => setShowPdfDialog(false)}
              >
                Отмена
              </button>
            </div>
          </div>
        )}

        {/* Named Reaction Modal */}
        {namedReaction && (
          <div className="modal-backdrop" onClick={() => setNamedReaction(null)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="v2-stage-badge amber">
                  <BookOpen size={13} />
                  Именная реакция
                </span>
                <button type="button" className="v2-icon-btn" onClick={() => setNamedReaction(null)}>
                  <X size={16} />
                </button>
              </div>
              <div
                style={{
                  maxHeight: 320,
                  padding: 12,
                  borderRadius: 14,
                  background: 'var(--v2-plate-bg)',
                  border: '1px solid var(--v2-border)',
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                <ChemDiagramImage
                  chem={namedReaction}
                  alt="Именная реакция"
                  isDark={isDark}
                  adaptiveDark={adaptiveDark}
                />
              </div>
            </div>
          </div>
        )}

        {/* Info / Citation / DOI Sheet */}
        {showInfoSheet && activeSeq && (
          <div className="sheet-backdrop" onClick={() => setShowInfoSheet(false)}>
            <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 17.5, fontWeight: 700, fontFamily: 'var(--v2-font-display)' }}>
                  {title}
                </div>
                <button type="button" className="v2-icon-btn" onClick={() => setShowInfoSheet(false)}>
                  <X size={16} />
                </button>
              </div>

              <div className="v2-mini-stats-list">
                {item.author && (
                  <div className="v2-mini-stat-box">
                    <span className="v2-mini-stat-lbl">Научная группа</span>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{item.author}</span>
                  </div>
                )}
                {item.year && (
                  <div className="v2-mini-stat-box">
                    <span className="v2-mini-stat-lbl">Год публикации</span>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{item.year}</span>
                  </div>
                )}
                <div className="v2-mini-stat-box">
                  <span className="v2-mini-stat-lbl">Число стадий</span>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{activeSeq.steps.length}</span>
                </div>
                {item.drug && (
                  <div className="v2-mini-stat-box">
                    <span className="v2-mini-stat-lbl">Применение</span>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{item.drug}</span>
                  </div>
                )}
              </div>

              {activeSeq.citation && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--v2-ink-muted)' }}>
                    Оригинальная ссылка:
                  </div>
                  <div
                    style={{
                      background: 'var(--v2-plate-bg)',
                      border: '1px solid var(--v2-border)',
                      borderRadius: 12,
                      padding: 12,
                      maxHeight: 140,
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    <ChemDiagramImage
                      chem={activeSeq.citation}
                      alt="Citation"
                      isDark={isDark}
                      adaptiveDark={adaptiveDark}
                    />
                  </div>
                </div>
              )}

              {decodedDoi && (
                <button
                  type="button"
                  className="v2-btn primary"
                  style={{ width: '100%' }}
                  onClick={() => openExternalUrl(`https://doi.org/${decodedDoi}`)}
                >
                  <ExternalLink size={16} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Открыть публикацию (doi:{decodedDoi})
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {zoomed && (
          <ZoomableImageDialog
            chem={zoomed.chem}
            title={zoomed.title}
            isDark={isDark}
            adaptiveDark={adaptiveDark}
            onClose={() => setZoomed(null)}
          />
        )}
      </div>
    </div>
  );
};

interface ReactionTimelineFeedProps {
  sequence: SequenceModel;
  isDark: boolean;
  adaptiveDark: boolean;
  onOpenZoom: (chem: ChemBitmap, title: string) => void;
  onOpenNamedReaction: (chem: ChemBitmap) => void;
  onOpenSubsequence: (sub: SequenceModel) => void;
  onStepChanged: (stepIndex: number) => void;
  highlightedSteps?: Record<number, string[]>;
  activeHighlightReaction?: string | null;
  onMoleculeContextMenu?: (slotKey: string, clientX: number, clientY: number, title: string) => void;
  modalOpen?: boolean;
}

const ReactionTimelineFeed: React.FC<ReactionTimelineFeedProps> = ({
  sequence,
  isDark,
  adaptiveDark,
  onOpenZoom,
  onOpenNamedReaction,
  onOpenSubsequence,
  onStepChanged,
  highlightedSteps,
  activeHighlightReaction = null,
  onMoleculeContextMenu,
  modalOpen = false,
}) => {
  const steps = sequence.steps;
  const [revealedReagents, setRevealedReagents] = useState<Set<number>>(new Set());
  const [revealedProducts, setRevealedProducts] = useState<Set<number>>(new Set());

  useEffect(() => {
    setRevealedReagents(new Set());
    setRevealedProducts(new Set());
  }, [sequence]);

  const intermediateIndices = useMemo(
    () => (steps.length > 1 ? Array.from({ length: steps.length - 1 }, (_, i) => i) : []),
    [steps.length],
  );

  const totalHiddenBlocks = steps.length + intermediateIndices.length;
  const revealedBlocksCount = revealedReagents.size + revealedProducts.size;
  const allShown = totalHiddenBlocks > 0 && revealedBlocksCount >= totalHiddenBlocks;

  const toggleAll = useCallback(() => {
    hapticLight();
    if (allShown) {
      setRevealedReagents(new Set());
      setRevealedProducts(new Set());
    } else {
      setRevealedReagents(new Set(steps.map((_, i) => i)));
      setRevealedProducts(new Set(intermediateIndices));
    }
  }, [allShown, steps, intermediateIndices]);

  const revealNextHidden = useCallback(() => {
    for (let i = 0; i < steps.length; i++) {
      if (!revealedReagents.has(i)) {
        hapticLight();
        onStepChanged(i);
        setRevealedReagents((prev) => new Set(prev).add(i));
        return;
      }
      if (i < steps.length - 1 && !revealedProducts.has(i)) {
        hapticLight();
        onStepChanged(i);
        setRevealedProducts((prev) => new Set(prev).add(i));
        return;
      }
    }
  }, [steps.length, revealedReagents, revealedProducts, onStepChanged]);

  // Spacebar shortcut to reveal next hidden card step-by-step
  useEffect(() => {
    if (modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || target?.closest('[role="button"]')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        revealNextHidden();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [revealNextHidden, modalOpen]);

  const progressPct =
    totalHiddenBlocks > 0 ? Math.round((revealedBlocksCount / totalHiddenBlocks) * 100) : 100;

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="v2-studio-subtoolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 220 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--v2-ink-2)' }}>
            Открыто {revealedBlocksCount} из {totalHiddenBlocks}
          </span>
          <div className="v2-progress-track" style={{ maxWidth: 180 }}>
            <div className="v2-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {!allShown && (
            <button type="button" className="v2-pill-btn tonal" onClick={revealNextHidden}>
              <Hand size={14} />
              <span>Следующий шаг</span>
              <span className="v2-kbd v2-kbd-desktop-only" style={{ marginLeft: 2 }}>Space</span>
            </button>
          )}
          <button type="button" className="v2-pill-btn" onClick={toggleAll}>
            {allShown ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{allShown ? 'Скрыть ответы' : 'Показать все'}</span>
          </button>
        </div>
      </div>

      <div className="v2-timeline-scroll">
        <div className="v2-timeline">
          {sequence.start && (
            <div
              className="v2-mol-stage-card"
              onContextMenu={(e) => {
                if (!onMoleculeContextMenu) return;
                e.preventDefault();
                onMoleculeContextMenu('s', e.clientX, e.clientY, 'Исходный субстрат');
              }}
            >
              <div className="v2-stage-card-head">
                <span className="v2-stage-badge">Исходный субстрат</span>
                <button
                  type="button"
                  className="v2-mini-action"
                  onClick={() => onOpenZoom(sequence.start!, 'Исходный субстрат')}
                  aria-label="Увеличить"
                >
                  <ZoomIn size={15} />
                </button>
              </div>
              <div className="v2-diagram-viewport">
                <ChemDiagramImage
                  chem={sequence.start}
                  alt="Исходный субстрат"
                  isDark={isDark}
                  adaptiveDark={adaptiveDark}
                />
              </div>
            </div>
          )}

          {steps.map((step: StepModel, idx: number) => {
            const isLast = idx === steps.length - 1;
            const reagentRevealed = revealedReagents.has(idx);
            const productRevealed = isLast || revealedProducts.has(idx);
            const stepRxns = highlightedSteps?.[idx];
            const hasStepRxn = Boolean(stepRxns && stepRxns.length > 0);
            const isFocusedRxn = Boolean(
              hasStepRxn && activeHighlightReaction && stepRxns!.includes(activeHighlightReaction),
            );

            return (
              <React.Fragment key={idx}>
                <div className="v2-step-connector" aria-hidden="true">
                  <ArrowDown size={18} />
                </div>

                {/* Reagents & Conditions Card */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    hapticLight();
                    onStepChanged(idx);
                    setRevealedReagents((prev) => {
                      const next = new Set(prev);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      return next;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStepChanged(idx);
                      setRevealedReagents((prev) => {
                        const next = new Set(prev);
                        if (next.has(idx)) next.delete(idx);
                        else next.add(idx);
                        return next;
                      });
                    }
                  }}
                  className={`v2-mol-stage-card clickable ${reagentRevealed ? '' : 'hidden-card'}`}
                  style={
                    hasStepRxn
                      ? {
                          borderColor: reactionColorById(isFocusedRxn ? activeHighlightReaction! : stepRxns![0], isDark),
                          borderWidth: isFocusedRxn ? 2 : 1,
                        }
                      : undefined
                  }
                >
                  <div className="v2-stage-card-head">
                    <span className="v2-stage-badge">
                      {isLast
                        ? `Финальная стадия ${idx + 1} · Условия`
                        : `Стадия ${idx + 1} из ${steps.length} · Условия`}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {stepRxns?.map((rxnName) => (
                        <button
                          key={rxnName}
                          type="button"
                          title={`${REACTION_MAP[rxnName]?.ru ?? rxnName} (${rxnName}) — нажмите, чтобы открыть реакцию`}
                          className="v2-stage-badge"
                          onClick={(e) => {
                            e.stopPropagation();
                            hapticLight();
                            onStepChanged(idx);
                            setRevealedReagents((prev) => new Set(prev).add(idx));
                            setRevealedProducts((prev) => {
                              const next = new Set(prev);
                              if (!isLast) next.add(idx);
                              return next;
                            });
                          }}
                          style={{
                            ...reactionStyleById(rxnName, isDark, activeHighlightReaction === rxnName),
                            whiteSpace: 'normal',
                            overflowWrap: 'anywhere',
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                          }}
                        >
                          <BookOpen size={12} />
                          <span>{REACTION_MAP[rxnName]?.ru ?? rxnName}</span>
                        </button>
                      ))}
                      {step.namedReaction && !hasStepRxn && (
                        <button
                          type="button"
                          className="v2-stage-badge amber"
                          style={{ cursor: 'pointer' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenNamedReaction(step.namedReaction!);
                          }}
                        >
                          <BookOpen size={12} />
                          <span>Именная реакция</span>
                        </button>
                      )}
                      {step.subsequence && (
                        <button
                          type="button"
                          className="v2-stage-badge teal"
                          style={{ cursor: 'pointer' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenSubsequence(step.subsequence!);
                          }}
                        >
                          <GitBranch size={12} />
                          <span>Подсинтез</span>
                        </button>
                      )}
                      {reagentRevealed && (
                        <button
                          type="button"
                          className="v2-mini-action"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenZoom(step.reaction.combined, `Условия (стадия ${idx + 1})`);
                          }}
                          aria-label="Увеличить"
                        >
                          <ZoomIn size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  {reagentRevealed ? (
                    <div className="v2-diagram-viewport reagent">
                      <ChemDiagramImage
                        chem={step.reaction.combined}
                        alt={`Реагенты и условия (стадия ${idx + 1})`}
                        isDark={isDark}
                        adaptiveDark={adaptiveDark}
                      />
                    </div>
                  ) : (
                    <div className="v2-reveal-placeholder">
                      <Hand size={22} />
                      <span>Нажмите, чтобы открыть реагенты и условия стадии {idx + 1}</span>
                    </div>
                  )}
                </div>

                <div className="v2-step-connector" aria-hidden="true">
                  <ArrowDown size={18} />
                </div>

                {/* Intermediate or Target Molecule Card */}
                <div
                  role={isLast ? undefined : 'button'}
                  tabIndex={isLast ? undefined : 0}
                  onClick={() => {
                    if (isLast) return;
                    hapticLight();
                    onStepChanged(idx);
                    setRevealedProducts((prev) => {
                      const next = new Set(prev);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      return next;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (isLast) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStepChanged(idx);
                      setRevealedProducts((prev) => {
                        const next = new Set(prev);
                        if (next.has(idx)) next.delete(idx);
                        else next.add(idx);
                        return next;
                      });
                    }
                  }}
                  onContextMenu={(e) => {
                    if (!onMoleculeContextMenu) return;
                    e.preventDefault();
                    onMoleculeContextMenu(
                      String(idx),
                      e.clientX,
                      e.clientY,
                      isLast ? 'Целевая молекула' : `Продукт стадии ${idx + 1}`,
                    );
                  }}
                  className={`v2-mol-stage-card ${isLast ? 'target-card' : 'clickable'} ${productRevealed ? '' : 'hidden-card'}`}
                >
                  <div className="v2-stage-card-head">
                    <span className={`v2-stage-badge ${isLast ? 'teal' : ''}`}>
                      {isLast ? 'Целевая молекула' : `Интермедиат · Продукт стадии ${idx + 1}`}
                    </span>
                    {productRevealed && (
                      <button
                        type="button"
                        className="v2-mini-action"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenZoom(
                            step.product,
                            isLast ? 'Целевая молекула' : `Продукт стадии ${idx + 1}`,
                          );
                        }}
                        aria-label="Увеличить"
                      >
                        <ZoomIn size={15} />
                      </button>
                    )}
                  </div>

                  {productRevealed ? (
                    <div className="v2-diagram-viewport">
                      <ChemDiagramImage
                        chem={step.product}
                        alt={isLast ? 'Целевая молекула' : `Продукт стадии ${idx + 1}`}
                        isDark={isDark}
                        adaptiveDark={adaptiveDark}
                      />
                    </div>
                  ) : (
                    <div className="v2-reveal-placeholder" style={{ minHeight: 130 }}>
                      <Hand size={24} />
                      <span>Нажмите, чтобы проверить структуру продукта стадии {idx + 1}</span>
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
