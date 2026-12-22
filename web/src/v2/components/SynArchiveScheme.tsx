import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, ExternalLink, FileText, Moon, Sun, X } from 'lucide-react';
import {
  buildStepGroups, loadDrawings,
  type CbydGhIndexItem, type CbydGhRoute, type CbydGhStep, type DrawingMap,
} from '../../data/cbydGhRepo';
import { TOP_15_MAP } from '../../data/top15Reactions';
import { CbydStructure } from './CbydStructure';
import './synarchive.css';

type Density = 's' | 'm' | 'l';

type PopoverState =
  | { kind: 'mol'; title: string; subtitle?: string; smiles: string; x: number; y: number }
  | { kind: 'step'; stepNumber: number; step: CbydGhStep; x: number; y: number };

interface Props {
  meta: CbydGhIndexItem;
  route: CbydGhRoute | null;
  drawings: DrawingMap;
  focus: string[];
  loading: boolean;
  isDark: boolean;
  onBack: () => void;
}

function partsOf(steps: CbydGhStep[]) {
  const parts: number[][] = [];
  steps.forEach((step, i) => {
    if (!i || !step.r.includes(steps[i - 1].p)) parts.push([]);
    parts[parts.length - 1].push(i);
  });
  return parts;
}

export const SynArchiveScheme: React.FC<Props> = ({
  meta, route, drawings, focus, loading, isDark, onBack,
}) => {
  const [density, setDensity] = useState<Density>(() => {
    const saved = localStorage.getItem('aufstieg_syn_density');
    return saved === 's' || saved === 'l' ? saved : 'm';
  });
  const [paperLightOverride, setPaperLightOverride] = useState(
    () => localStorage.getItem('aufstieg_syn_paper') !== 'auto',
  );
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [conditions, setConditions] = useState<DrawingMap>();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hit, setHit] = useState(0);
  const sheet = useRef<HTMLDivElement>(null);
  const scale = { s: 0.8, m: 1, l: 1.35 }[density];
  const effectiveDark = isDark && !paperLightOverride;
  const parts = useMemo(() => partsOf(route?.steps ?? []), [route]);
  const hits = useMemo(
    () => [...new Set(focus.flatMap((id) => meta.rx[id] ?? []))].sort((a, b) => a - b),
    [focus, meta],
  );
  const stepNames = (num: number) => Object.keys(meta.rx).filter((id) => meta.rx[id].includes(num));
  const current = hits[hit];
  useEffect(() => {
    if (!route || !current) return;
    const center = () => {
      sheet.current?.querySelector(`[data-step="${current}"]`)?.scrollIntoView({ block: 'center', inline: 'center' });
    };
    const frame = requestAnimationFrame(center);
    window.addEventListener('resize', center);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', center);
    };
  }, [route, current, density]);

  useEffect(() => {
    if (popover?.kind !== 'mol' || drawings[popover.smiles] || conditions) return;
    let live = true;
    loadDrawings('conditions').then((data) => { if (live) setConditions(data); });
    return () => { live = false; };
  }, [popover, drawings, conditions]);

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
    const maxW = Math.min(window.innerWidth - 24, 380);
    const left = Math.max(12, Math.min(window.innerWidth - maxW - 12, popover.x - maxW / 2));
    const estH = Math.min(window.innerHeight - 24, popover.kind === 'step' ? 450 : 380);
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
          {hits.length > 0 && (
            <div className="syn-jump">
              <button type="button" aria-label="Предыдущее совпадение" disabled={hits.length === 1}
                onClick={() => setHit((hit + hits.length - 1) % hits.length)}><ChevronUp size={16} /></button>
              <span>Шаг {current} · {hit + 1} из {hits.length}</span>
              <button type="button" aria-label="Следующее совпадение" disabled={hits.length === 1}
                onClick={() => setHit((hit + 1) % hits.length)}><ChevronDown size={16} /></button>
            </div>
          )}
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
                    .map((st, i) => `${i + 1}. ${st.smiles}  // ${st.desc ?? ''}`)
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

      <div className="syn-paper-sheet" ref={sheet}>
        <header className="syn-header">
          <h1 className="syn-title">Синтез · {title}</h1>
          {route && (
            <button type="button" className="syn-hero syn-mol-btn" onClick={(e) => openMolPop(e, title, meta.t)}>
              <CbydStructure drawing={drawings[meta.t]} label={title} scale={2} />
            </button>
          )}
          <div className="syn-info">
            <dl>
              {author && <><dt>Автор</dt><dd>{author}</dd></>}
              {year && <><dt>Год публикации</dt><dd>{year}</dd></>}
              {drug && <><dt>Препарат</dt><dd>{[drug, manu].filter(Boolean).join(' · ')}</dd></>}
              <dt>Число стадий</dt><dd>{meta.s}</dd>
              {(citation || doi) && (
                <>
                  <dt>Публикация</dt>
                  <dd>{doi ? <a href={`https://doi.org/${doi}`} target="_blank" rel="noreferrer">
                    {citation || doi} <ExternalLink size={13} />
                  </a> : citation}</dd>
                </>
              )}
            </dl>
          </div>
        </header>
        {loading ? (
          <div className="syn-empty">Загрузка маршрута…</div>
        ) : !route?.steps.length ? (
          <div className="syn-empty">Не удалось загрузить маршрут.</div>
        ) : parts.map((part, partIndex) => (
          <section key={partIndex} className="syn-part">
            <h2>Часть {partIndex + 1} из {parts.length}</h2>
            <div className="syn-scheme">
              {part.map((i, index) => {
                const step = route.steps[i];
                const num = i + 1;
                const reactants = step.r.filter((r) => index === 0 || r !== route.steps[i - 1].p);
                const { above, below, duration, yieldText } = buildStepGroups(step);
                const temperatures = below.filter((t) => t.kind === 'temp').map((t) => t.label)
                  .filter((temp, j, list) => j === 0 || list[j - 1] !== temp);
                const info = [temperatures.join(' → '), duration, yieldText]
                  .filter(Boolean).join(', ');
                const names = stepNames(num);
                const tokens = (values: Array<{ label: string; smiles?: string }>) =>
                  values.map((tok, j) => (
                    <React.Fragment key={j}>
                      {j > 0 && ', '}
                      {tok.smiles ? (
                        <button type="button" className="syn-tok" onClick={(e) => openMolPop(e, tok.label, tok.smiles!)}
                          title={`Показать структуру ${tok.label}`}>{tok.label}</button>
                      ) : tok.label}
                    </React.Fragment>
                  ));
                const width = Math.max(174, Math.round(200 * scale));
                return (
                  <React.Fragment key={i}>
                    {reactants.length > 0 && (
                      <div className="syn-start">
                        {reactants.map((s, j) => (
                          <React.Fragment key={s}>
                            {(j > 0 || index > 0) && <span>+</span>}
                            <button type="button" className="syn-mol-btn" onClick={(e) => openMolPop(e, `Исходное соединение · шаг ${num}`, s)}>
                              <CbydStructure drawing={drawings[s]} label={`Исходное соединение, шаг ${num}`} scale={scale} />
                            </button>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                    <div className={`syn-arrow-block ${current === num ? 'syn-match' : ''}`} data-step={num} style={{ width }}>
                      <div>{tokens(above)}</div>
                      <button type="button" className="syn-arrow" aria-label={`Шаг ${num}, показать условия`}
                        title={`Шаг ${num} · Показать условия`} onClick={(e) => openStepPop(e, num, step)}>
                        <svg viewBox={`0 0 ${width} 12`} preserveAspectRatio="none" aria-hidden="true">
                          <line x1="0" y1="6" x2={width - 10} y2="6" stroke="currentColor" strokeWidth="2" />
                          <polygon points={`${width - 10},0 ${width},6 ${width - 10},11`} fill="currentColor" />
                        </svg>
                      </button>
                      <div>{tokens(below.filter((t) => t.kind !== 'temp'))}</div>
                      {info && <div>{info}</div>}
                      {names.map((id) => (
                        <button type="button" key={id} className="syn-name" title={TOP_15_MAP[id].ru}
                          onClick={(e) => openStepPop(e, num, step)}>
                          {step.explicit?.includes(id) || step.reviewed?.[id] ? '' : '≈ '}{TOP_15_MAP[id].short}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="syn-mol-btn"
                      onClick={(e) => openMolPop(e, num === meta.target ? title : `Продукт · шаг ${num}`, step.p)}>
                      <CbydStructure drawing={drawings[step.p]} label={`Продукт, шаг ${num}`} scale={scale} />
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </section>
        ))}

        <footer className="syn-footer">
          <span>
            Структуры и автоматическая разметка по данным{' '}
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
          role="dialog"
          style={{ ...popStyle, maxHeight: Math.min(window.innerHeight - Number(popStyle.top) - 12, 500) }}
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
                {!drawings[popover.smiles] && !conditions ? '…' : (
                  <CbydStructure label={popover.title} scale={2.2}
                    drawing={drawings[popover.smiles] ?? conditions?.[popover.smiles]} />
                )}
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

              {stepNames(popover.stepNumber).map((id) => (
                <div className="syn-evidence" key={id}>
                  <strong>{TOP_15_MAP[id].ru}</strong>
                  <span>{popover.step.reviewed?.[id] ? (
                    <a href={popover.step.reviewed[id]} target="_blank" rel="noreferrer">Проверено по публикации ↗</a>
                  ) : popover.step.explicit?.includes(id) ? 'Название указано в CbyD' :
                    '≈ Автоматическое совпадение по изменениям связей и условиям'}</span>
                </div>
              ))}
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
                {popover.step.smiles}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="v2-pill-btn"
                  onClick={() =>
                    copyText(popover.step.smiles, 'step')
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
