import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CornerDownRight,
  ExternalLink,
  FileText,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  buildStepGroups,
  type CbydGhIndexItem,
  type CbydGhRoute,
  type CbydGhStep,
} from '../../data/cbydGhRepo';
import { renderSmilesToAcs1996Svg } from '../utils/acs1996Renderer';
import './synarchive.css';

type Density = 's' | 'm' | 'l';

const DENSITY_SPEC: Record<
  Density,
  { molW: number; molH: number; partnerW: number; partnerH: number; arrowW: number; perRowMin: number }
> = {
  s: { molW: 136, molH: 98, partnerW: 86, partnerH: 64, arrowW: 128, perRowMin: 270 },
  m: { molW: 172, molH: 124, partnerW: 104, partnerH: 76, arrowW: 158, perRowMin: 336 },
  l: { molW: 214, molH: 152, partnerW: 124, partnerH: 90, arrowW: 184, perRowMin: 406 },
};

interface AcsSvgBoxProps {
  smiles: string;
  width: number;
  height: number;
}

export const AcsSvgBox: React.FC<AcsSvgBoxProps> = React.memo(({ smiles, width, height }) => {
  const svg = useMemo(() => renderSmilesToAcs1996Svg(smiles, width, height), [smiles, width, height]);

  if (!svg) {
    return (
      <div
        style={{
          width,
          height: Math.min(height, 64),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 10,
          color: 'var(--syn-ink-muted)',
          textAlign: 'center',
          padding: 4,
          wordBreak: 'break-all',
          overflow: 'hidden',
        }}
      >
        {smiles ? smiles.slice(0, 42) : '—'}
      </div>
    );
  }

  return (
    <div
      className="syn-mol-svg"
      style={{ width, maxHeight: height }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
});

type PopoverState =
  | {
      kind: 'mol';
      title: string;
      subtitle?: string;
      smiles: string;
      x: number;
      y: number;
    }
  | {
      kind: 'step';
      stepNumber: number;
      step: CbydGhStep;
      x: number;
      y: number;
    };

interface RenderNode {
  stepIdx: number;
  step: CbydGhStep;
  chained: boolean;
  startSmiles: string | null; // null if chained from prev step
  partners: string[]; // extra convergent co-reactants
}

function buildLinearSequence(steps: CbydGhStep[]): RenderNode[] {
  const nodes: RenderNode[] = [];
  let prevProd: string | null = null;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const reactants = st.r || [];
    const chained = Boolean(prevProd && reactants.includes(prevProd));
    if (chained && prevProd) {
      const partners = reactants.filter((r) => r !== prevProd).slice(0, 1);
      nodes.push({
        stepIdx: i,
        step: st,
        chained: true,
        startSmiles: null,
        partners,
      });
    } else {
      const startSmiles = reactants[0] ?? null;
      const partners = reactants.slice(1, 2);
      nodes.push({
        stepIdx: i,
        step: st,
        chained: false,
        startSmiles,
        partners,
      });
    }
    prevProd = st.p || null;
  }
  return nodes;
}

interface SynArchiveSchemeProps {
  meta: CbydGhIndexItem;
  route: CbydGhRoute | null;
  loading: boolean;
  isDark: boolean;
  onBack: () => void;
}

export const SynArchiveScheme: React.FC<SynArchiveSchemeProps> = ({
  meta,
  route,
  loading,
  isDark,
  onBack,
}) => {
  const [density, setDensity] = useState<Density>(() => {
    const saved = localStorage.getItem('aufstieg_syn_density');
    return saved === 's' || saved === 'l' ? saved : 'm';
  });
  const [paperLightOverride, setPaperLightOverride] = useState<boolean>(() => {
    const saved = localStorage.getItem('aufstieg_syn_paper');
    return saved === 'light';
  });
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [sheetWidth, setSheetWidth] = useState<number>(1100);

  const effectiveDark = isDark && !paperLightOverride;
  const spec = DENSITY_SPEC[density];

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const measure = () => {
      const cs = window.getComputedStyle(el);
      const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      setSheetWidth(Math.max(280, el.clientWidth - pad));
    };
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [loading]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (popover) setPopover(null);
        else onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popover, onBack]);

  useEffect(() => {
    if (!popover) return;
    const close = () => setPopover(null);
    const t = window.setTimeout(() => window.addEventListener('mousedown', close), 0);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('mousedown', close);
    };
  }, [popover]);

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
  };

  const changeDensity = (d: Density) => {
    setDensity(d);
    localStorage.setItem('aufstieg_syn_density', d);
  };

  const togglePaper = () => {
    setPaperLightOverride((prev) => {
      const next = !prev;
      localStorage.setItem('aufstieg_syn_paper', next ? 'light' : 'auto');
      return next;
    });
  };

  // Chunk sequence into SynArchive rows, splitting cleanly on branch breaks
  const rows = useMemo(() => {
    const steps = route?.steps ?? [];
    if (steps.length === 0) return [];
    const nodes = buildLinearSequence(steps);
    const maxCols = Math.max(1, Math.floor((sheetWidth - spec.molW - 12) / spec.perRowMin));
    const out: Array<{ items: RenderNode[]; isNewBranch: boolean; continuesPrev: boolean }> = [];
    let cur: RenderNode[] = [];
    let curIsBranch = false;
    let curContinues = false;

    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      if (!nd.chained && cur.length > 0) {
        out.push({ items: cur, isNewBranch: curIsBranch, continuesPrev: curContinues });
        cur = [nd];
        curIsBranch = true;
        curContinues = false;
      } else if (cur.length >= maxCols) {
        out.push({ items: cur, isNewBranch: curIsBranch, continuesPrev: curContinues });
        cur = [nd];
        curIsBranch = false;
        curContinues = nd.chained;
      } else {
        cur.push(nd);
      }
    }
    if (cur.length > 0) {
      out.push({ items: cur, isNewBranch: curIsBranch, continuesPrev: curContinues });
    }
    return out;
  }, [route, sheetWidth, spec.molW, spec.perRowMin]);

  const bg = route?.bg;
  const title = bg?.n || meta.n;
  const author = bg?.a || meta.a;
  const year = bg?.y ?? meta.y;
  const drug = bg?.d || meta.d;
  const manu = bg?.m || meta.m;
  const citation = bg?.c || meta.c;
  const doi = bg?.doi || meta.doi;

  const openMolPop = (
    e: React.MouseEvent,
    molTitle: string,
    smiles: string,
    subtitle?: string,
  ) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPopover({
      kind: 'mol',
      title: molTitle,
      subtitle,
      smiles,
      x: rect.left + rect.width / 2,
      y: rect.bottom,
    });
  };

  const openStepPop = (e: React.MouseEvent, stepNumber: number, step: CbydGhStep) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPopover({
      kind: 'step',
      stepNumber,
      step,
      x: rect.left + rect.width / 2,
      y: rect.bottom,
    });
  };

  const popStyle = useMemo<React.CSSProperties>(() => {
    if (!popover) return {};
    const maxW = 360;
    const left = Math.max(12, Math.min(window.innerWidth - maxW - 12, popover.x - maxW / 2));
    const estH = popover.kind === 'step' ? 300 : 260;
    const top =
      popover.y + 10 + estH <= window.innerHeight - 12
        ? popover.y + 10
        : Math.max(12, popover.y - estH - 18);
    return { left, top, width: maxW };
  }, [popover]);

  return (
    <div className={`syn-page ${effectiveDark ? 'syn-dark' : ''}`} style={{ flex: 1, overflowY: 'auto' }}>
      {/* Sticky toolbar */}
      <div className="syn-topbar">
        <div className="syn-topbar-group">
          <button type="button" className="v2-pill-btn" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>Назад к списку</span>
          </button>
          <span className="v2-stage-badge" style={{ fontSize: 11.5 }}>
            SynArchive · ACS 1996
          </span>
        </div>

        <div className="syn-topbar-group">
          <div className="v2-segmented" title="Масштаб схемы">
            {(['s', 'm', 'l'] as Density[]).map((d) => (
              <button
                key={d}
                type="button"
                className={`v2-seg-item ${density === d ? 'active' : ''}`}
                onClick={() => changeDensity(d)}
                style={{ fontSize: 11.5, padding: '4px 9px' }}
              >
                {d.toUpperCase()}
              </button>
            ))}
          </div>

          {isDark && (
            <button
              type="button"
              className="v2-pill-btn"
              onClick={togglePaper}
              title="Переключить белый бумажный лист / тёмную тему"
            >
              {paperLightOverride ? <Moon size={14} /> : <Sun size={14} />}
              <span>{paperLightOverride ? 'Тёмный лист' : 'Бумага'}</span>
            </button>
          )}

          {route && (
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() =>
                copyText(
                  route.steps
                    .map((st, i) => `${i + 1}. ${st.r.join('.')}>>${st.p}  // ${st.desc ?? ''}`)
                    .join('\n'),
                  'all',
                )
              }
              title="Скопировать все SMILES маршрута"
            >
              {copiedKey === 'all' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedKey === 'all' ? 'Скопировано' : 'SMILES'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Paper Sheet */}
      <div className="syn-paper-sheet" ref={sheetRef}>
        <header className="syn-header">
          <div className="syn-title-block">
            <h1 className="syn-title">{title}</h1>
            <div className="syn-meta-line">
              {(author || year) && (
                <span className="syn-author-year">
                  {[author, year].filter(Boolean).join(' ')}
                </span>
              )}
              {drug && (
                <>
                  {(author || year) && <span className="syn-sep">•</span>}
                  <span>
                    {drug}
                    {manu ? ` (${manu})` : ''}
                  </span>
                </>
              )}
              {citation && (
                <>
                  <span className="syn-sep">•</span>
                  <span>{citation}</span>
                </>
              )}
              {doi && (
                <>
                  <span className="syn-sep">•</span>
                  <a
                    className="syn-doi-link"
                    href={`https://doi.org/${doi}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>DOI</span>
                    <ExternalLink size={12} />
                  </a>
                </>
              )}
            </div>
          </div>

          <div className="syn-target-summary">
            <span className="syn-step-pill">{meta.s} шагов</span>
          </div>
        </header>

        {loading ? (
          <div style={{ padding: '64px 0', textAlign: 'center', color: 'var(--syn-ink-muted)', fontSize: 14 }}>
            Загрузка маршрута из CbyD…
          </div>
        ) : !route || route.steps.length === 0 ? (
          <div style={{ padding: '64px 0', textAlign: 'center', color: 'var(--syn-ink-muted)', fontSize: 14 }}>
            Не удалось загрузить шаги маршрута.
          </div>
        ) : (
          <div className="syn-scheme">
            {rows.map((row, rIdx) => {
              const lastStepIdx = route.steps.length - 1;
              return (
                <React.Fragment key={rIdx}>
                  {row.isNewBranch && (
                    <div className="syn-branch-divider">
                      <span>Параллельный фрагмент / новая стадия</span>
                    </div>
                  )}
                  <div className="syn-row">
                    {row.continuesPrev && (
                      <div className="syn-row-turn" title="Продолжение предыдущей строки">
                        <CornerDownRight size={18} />
                      </div>
                    )}

                    {row.items.map((nd, idxInRow) => {
                      const isTarget = nd.stepIdx === lastStepIdx;
                      const stepNum = nd.stepIdx + 1;
                      const { above, below, yieldText } = buildStepGroups(nd.step);

                      return (
                        <React.Fragment key={nd.step.k || nd.stepIdx}>
                          {/* Starting material box for first node of a branch */}
                          {idxInRow === 0 && nd.startSmiles && (
                            <button
                              type="button"
                              className="syn-mol-btn"
                              onClick={(e) =>
                                openMolPop(e, `Исходное соединение (шаг ${stepNum})`, nd.startSmiles!)
                              }
                              title="Нажмите, чтобы посмотреть SMILES"
                            >
                              <AcsSvgBox
                                smiles={nd.startSmiles}
                                width={spec.molW}
                                height={spec.molH}
                              />
                            </button>
                          )}

                          {/* Optional convergent co-reactant */}
                          {nd.partners.length > 0 && (
                            <div className="syn-partner-wrap">
                              <span className="syn-plus">+</span>
                              <button
                                type="button"
                                className="syn-mol-btn"
                                onClick={(e) =>
                                  openMolPop(
                                    e,
                                    `Со-реагент (шаг ${stepNum})`,
                                    nd.partners[0],
                                  )
                                }
                                title="Со-реагент (нажмите для SMILES)"
                              >
                                <AcsSvgBox
                                  smiles={nd.partners[0]}
                                  width={spec.partnerW}
                                  height={spec.partnerH}
                                />
                              </button>
                            </div>
                          )}

                          {/* Classic SynArchive reaction arrow + conditions */}
                          <div
                            className="syn-arrow-block"
                            style={{ minWidth: spec.arrowW }}
                          >
                            <div className="syn-arrow-head-row">
                              <button
                                type="button"
                                className="syn-step-num"
                                onClick={(e) => openStepPop(e, stepNum, nd.step)}
                                title="Открыть описание шага"
                              >
                                {stepNum}
                              </button>
                            </div>

                            <div className="syn-cond-above">
                              {above.map((tok, ti) => {
                                const isLast = ti === above.length - 1;
                                const cls = [
                                  'syn-tok',
                                  tok.kind,
                                  tok.smiles ? 'clickable' : '',
                                  !isLast ? 'sep' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ');
                                return tok.smiles ? (
                                  <button
                                    key={ti}
                                    type="button"
                                    className={cls}
                                    onClick={(e) =>
                                      openMolPop(
                                        e,
                                        tok.label,
                                        tok.smiles!,
                                        tok.kind === 'cat'
                                          ? 'Катализатор'
                                          : tok.kind === 'lig'
                                            ? 'Лиганд'
                                            : 'Реагент',
                                      )
                                    }
                                    title={`Показать 2D-структуру: ${tok.label}`}
                                  >
                                    {tok.label}
                                  </button>
                                ) : (
                                  <span key={ti} className={cls}>
                                    {tok.label}
                                  </span>
                                );
                              })}
                            </div>

                            <div
                              className="syn-arrow-svg-wrap"
                              onClick={(e) => openStepPop(e, stepNum, nd.step)}
                              title="Нажмите, чтобы раскрыть все условия шага"
                            >
                              <svg viewBox="0 0 120 12" preserveAspectRatio="none">
                                <line
                                  x1="0"
                                  y1="6"
                                  x2="112"
                                  y2="6"
                                  stroke="var(--syn-ink)"
                                  strokeWidth="1.25"
                                />
                                <polygon
                                  points="110,2.5 119,6 110,9.5"
                                  fill="var(--syn-ink)"
                                />
                              </svg>
                            </div>

                            <div className="syn-cond-below">
                              {below.map((tok, ti) => {
                                const isLast = ti === below.length - 1;
                                const cls = [
                                  'syn-tok',
                                  tok.kind,
                                  tok.smiles ? 'clickable' : '',
                                  !isLast ? 'sep' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ');
                                return tok.smiles ? (
                                  <button
                                    key={ti}
                                    type="button"
                                    className={cls}
                                    onClick={(e) =>
                                      openMolPop(e, tok.label, tok.smiles!, 'Растворитель')
                                    }
                                    title={`Показать 2D-структуру: ${tok.label}`}
                                  >
                                    {tok.label}
                                  </button>
                                ) : (
                                  <span key={ti} className={cls}>
                                    {tok.label}
                                  </span>
                                );
                              })}
                            </div>

                            {yieldText && <div className="syn-yield">{yieldText}</div>}
                          </div>

                          {/* Product molecule */}
                          {nd.step.p && (
                            <button
                              type="button"
                              className={`syn-mol-btn ${isTarget ? 'target' : ''}`}
                              onClick={(e) =>
                                openMolPop(
                                  e,
                                  isTarget ? `${title} (продукт)` : `Интермедиат ${stepNum}`,
                                  nd.step.p,
                                )
                              }
                              title="Нажмите, чтобы посмотреть SMILES"
                            >
                              <AcsSvgBox
                                smiles={nd.step.p}
                                width={spec.molW}
                                height={spec.molH}
                              />
                              {isTarget && <span className="syn-mol-caption">Target</span>}
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}

        <footer className="syn-footer">
          <span>
            Данные:{' '}
            <a
              href="https://github.com/chemistry-by-design/cbyd"
              target="_blank"
              rel="noreferrer"
            >
              Chemistry by Design (CbyD)
            </a>{' '}
            · Лицензия{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC-BY-4.0
            </a>
          </span>
          <span>
            <a
              href="https://arxiv.org/abs/2611.24996"
              target="_blank"
              rel="noreferrer"
            >
              Williams et al., arXiv:2611.24996 (2026)
            </a>
          </span>
        </footer>
      </div>

      {/* Interactive Popover (reagent 2D structure / molecule / step details) */}
      {popover && (
        <div
          className="syn-popover"
          style={popStyle}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {popover.kind === 'mol' ? (
            <>
              <div className="syn-popover-head">
                <div>
                  <div className="syn-popover-title">{popover.title}</div>
                  {popover.subtitle && <div className="syn-popover-sub">{popover.subtitle}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => setPopover(null)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--v2-ink-muted)',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <X size={15} />
                </button>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '6px 0',
                  background: '#ffffff',
                  borderRadius: 8,
                  border: '1px solid var(--v2-border)',
                }}
              >
                <div
                  style={{ lineHeight: 0 }}
                  dangerouslySetInnerHTML={{
                    __html: renderSmilesToAcs1996Svg(popover.smiles, 310, 170) ?? '',
                  }}
                />
              </div>
              <div className="syn-popover-smiles">{popover.smiles}</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="v2-pill-btn"
                  onClick={() => copyText(popover.smiles, 'pop')}
                >
                  {copiedKey === 'pop' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'pop' ? 'Скопировано' : 'Копировать SMILES'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="syn-popover-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={15} />
                  <div>
                    <div className="syn-popover-title">Шаг {popover.stepNumber}</div>
                    {popover.step.k && <div className="syn-popover-sub">{popover.step.k}</div>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPopover(null)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--v2-ink-muted)',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <X size={15} />
                </button>
              </div>

              {popover.step.desc && (
                <div
                  style={{
                    fontSize: 12.5,
                    lineHeight: 1.4,
                    padding: '6px 8px',
                    borderRadius: 8,
                    background: 'var(--v2-surface-2)',
                    marginBottom: 8,
                  }}
                >
                  {popover.step.desc}
                </div>
              )}

              {(popover.step.cat?.length ?? 0) > 0 && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.65 }}>КАТАЛИЗАТОРЫ</div>
                  <div className="syn-badge-row">
                    {popover.step.cat!.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`syn-info-chip ${p[1] ? 'clickable' : ''}`}
                        onClick={(e) => p[1] && openMolPop(e, p[0], p[1], 'Катализатор')}
                      >
                        {p[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(popover.step.lig?.length ?? 0) > 0 && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.65 }}>ЛИГАНДЫ</div>
                  <div className="syn-badge-row">
                    {popover.step.lig!.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`syn-info-chip ${p[1] ? 'clickable' : ''}`}
                        onClick={(e) => p[1] && openMolPop(e, p[0], p[1], 'Лиганд')}
                      >
                        {p[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(popover.step.reag?.length ?? 0) > 0 && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.65 }}>РЕАГЕНТЫ</div>
                  <div className="syn-badge-row">
                    {popover.step.reag!.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`syn-info-chip ${p[1] ? 'clickable' : ''}`}
                        onClick={(e) => p[1] && openMolPop(e, p[0], p[1], 'Реагент')}
                      >
                        {p[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(popover.step.solv?.length ?? 0) > 0 && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.65 }}>РАСТВОРИТЕЛИ</div>
                  <div className="syn-badge-row">
                    {popover.step.solv!.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`syn-info-chip ${p[1] ? 'clickable' : ''}`}
                        onClick={(e) => p[1] && openMolPop(e, p[0], p[1], 'Растворитель')}
                      >
                        {p[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="syn-popover-smiles">
                {`${popover.step.r.join('.')}>>${popover.step.p}`}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="v2-pill-btn"
                  onClick={() =>
                    copyText(`${popover.step.r.join('.')}>>${popover.step.p}`, 'step')
                  }
                >
                  {copiedKey === 'step' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'step' ? 'Скопировано' : 'Копировать RXN SMILES'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
