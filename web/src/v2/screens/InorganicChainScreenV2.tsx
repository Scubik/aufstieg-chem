import { AuthorNotes } from '../components/AuthorNotes';
import { StatusBadge } from '../../Membership';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Heart,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import type { InorganicChainDetail } from '../../types/models';
import { ELEMENT_GALAXIES, getGalaxyById, type GalaxyElementStar } from '../../data/galaxies';
import { ElementPixelIcon } from '../components/ElementPixelIcon';
import { hapticLight } from '../../utils/telegram';

interface InorganicChainScreenV2Props {
  chain: InorganicChainDetail | null;
  isLoading: boolean;
  error: string | null;
  isFavorite: boolean;
  isCompleted: boolean;
  revealedKeys: Set<string>;
  isDark: boolean;
  onBack: () => void;
  onToggleFavorite: () => void;
  onToggleCompleted: () => void;
  onToggleRevealCompound: (xKey: string) => void;
  onSetAllRevealed: (xKeys: string[], reveal: boolean) => void;
}

interface BoardTransform {
  scale: number;
  x: number;
  y: number;
  fitScale: number;
}

const STAR_BY_CHAIN_ID = new Map<string, GalaxyElementStar>();
for (const g of ELEMENT_GALAXIES) {
  for (const s of g.stars) {
    if (s.chainId) STAR_BY_CHAIN_ID.set(s.chainId, s);
  }
}

function parseViewBoxDims(vb: string): { vx: number; vy: number; vw: number; vh: number } {
  const nums = vb
    .trim()
    .split(/[\s,]+/)
    .map((n) => parseFloat(n))
    .filter((n) => Number.isFinite(n));
  if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
    return { vx: nums[0], vy: nums[1], vw: nums[2], vh: nums[3] };
  }
  return { vx: 0, vy: 0, vw: 475, vh: 700 };
}

function formatOmegaLabel(label: string): string {
  return label.replace(/^Ω/, 'ω');
}

