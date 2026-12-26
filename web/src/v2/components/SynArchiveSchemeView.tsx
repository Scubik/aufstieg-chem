import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Minus,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { REACTION_MAP, reactionColorById } from '../../data/namedReactions';
import { SynArchiveMolSvg, formatChemText, type MolDrawingTuple } from './SynArchiveMolSvg';
import './synArchive.css';

export interface VectorCoReactant {
  smiles: string;
  compoundNum: string;
  fromBranchId?: string;
}

export interface VectorStep {
  stepNum: number;
  reactionId: string;
  mainReactant: string;
  mainReactantNum: string;
  coReactants: VectorCoReactant[];
  product: string;
  productNum: string;
  isTarget: boolean;
  aboveArrow: string[];
  belowArrow: string[];
  rawDesc: string;
  yield: string;
  namedReactions: string[];
}

export interface VectorBranch {
  id: string;
  label: string;
  startSmiles: string;
  startNum: string;
  productSmiles: string;
  productNum: string;
  stepCount: number;
  steps: VectorStep[];
}

export interface VectorSynthesis {
  id: string;
  name: string;
  author: string;
  year: number | null;
  drugName: string;
  manufacturer: string;
  citation: string;
  doi: string;
  totalSteps: number;
  branchCount: number;
  namedReactions: string[];
  targetSmiles: string;
  branches: VectorBranch[];
}

export interface VectorSynthesesDataset {
  version: number;
  source: string;
  style: string;
  syntheses: VectorSynthesis[];
  drawings: Record<string, MolDrawingTuple>;
}

interface ZoomModalState {
  smiles: string;
  title: string;
  context?: string;
}

interface SynArchiveSchemeViewProps {
  synthesis: VectorSynthesis;
  drawings: Record<string, MolDrawingTuple>;
  isDark: boolean;
  onBack: () => void;
}

function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 14) return `${n} ${many}`;
  if (last === 1) return `${n} ${one}`;
  if (last >= 2 && last <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

export const SynArchiveSchemeView: React.FC<SynArchiveSchemeViewProps> = ({
  synthesis,
  drawings,
  isDark,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [hideProducts, setHideProducts] = useState(false);
  const [hideConditions, setHideConditions] = useState(false);
  const [revealedProducts, setRevealedProducts] = useState<Set<string>>(new Set());
  const [revealedConditions, setRevealedConditions] = useState<Set<string>>(new Set());
  const [darkPaper, setDarkPaper] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [zoomModal, setZoomModal] = useState<ZoomModalState | null>(null);
  const [copiedSmiles, setCopiedSmiles] = useState(false);

  // Reset state when switching synthesis
  useEffect(() => {
    setActiveTab('all');
    setHideProducts(false);
    setHideConditions(false);
    setRevealedProducts(new Set());
    setRevealedConditions(new Set());
    setZoom(1.0);
    setZoomModal(null);
  }, [synthesis.id]);

  // Escape closes zoom modal
  useEffect(() => {
    if (!zoomModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomModal]);

  const branchLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of synthesis.branches) {
      map.set(b.id, b.label);
    }
    return map;
  }, [synthesis.branches]);

  const visibleBranches = useMemo(() => {
    if (activeTab === 'all') return synthesis.branches;
    return synthesis.branches.filter((b) => b.id === activeTab);
  }, [synthesis.branches, activeTab]);

  const toggleProductReveal = useCallback((key: string) => {
    setRevealedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const toggleConditionReveal = useCallback((key: string) => {
    setRevealedConditions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const jumpToBranch = useCallback((branchId: string) => {
    if (activeTab === 'all') {
      const el = document.getElementById(`sa-branch-${branchId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    setActiveTab(branchId);
  }, [activeTab]);

  const handleCopySmiles = useCallback((smiles: string) => {
    navigator.clipboard?.writeText(smiles).then(() => {
      setCopiedSmiles(true);
      window.setTimeout(() => setCopiedSmiles(false), 1600);
    }).catch(() => {});
  }, []);

  const doiHref = synthesis.doi
    ? synthesis.doi.startsWith('http')
      ? synthesis.doi
      : `https://doi.org/${synthesis.doi}`
    : '';

  const molScale = 1.0 * zoom;
  const maxMolW = Math.round(290 * zoom);
  const maxMolH = Math.round(200 * zoom);

  const anyHiddenActive = hideProducts || hideConditions;

  return (
    <div className="sa-root">
      {/* Header bar */}
      <div className="sa-header">
        <div className="sa-header-left">
          <button type="button" className="sa-back-btn" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>К списку</span>
          </button>
          <div className="sa-title-block">
            <div className="sa-title-row">
              <h1 className="sa-title">{synthesis.name}</h1>
              <span className="sa-author-year">
                {synthesis.author}
                {synthesis.year ? `, ${synthesis.year}` : ''}
              </span>
            </div>
            <div className="sa-meta-row">
              <span>{pluralRu(synthesis.totalSteps, 'стадия', 'стадии', 'стадий')}</span>
              {synthesis.branchCount > 0 && (
                <span>
                  <GitBranch size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
                  {pluralRu(synthesis.branchCount, 'фрагмент', 'фрагмента', 'фрагментов')}
                </span>
              )}
              {synthesis.namedReactions.length > 0 && (
                <span>
                  {pluralRu(synthesis.namedReactions.length, 'именная', 'именные', 'именных')}
                </span>
              )}
              {doiHref && (
                <a
                  href={doiHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sa-doi-link"
                >
                  <span>DOI</span>
                  <ExternalLink size={11} />
                </a>
              )}
              {synthesis.citation && (
                <span className="sa-citation" title={synthesis.citation}>
                  {synthesis.citation}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className={`sa-header-target ${darkPaper ? 'dark-paper' : ''}`}
          title="Открыть структуру цели"
          onClick={() =>
            setZoomModal({
              smiles: synthesis.targetSmiles,
              title: `${synthesis.name} (целевая молекула)`,
              context: `${synthesis.author}${synthesis.year ? `, ${synthesis.year}` : ''}`,
            })
          }
        >
          <SynArchiveMolSvg
            drawing={drawings[synthesis.targetSmiles]}
            scale={0.72}
            maxWidth={150}
            maxHeight={76}
            ariaLabel={synthesis.name}
          />
        </button>
      </div>

      {/* Toolbar */}
      <div className="sa-toolbar">
        <div className="sa-tabs" role="tablist" aria-label="Ветки синтеза">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            className={`sa-tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            <span>Все ветки</span>
            <span className="sa-tab-count">{synthesis.totalSteps}</span>
          </button>
          {synthesis.branches.map((branch) => (
            <button
              key={branch.id}
              type="button"
              role="tab"
              aria-selected={activeTab === branch.id}
              className={`sa-tab ${activeTab === branch.id ? 'active' : ''}`}
              onClick={() => setActiveTab(branch.id)}
            >
              <span>{branch.label}</span>
              <span className="sa-tab-count">{branch.stepCount}</span>
            </button>
          ))}
        </div>

        <div className="sa-controls">
          <button
            type="button"
            className={`sa-ctrl-btn ${hideProducts ? 'active' : ''}`}
            onClick={() => {
              setHideProducts((v) => !v);
              setRevealedProducts(new Set());
            }}
          >
            {hideProducts ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>Скрыть продукты</span>
          </button>

          <button
            type="button"
            className={`sa-ctrl-btn ${hideConditions ? 'active' : ''}`}
            onClick={() => {
              setHideConditions((v) => !v);
              setRevealedConditions(new Set());
            }}
          >
            {hideConditions ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>Скрыть условия</span>
          </button>

          {anyHiddenActive && (
            <button
              type="button"
              className="sa-ctrl-btn"
              onClick={() => {
                setHideProducts(false);
                setHideConditions(false);
                setRevealedProducts(new Set());
                setRevealedConditions(new Set());
              }}
            >
              <Eye size={13} />
              <span>Показать всё</span>
            </button>
          )}

          {isDark && (
            <button
              type="button"
              className="sa-ctrl-btn"
              onClick={() => setDarkPaper((v) => !v)}
              title="Переключить фон листа схемы"
            >
              {darkPaper ? <Sun size={13} /> : <Moon size={13} />}
              <span>{darkPaper ? 'Бумага' : 'Тёмный лист'}</span>
            </button>
          )}

          <div className="sa-zoom-group" aria-label="Масштаб схемы">
            <button
              type="button"
              className="sa-zoom-btn"
              onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))}
              aria-label="Уменьшить"
            >
              <Minus size={13} />
            </button>
            <span className="sa-zoom-val">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="sa-zoom-btn"
              onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))}
              aria-label="Увеличить"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable SynArchive paper sheet */}
      <div className="sa-scroll">
        <div className={`sa-sheet ${darkPaper ? 'dark-paper' : ''}`}>
          <div className="sa-sheet-banner">
            <div>
              <div className="sa-sheet-banner-title">
                {synthesis.name} — {synthesis.author}
                {synthesis.year ? ` (${synthesis.year})` : ''}
              </div>
              {synthesis.citation && (
                <div className="sa-sheet-banner-sub">{synthesis.citation}</div>
              )}
            </div>
            <div className="sa-sheet-banner-sub">
              CbyD Vector · SynArchive ACS 1996
            </div>
          </div>

          {visibleBranches.map((branch) => (
            <section
              key={branch.id}
              id={`sa-branch-${branch.id}`}
              className="sa-branch"
            >
              <div className="sa-branch-header">
                <span className="sa-branch-title">{branch.label}</span>
                <span className="sa-branch-meta">
                  {pluralRu(branch.stepCount, 'стадия', 'стадии', 'стадий')}
                </span>
              </div>

              <div className="sa-flow">
                {/* Starting material for this branch */}
                {branch.startSmiles && (
                  <button
                    type="button"
                    className="sa-mol-slot"
                    onClick={() =>
                      setZoomModal({
                        smiles: branch.startSmiles,
                        title: `Соединение ${branch.startNum}`,
                        context: `${branch.label} · исходное вещество`,
                      })
                    }
                    title={`Соединение ${branch.startNum} — нажмите для увеличения`}
                  >
                    <SynArchiveMolSvg
                      drawing={drawings[branch.startSmiles]}
                      scale={molScale}
                      maxWidth={maxMolW}
                      maxHeight={maxMolH}
                      ariaLabel={`Compound ${branch.startNum}`}
                    />
                    <span className="sa-compound-num">{branch.startNum}</span>
                  </button>
                )}

                {branch.steps.map((step) => {
                  const prodKey = `${branch.id}:${step.stepNum}:p`;
                  const condKey = `${branch.id}:${step.stepNum}:c`;
                  const isProdHidden = hideProducts && !revealedProducts.has(prodKey);
                  const isCondHidden = hideConditions && !revealedConditions.has(condKey);

                  const stepCtx = `Стадия ${step.stepNum}${step.yield ? ` · выход ${step.yield}` : ''}`;

                  return (
                    <div key={`${branch.id}-${step.stepNum}`} className="sa-step-unit">
                      {/* Optional co-reactants (+ [Molecule]) before the arrow */}
                      {step.coReactants.map((co, cIdx) => {
                        const fromLabel = co.fromBranchId
                          ? branchLabelById.get(co.fromBranchId)
                          : undefined;
                        return (
                          <React.Fragment key={`${step.stepNum}-co-${cIdx}`}>
                            <span className="sa-plus">+</span>
                            <div className="sa-coreactant-wrap">
                              {fromLabel && co.fromBranchId && (
                                <button
                                  type="button"
                                  className="sa-frag-link"
                                  onClick={() => jumpToBranch(co.fromBranchId!)}
                                  title={`Перейти к: ${fromLabel}`}
                                >
                                  ← {fromLabel}
                                </button>
                              )}
                              <button
                                type="button"
                                className="sa-mol-slot"
                                onClick={() =>
                                  setZoomModal({
                                    smiles: co.smiles,
                                    title: `Соединение ${co.compoundNum}`,
                                    context: fromLabel
                                      ? `Партнёр из «${fromLabel}» · ${stepCtx}`
                                      : `Реагент · ${stepCtx}`,
                                  })
                                }
                                title={`Соединение ${co.compoundNum}`}
                              >
                                <SynArchiveMolSvg
                                  drawing={drawings[co.smiles]}
                                  scale={molScale}
                                  maxWidth={Math.round(230 * zoom)}
                                  maxHeight={Math.round(165 * zoom)}
                                  ariaLabel={`Compound ${co.compoundNum}`}
                                />
                                <span className="sa-compound-num">{co.compoundNum}</span>
                              </button>
                            </div>
                          </React.Fragment>
                        );
                      })}

                      {/* SynArchive Reaction Arrow Block */}
                      <div
                        className="sa-arrow-block"
                        onClick={() => {
                          if (hideConditions) {
                            toggleConditionReveal(condKey);
                          }
                        }}
                        title={
                          hideConditions
                            ? 'Нажмите, чтобы показать/скрыть условия'
                            : step.rawDesc || stepCtx
                        }
                      >
                        <div className="sa-arrow-above">
                          <span className="sa-step-tag">[{step.stepNum}]</span>
                          {isCondHidden ? (
                            <span className="sa-cond-hidden">? условия</span>
                          ) : (
                            <>
                              {step.namedReactions.map((rxId) => {
                                const info = REACTION_MAP[rxId];
                                const color = reactionColorById(rxId, darkPaper);
                                return (
                                  <span
                                    key={rxId}
                                    className="sa-rxn-pill"
                                    style={{ color }}
                                  >
                                    {info ? info.short : rxId}
                                  </span>
                                );
                              })}
                              {step.aboveArrow.map((line, li) => (
                                <span key={li}>{formatChemText(line)}</span>
                              ))}
                            </>
                          )}
                        </div>

                        <svg
                          className="sa-arrow-svg"
                          viewBox="0 0 120 12"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <line
                            x1="0"
                            y1="6"
                            x2="112"
                            y2="6"
                            stroke="currentColor"
                            strokeWidth="1.3"
                          />
                          <polygon points="110,2.2 120,6 110,9.8" fill="currentColor" />
                        </svg>

                        <div className="sa-arrow-below">
                          {isCondHidden ? null : (
                            <>
                              {step.belowArrow.map((line, li) => (
                                <span key={li}>{formatChemText(line)}</span>
                              ))}
                              {step.yield && (
                                <span className="sa-yield">{formatChemText(step.yield)}</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Product molecule */}
                      {isProdHidden ? (
                        <button
                          type="button"
                          className="sa-mol-hidden-box"
                          onClick={() => toggleProductReveal(prodKey)}
                          title="Нажмите, чтобы показать продукт"
                        >
                          <Eye size={14} />
                          <span>{step.isTarget ? synthesis.name : step.productNum}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`sa-mol-slot ${step.isTarget ? 'is-target' : ''}`}
                          onClick={() => {
                            if (hideProducts) {
                              toggleProductReveal(prodKey);
                            } else {
                              setZoomModal({
                                smiles: step.product,
                                title: step.isTarget
                                  ? `${synthesis.name} (цель)`
                                  : `Соединение ${step.productNum}`,
                                context: stepCtx + (step.rawDesc ? ` · ${step.rawDesc}` : ''),
                              });
                            }
                          }}
                          title={
                            hideProducts
                              ? 'Нажмите, чтобы скрыть/показать'
                              : `Соединение ${step.productNum} — нажмите для увеличения`
                          }
                        >
                          <SynArchiveMolSvg
                            drawing={drawings[step.product]}
                            scale={molScale}
                            maxWidth={maxMolW}
                            maxHeight={maxMolH}
                            ariaLabel={`Compound ${step.productNum}`}
                          />
                          <span
                            className={`sa-compound-num ${step.isTarget ? 'target-label' : ''}`}
                          >
                            {step.productNum}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Vector Zoom Modal */}
      {zoomModal && (
        <div
          className="sa-modal-backdrop"
          onClick={() => setZoomModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label={zoomModal.title}
        >
          <div
            className={`sa-modal ${darkPaper ? 'dark-paper' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sa-modal-head">
              <div>
                <div className="sa-modal-title">{zoomModal.title}</div>
                {zoomModal.context && (
                  <div style={{ fontSize: 12, opacity: 0.72, marginTop: 2 }}>
                    {zoomModal.context}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="sa-modal-close"
                onClick={() => setZoomModal(null)}
                aria-label="Закрыть"
              >
                <X size={16} />
              </button>
            </div>
            <div className="sa-modal-body">
              <div className="sa-modal-canvas">
                <SynArchiveMolSvg
                  drawing={drawings[zoomModal.smiles]}
                  scale={2.1}
                  maxWidth={580}
                  maxHeight={380}
                  ariaLabel={zoomModal.title}
                />
              </div>
              <div className="sa-modal-smiles">
                <FileText size={13} style={{ opacity: 0.6, flexShrink: 0 }} />
                <span className="sa-modal-smiles-text">{zoomModal.smiles}</span>
                <button
                  type="button"
                  className="sa-copy-btn"
                  onClick={() => handleCopySmiles(zoomModal.smiles)}
                >
                  {copiedSmiles ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedSmiles ? 'Скопировано' : 'SMILES'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