export const InorganicChainScreenV2: React.FC<InorganicChainScreenV2Props> = ({
  chain,
  isLoading,
  error,
  isFavorite,
  isCompleted,
  revealedKeys,
  isDark,
  onBack,
  onToggleFavorite,
  onToggleCompleted,
  onToggleRevealCompound,
  onSetAllRevealed,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [selectedX, setSelectedX] = useState<string | null>(null);
  const [hoveredX, setHoveredX] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [tf, setTf] = useState<BoardTransform>({ scale: 1, x: 20, y: 20, fitScale: 1 });
  const tfRef = useRef(tf);
  tfRef.current = tf;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const capturedPointerRef = useRef<number | null>(null);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });
  const pinchRef = useRef<{
    dist: number;
    scale: number;
    mx: number;
    my: number;
    ox: number;
    oy: number;
  } | null>(null);
  const dragMovedRef = useRef(false);

  const vb = useMemo(() => parseViewBoxDims(chain?.viewbox || ''), [chain?.viewbox]);

  const compoundKeys = useMemo(() => {
    if (!chain) return [];
    return Object.keys(chain.compounds).sort((a, b) => Number(a) - Number(b));
  }, [chain]);

  const clampTransform = useCallback(
    (next: BoardTransform): BoardTransform => {
      const panel = panelRef.current;
      if (!panel) return next;
      const pw = panel.clientWidth || 720;
      const ph = panel.clientHeight || 560;
      const bw = vb.vw * next.scale;
      const bh = vb.vh * next.scale;
      const keepVisible = 80;
      const minX = Math.min(pw - keepVisible, keepVisible - bw);
      const maxX = Math.max(pw - keepVisible, keepVisible - bw);
      const minY = Math.min(ph - keepVisible, keepVisible - bh);
      const maxY = Math.max(ph - keepVisible, keepVisible - bh);
      return {
        ...next,
        x: Math.max(minX, Math.min(maxX, next.x)),
        y: Math.max(minY, Math.min(maxY, next.y)),
      };
    },
    [vb.vw, vb.vh],
  );

  const fitBoard = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const pw = panel.clientWidth || 720;
    const ph = panel.clientHeight || 560;
    const pad = 28;
    const fitScale = Math.min((pw - pad * 2) / vb.vw, (ph - pad * 2) / vb.vh);
    const scale = Math.max(0.25, Math.min(3.5, fitScale));
    const x = (pw - vb.vw * scale) / 2;
    const y = (ph - vb.vh * scale) / 2;
    setTf({ scale, x, y, fitScale: scale });
  }, [vb.vw, vb.vh]);

  useEffect(() => {
    setSelectedX(compoundKeys[0] ?? null);
    setHoveredX(null);
    const id = requestAnimationFrame(fitBoard);
    return () => cancelAnimationFrame(id);
  }, [chain?.id, fitBoard, compoundKeys]);

  const fittedBoardSizeRef = useRef({ w: 0, h: 0 });
  useEffect(() => {
    const panel = panelRef.current;
    if (panel) {
      fittedBoardSizeRef.current = { w: panel.clientWidth, h: panel.clientHeight };
    }
    const onResize = () => {
      const p = panelRef.current;
      if (!p) return;
      const w = p.clientWidth;
      const h = p.clientHeight;
      if (
        Math.abs(w - fittedBoardSizeRef.current.w) > 24 ||
        Math.abs(h - fittedBoardSizeRef.current.h) > 140
      ) {
        fittedBoardSizeRef.current = { w, h };
        fitBoard();
      }
    };
    window.addEventListener('resize', onResize);
    let ro: ResizeObserver | null = null;
    if (panel && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(panel);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [fitBoard, chain?.id, isLoading]);

  const zoomBy = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      const panel = panelRef.current;
      if (!panel) return;
      const px = cx ?? panel.clientWidth / 2;
      const py = cy ?? panel.clientHeight / 2;
      setTf((prev) => {
        const nextScale = Math.max(
          prev.fitScale * 0.5,
          Math.min(prev.fitScale * 8, prev.scale * factor),
        );
        const ratio = nextScale / prev.scale;
        return clampTransform({
          ...prev,
          scale: nextScale,
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
        });
      });
    },
    [clampTransform],
  );

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = panel.getBoundingClientRect();
      const factor = Math.max(0.75, Math.min(1.35, Math.exp(-e.deltaY * 0.0018)));
      zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
    };
    panel.addEventListener('wheel', onWheel, { passive: false });
    return () => panel.removeEventListener('wheel', onWheel);
  }, [zoomBy, chain?.id, isLoading]);

  const focusOnCompound = useCallback(
    (xKey: string) => {
      const panel = panelRef.current;
      const comp = chain?.compounds[xKey];
      const box = comp?.boxes[0];
      if (!panel || !box) return;
      const pw = panel.clientWidth || 720;
      const ph = panel.clientHeight || 560;
      const bx = box.x + box.w / 2 - vb.vx;
      const by = box.y + box.h / 2 - vb.vy;
      setTf((prev) => {
        const sx = prev.x + bx * prev.scale;
        const sy = prev.y + by * prev.scale;
        const margin = 64;
        if (sx >= margin && sx <= pw - margin && sy >= margin && sy <= ph - margin) {
          return prev;
        }
        return clampTransform({
          ...prev,
          x: pw / 2 - bx * prev.scale,
          y: ph / 2 - by * prev.scale,
        });
      });
    },
    [chain, vb.vx, vb.vy, clampTransform],
  );

  const handleSelectX = useCallback(
    (xKey: string, focus = false) => {
      hapticLight();
      setSelectedX(xKey);
      requestAnimationFrame(() => {
        pillRefs.current.get(xKey)?.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          behavior: 'smooth',
        });
      });
      if (focus) focusOnCompound(xKey);
    },
    [focusOnCompound],
  );

  const toggleRevealX = useCallback(
    (xKey: string) => {
      hapticLight();
      onToggleRevealCompound(xKey);
    },
    [onToggleRevealCompound],
  );

  // Keyboard shortcuts: + / - zoom, 0 fit, ArrowLeft/ArrowRight cycle X, Space toggle reveal!
  useEffect(() => {
    if (!chain) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomBy(1.18);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomBy(0.84);
      } else if (e.key === '0') {
        e.preventDefault();
        fitBoard();
      } else if (e.code === 'Space' && selectedX) {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        toggleRevealX(selectedX);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (compoundKeys.length === 0) return;
        e.preventDefault();
        const curIdx = selectedX ? compoundKeys.indexOf(selectedX) : -1;
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const nextIdx =
          curIdx === -1 ? 0 : (curIdx + delta + compoundKeys.length) % compoundKeys.length;
        handleSelectX(compoundKeys[nextIdx], true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chain, compoundKeys, selectedX, zoomBy, fitBoard, handleSelectX, toggleRevealX]);

  const activeCompound = chain && selectedX ? chain.compounds[selectedX] : null;
  const gal = chain ? getGalaxyById(chain.galaxyId) : null;
  const star = chain ? STAR_BY_CHAIN_ID.get(chain.id) : undefined;
  const revealedCount = useMemo(
    () => compoundKeys.reduce((acc, k) => acc + (revealedKeys.has(k) ? 1 : 0), 0),
    [compoundKeys, revealedKeys],
  );
  const allRevealed = compoundKeys.length > 0 && revealedCount >= compoundKeys.length;
  const progressPct =
    compoundKeys.length > 0 ? Math.round((revealedCount / compoundKeys.length) * 100) : 0;

  return (
    <div className="v2-root">
      <div className="v2-studio-shell">
        <header className="v2-studio-bar">
          <div className="v2-studio-bar-inner">
            <div className="v2-studio-title-wrap">
              <button type="button" className="v2-icon-btn" onClick={onBack} aria-label="Назад">
                <ArrowLeft size={18} />
              </button>

              {star && (
                <ElementPixelIcon
                  visualKind={star.visualKind}
                  shape={star.shape}
                  colors={star.colors}
                  isDark={isDark}
                  size={28}
                />
              )}

              <div style={{ minWidth: 0 }}>
                <div className="v2-studio-title">{chain?.title || 'Загрузка схемы…'}</div>
                <div className="v2-studio-meta v2-studio-meta-wrap">
                  <span>
                    {gal ? `${gal.label} · ` : ''}
                    {chain?.groupTitle || ''}
                    {chain?.bookPage ? ` · стр. ${chain.bookPage}` : ''}
                  </span>
                  <span className="v2-studio-author-chip">
                    <BookOpen size={11} />
                    <span>Схемы: Н.&nbsp;В.&nbsp;Мещеряков</span>
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <StatusBadge />
              <button
                type="button"
                className="v2-pill-btn"
                onClick={() => onSetAllRevealed(compoundKeys, !allRevealed)}
              >
                {allRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>{allRevealed ? 'Скрыть все X' : 'Открыть все X'}</span>
              </button>

              <button
                type="button"
                className="v2-icon-btn"
                onClick={onToggleFavorite}
                aria-label="Избранное"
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
                onClick={onToggleCompleted}
              >
                {isCompleted ? (
                  <CheckCircle2 size={15} color="var(--v2-success)" />
                ) : (
                  <Circle size={15} />
                )}
                <span>{isCompleted ? 'Изучено' : 'Отметить'}</span>
              </button>
            </div>
          </div>
        </header>

        {isLoading ? (
          <div className="center-screen">
            <div className="spinner" />
            <div style={{ color: 'var(--v2-ink-muted)' }}>Загрузка интерактивной схемы…</div>
          </div>
        ) : error || !chain ? (
          <div className="center-screen">
            <div style={{ color: 'var(--v2-error)', fontWeight: 700 }}>
              {error || 'Цепочка не найдена'}
            </div>
          </div>
        ) : (
          <div className="v2-chain-grid">
            <div
              ref={panelRef}
              className={`v2-chain-board-wrap ${dragging ? 'dragging' : ''}`}
              onDoubleClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const cur = tfRef.current;
                if (cur.scale > cur.fitScale * 1.25) {
                  fitBoard();
                } else {
                  zoomBy(2, e.clientX - rect.left, e.clientY - rect.top);
                }
              }}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

                if (pointersRef.current.size === 1) {
                  dragMovedRef.current = false;
                  dragRef.current = {
                    active: true,
                    sx: e.clientX,
                    sy: e.clientY,
                    ox: tfRef.current.x,
                    oy: tfRef.current.y,
                  };
                  pinchRef.current = null;
                  setDragging(false);
                } else if (pointersRef.current.size === 2) {
                  const pts = Array.from(pointersRef.current.values());
                  const rect = e.currentTarget.getBoundingClientRect();
                  const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                  pinchRef.current = {
                    dist: Math.max(1, dist),
                    scale: tfRef.current.scale,
                    mx: (pts[0].x + pts[1].x) / 2 - rect.left,
                    my: (pts[0].y + pts[1].y) / 2 - rect.top,
                    ox: tfRef.current.x,
                    oy: tfRef.current.y,
                  };
                  dragRef.current.active = false;
                  dragMovedRef.current = true;
                }
              }}
              onPointerMove={(e) => {
                if (!pointersRef.current.has(e.pointerId)) return;
                pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

                if (pointersRef.current.size === 2 && pinchRef.current) {
                  const pts = Array.from(pointersRef.current.values());
                  const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                  const p = pinchRef.current;
                  setTf((prev) => {
                    const nextScale = Math.max(
                      prev.fitScale * 0.5,
                      Math.min(prev.fitScale * 8, p.scale * (dist / p.dist)),
                    );
                    const ratio = nextScale / p.scale;
                    return clampTransform({
                      ...prev,
                      scale: nextScale,
                      x: p.mx - (p.mx - p.ox) * ratio,
                      y: p.my - (p.my - p.oy) * ratio,
                    });
                  });
                } else if (pointersRef.current.size === 1 && dragRef.current.active) {
                  const dx = e.clientX - dragRef.current.sx;
                  const dy = e.clientY - dragRef.current.sy;
                  if (!dragMovedRef.current && Math.hypot(dx, dy) > 5) {
                    dragMovedRef.current = true;
                    setDragging(true);
                    if (capturedPointerRef.current !== e.pointerId) {
                      try {
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                        capturedPointerRef.current = e.pointerId;
                      } catch {
                        // ignore
                      }
                    }
                  }
                  if (dragMovedRef.current) {
                    setTf((prev) =>
                      clampTransform({
                        ...prev,
                        x: dragRef.current.ox + dx,
                        y: dragRef.current.oy + dy,
                      }),
                    );
                  }
                }
              }}
              onPointerUp={(e) => {
                pointersRef.current.delete(e.pointerId);
                if (capturedPointerRef.current === e.pointerId) {
                  try {
                    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  capturedPointerRef.current = null;
                }
                if (pointersRef.current.size < 2) pinchRef.current = null;
                if (pointersRef.current.size === 0) {
                  dragRef.current.active = false;
                  setDragging(false);
                }
              }}
              onPointerCancel={(e) => {
                pointersRef.current.delete(e.pointerId);
                capturedPointerRef.current = null;
                pinchRef.current = null;
                dragRef.current.active = false;
                setDragging(false);
              }}
            >
              <div
                className="chain-board-transform"
                style={{
                  width: vb.vw,
                  height: vb.vh,
                  transform: `translate(${tf.x}px, ${tf.y}px) scale(${tf.scale})`,
                }}
              >
                <div
                  className="chain-svg-layer"
                  style={{ width: '100%', height: '100%' }}
                  dangerouslySetInnerHTML={{ __html: chain.svg }}
                />

                <svg
                  className="chain-hot-overlay"
                  viewBox={`${vb.vx} ${vb.vy} ${vb.vw} ${vb.vh}`}
                  preserveAspectRatio="none"
                >
                  {compoundKeys.map((xKey) => {
                    const comp = chain.compounds[xKey];
                    const isHov = hoveredX === xKey || selectedX === xKey;
                    return comp.boxes.map((box, bIdx) => (
                      <rect
                        key={`${xKey}-${bIdx}`}
                        x={box.x}
                        y={box.y}
                        width={box.w}
                        height={box.h}
                        rx={1.5}
                        role="button"
                        tabIndex={0}
                        aria-label={`Вещество X${xKey}: открыть`}
                        className={`chain-box-rect ${isHov ? 'hovered' : ''}`}
                        onMouseEnter={() => setHoveredX(xKey)}
                        onMouseLeave={() => setHoveredX((cur) => (cur === xKey ? null : cur))}
                        onFocus={() => setHoveredX(xKey)}
                        onBlur={() => setHoveredX((cur) => (cur === xKey ? null : cur))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectX(xKey);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragMovedRef.current) return;
                          handleSelectX(xKey);
                        }}
                      >
                        <title>X{xKey}: нажмите для просмотра</title>
                      </rect>
                    ));
                  })}
                </svg>
              </div>

              <div className="chain-zoom-bar">
                <button type="button" onClick={() => zoomBy(0.84)} aria-label="Уменьшить">
                  <Minus size={15} />
                </button>
                <button type="button" onClick={fitBoard} aria-label="Вписать схему">
                  <Maximize2 size={14} /> {Math.round((tf.scale / tf.fitScale) * 100)}%
                </button>
                <button type="button" onClick={() => zoomBy(1.18)} aria-label="Увеличить">
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <aside className="v2-chain-inspector">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, fontFamily: 'var(--v2-font-display)' }}>
                    Неизвестные вещества X
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--v2-font-mono)',
                      fontSize: 12,
                      color: 'var(--v2-ink-muted)',
                    }}
                  >
                    {revealedCount} / {compoundKeys.length}
                  </span>
                </div>
                <div className="v2-progress-track">
                  <div className="v2-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <div className="v2-x-matrix">
                {compoundKeys.map((xKey) => {
                  const isActive = selectedX === xKey;
                  const isRev = revealedKeys.has(xKey);
                  return (
                    <button
                      key={xKey}
                      ref={(el) => {
                        if (el) pillRefs.current.set(xKey, el);
                        else pillRefs.current.delete(xKey);
                      }}
                      type="button"
                      className={`v2-x-btn ${isRev ? 'revealed' : ''} ${isActive ? 'active' : ''}`}
                      onClick={() => handleSelectX(xKey, true)}
                    >
                      X{xKey}
                    </button>
                  );
                })}
              </div>

              {selectedX && activeCompound ? (
                <div className="v2-x-flashcard">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="v2-stage-badge">Вещество X{selectedX}</span>
                    <button
                      type="button"
                      className={`v2-pill-btn ${revealedKeys.has(selectedX) ? '' : 'tonal'}`}
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={() => toggleRevealX(selectedX)}
                    >
                      {revealedKeys.has(selectedX) ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{revealedKeys.has(selectedX) ? 'Скрыть' : 'Показать'}</span>
                    </button>
                  </div>

                  {revealedKeys.has(selectedX) ? (
                    <>
                      <div
                        className="v2-x-formula"
                        dangerouslySetInnerHTML={{
                          __html: activeCompound.formulaHtml || activeCompound.formulaPlain,
                        }}
                      />
                      <div className="v2-prop-grid">
                        {activeCompound.trivial && (
                          <div className="v2-prop-item">
                            <span className="v2-prop-label">Тривиальное название</span>
                            <span className="v2-prop-val">{activeCompound.trivial}</span>
                          </div>
                        )}
                        {activeCompound.color && (
                          <div className="v2-prop-item">
                            <span className="v2-prop-label">Цвет и агрегатное состояние</span>
                            <span className="v2-prop-val">{activeCompound.color}</span>
                          </div>
                        )}
                        {activeCompound.omega && (
                          <div className="v2-prop-item">
                            <span className="v2-prop-label" style={{ textTransform: 'none' }}>
                              {formatOmegaLabel(chain.omegaLabel)}, %
                            </span>
                            <span className="v2-prop-val" style={{ fontFamily: 'var(--v2-font-mono)' }}>
                              {activeCompound.omega}%
                            </span>
                          </div>
                        )}
                        {activeCompound.sources && (
                          <div className="v2-prop-item">
                            <span className="v2-prop-label">Литература / Олимпиады</span>
                            <span className="v2-prop-val" style={{ color: 'var(--v2-ink-muted)', fontSize: 12.5 }}>
                              {activeCompound.sources}
                            </span>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      {activeCompound.omega && (
                        <div className="v2-prop-item">
                          <span className="v2-prop-label" style={{ textTransform: 'none' }}>
                            Подсказка: {formatOmegaLabel(chain.omegaLabel)}, %
                          </span>
                          <span
                            style={{
                              fontFamily: 'var(--v2-font-mono)',
                              fontSize: 18,
                              fontWeight: 700,
                              color: 'var(--v2-accent)',
                            }}
                          >
                            {activeCompound.omega}%
                          </span>
                        </div>
                      )}
                      <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)', lineHeight: 1.45 }}>
                        Попробуйте определить формулу X{selectedX} по схеме и массовой доле, затем нажмите «Показать» (или клавишу <span className="v2-kbd">Space</span>).
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="v2-x-flashcard" style={{ color: 'var(--v2-ink-muted)', fontSize: 13 }}>
                  Выберите номер вещества X выше или кликните по рамке на схеме.
                </div>
              )}

              <AuthorNotes notes={chain.notes} page={chain.bookPage} />

              <div className="v2-chain-author-credit">
                <div className="v2-chain-author-icon" aria-hidden="true">
                  <BookOpen size={15} />
                </div>
                <div className="v2-chain-author-text">
                  <span className="v2-chain-author-label">Автор схемы превращений</span>
                  <strong className="v2-chain-author-name">
                    Н.&nbsp;В.&nbsp;Мещеряков
                    {chain.bookPage ? (
                      <span className="v2-chain-author-page">, стр. {chain.bookPage}</span>
                    ) : null}
                  </strong>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
