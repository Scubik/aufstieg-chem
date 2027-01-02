import { REACTION_MAP, reactionColorById } from '../data/namedReactions';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minus, Plus } from 'lucide-react';
import type { ChemBitmap, SequenceModel, SvgMoleculeTuple } from '../types/models';
import { SCREEN_SNAKE_CONFIG, buildSnakeBoard } from '../layout/snakeLayout';
import { hapticLight } from '../utils/telegram';

interface SnakeCanvasViewProps {
  sequence: SequenceModel;
  revealedNodes: Set<number>;
  isDark: boolean;
  adaptiveDark: boolean;
  useSvg?: boolean;
  svgMap?: Record<number, SvgMoleculeTuple> | null;
  onRevealedNodesChange: (next: Set<number>) => void;
  highlightedSteps?: Record<number, string[]>;
  activeHighlightReaction?: string | null;
  onNodeContextMenu?: (slotKey: string, clientX: number, clientY: number) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

// Reserve space before placing nodes and turns. Captions participate in board bounds.
function captionedReagent(
  original: ChemBitmap | null,
  names: string[],
  active: string | null,
  revealed: boolean,
  dark: boolean,
): ChemBitmap {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '600 35px "Segoe UI", sans-serif';
  ctx.font = font;
  const lines = revealed
    ? names.map((name) => {
        const label = REACTION_MAP[name]?.short ?? name;
        return { name, label, width: Math.ceil(ctx.measureText(label).width) + 52 };
      })
    : [
        {
          name: '__hidden__',
          label: names.length > 1 ? `Реакции (${names.length})` : 'Реакция',
          width: Math.ceil(ctx.measureText(names.length > 1 ? `Реакции (${names.length})` : 'Реакция').width) + 46,
        },
      ];
  // Always reserve height matching the full revealed pill stack so toggling never shifts layout
  const maxLines = Math.max(1, names.length);
  const fullW = Math.max(
    original?.width ?? 0,
    ...lines.map((l) => l.width),
    ...names.map((name) => Math.ceil(ctx.measureText(REACTION_MAP[name]?.short ?? name).width) + 52),
  );
  const offset = maxLines * 72;
  const height = offset + (original?.height ?? 0);
  canvas.width = fullW;
  canvas.height = height;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (revealed) {
    lines.forEach(({ name, label, width: w }, i) => {
      const color = reactionColorById(name, dark);
      const y = 72 * i + 3;
      drawRoundedRect(ctx, (fullW - w) / 2 + 2, y, w - 4, 56, 16);
      ctx.fillStyle = name === active ? color : dark ? '#0D1117' : '#fff';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = name === active ? (dark ? '#0f172a' : '#fff') : color;
      ctx.fillText(label, fullW / 2, y + 27);
    });
  } else {
    const { label, width: w } = lines[0];
    const y = (maxLines - 1) * 72 + 3;
    ctx.save();
    drawRoundedRect(ctx, (fullW - w) / 2 + 2, y, w - 4, 56, 16);
    ctx.fillStyle = dark ? '#1E293B' : '#F1F5F9';
    ctx.fill();
    ctx.setLineDash([10, 7]);
    ctx.strokeStyle = dark ? '#475569' : '#94A3B8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = dark ? '#94A3B8' : '#64748B';
    ctx.fillText(label, fullW / 2, y + 28);
  }

  if (original) {
    ctx.drawImage(original.canvas, (fullW - original.width) / 2, offset, original.width, original.height);
  }
  return { canvas, width: fullW, height, isColored: true };
}

function tintCanvas(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export const SnakeCanvasView: React.FC<SnakeCanvasViewProps> = ({
  sequence,
  revealedNodes,
  isDark,
  adaptiveDark,
  useSvg = false,
  svgMap = null,
  onRevealedNodesChange,
  highlightedSteps,
  activeHighlightReaction = null,
  onNodeContextMenu,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Named reactions on the scheme start HIDDEN and toggle open/closed on LKM click
  const [revealedReactions, setRevealedReactions] = useState<Set<number>>(new Set());

  useEffect(() => {
    setRevealedReactions(new Set());
  }, [sequence]);

  const useDarkBoard = isDark && adaptiveDark;
  const inkColor = useDarkBoard ? '#E6EDF3' : '#0F172A';

  const rxnStepIndices = useMemo(
    () =>
      Object.entries(highlightedSteps ?? {})
        .filter(([, arr]) => arr.length > 0)
        .map(([k]) => Number(k)),
    [highlightedSteps],
  );

  const board = useMemo(() => {
    if (!highlightedSteps) return buildSnakeBoard(sequence, SCREEN_SNAKE_CONFIG);
    const steps = sequence.steps.map((step, index) => {
      const names = highlightedSteps[index];
      if (!names?.length) return step;
      const reagent = captionedReagent(
        step.reaction.reagent,
        names,
        activeHighlightReaction,
        revealedReactions.has(index),
        useDarkBoard,
      );
      return { ...step, reaction: { ...step.reaction, reagent } };
    });
    return buildSnakeBoard({ ...sequence, steps }, { ...SCREEN_SNAKE_CONFIG, turnBlobPad: 124, reserveCaptions: true });
  }, [sequence, highlightedSteps, activeHighlightReaction, revealedReactions, useDarkBoard]);

  const path2dCache = useMemo(() => {
    const map = new Map<number, { sw: number; sh: number; path: Path2D }>();
    if (!useSvg || !svgMap || typeof Path2D === 'undefined') return map;
    for (const [k, tup] of Object.entries(svgMap)) {
      if (tup && tup[2]) {
        map.set(Number(k), { sw: Math.max(1, tup[0]), sh: Math.max(1, tup[1]), path: new Path2D(tup[2]) });
      }
    }
    return map;
  }, [useSvg, svgMap]);

  // Prepare tinted monochrome canvases once per board/theme
  const drawableMap = useMemo(() => {
    const map = new Map<HTMLCanvasElement, HTMLCanvasElement>();
    const process = (bmp: ChemBitmap) => {
      if (map.has(bmp.canvas)) return;
      if (!bmp.isColored && useDarkBoard) {
        map.set(bmp.canvas, tintCanvas(bmp.canvas, '#E6EDF3'));
      } else if (!bmp.isColored) {
        map.set(bmp.canvas, tintCanvas(bmp.canvas, '#0F172A'));
      } else {
        map.set(bmp.canvas, bmp.canvas);
      }
    };
    board.nodes.forEach((n) => process(n.bitmap));
    board.labels.forEach((l) => process(l.bitmap));
    return map;
  }, [board, useDarkBoard]);

  const hiddenCount = useMemo(
    () => board.nodes.filter((n) => n.hiddenByDefault).length,
    [board],
  );
  const allRevealed =
    (hiddenCount === 0 || revealedNodes.size >= hiddenCount) &&
    (rxnStepIndices.length === 0 || rxnStepIndices.every((i) => revealedReactions.has(i))) &&
    (hiddenCount > 0 || rxnStepIndices.length > 0);

  const transformRef = useRef({ scale: 1, panX: 0, panY: 0, fitScale: 1 });
  const [size, setSize] = useState({ w: 300, h: 300 });
  const fittedBoardRef = useRef<typeof board | null>(null);
  const fittedSeqRef = useRef<SequenceModel | null>(null);
  const drawRef = useRef<() => void>(() => {});

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = size.w;
    const h = size.h;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = useDarkBoard ? '#0D1117' : '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    const { scale, panX, panY } = transformRef.current;
    ctx.translate(panX, panY);
    ctx.scale(scale, scale);

    // Arrows
    const arrowStroke = Math.max(5.5, 1.8 / scale);
    const headLen = Math.max(28, 9 / scale);
    const headW = headLen * 0.45;
    ctx.strokeStyle = inkColor;
    ctx.fillStyle = inkColor;
    ctx.lineWidth = arrowStroke;
    ctx.lineCap = 'round';

    for (const a of board.arrows) {
      const rxns = highlightedSteps?.[a.stepIndex];
      const rxnRevealed = revealedReactions.has(a.stepIndex);
      const hasRxn = Boolean(rxns && rxns.length > 0 && rxnRevealed);
      const isFocused = Boolean(
        hasRxn && activeHighlightReaction && rxns!.includes(activeHighlightReaction),
      );
      const primary = hasRxn ? (isFocused ? activeHighlightReaction : rxns?.[0]) : undefined;
      const strokeCol = primary ? reactionColorById(primary, useDarkBoard) : inkColor;

      const angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const ex = a.x2 - Math.cos(angle) * (headLen * 0.7);
      const ey = a.y2 - Math.sin(angle) * (headLen * 0.7);

      if (hasRxn) {
        ctx.save();
        ctx.strokeStyle = strokeCol + (isFocused ? '55' : '24');
        ctx.lineWidth = arrowStroke * (isFocused ? 4.2 : 3.0);
        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = strokeCol;
      ctx.fillStyle = strokeCol;
      ctx.lineWidth = hasRxn ? arrowStroke * 1.35 : arrowStroke;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(a.x2, a.y2);
      ctx.lineTo(
        a.x2 - Math.cos(angle) * headLen + Math.sin(angle) * headW,
        a.y2 - Math.sin(angle) * headLen - Math.cos(angle) * headW,
      );
      ctx.lineTo(
        a.x2 - Math.cos(angle) * headLen - Math.sin(angle) * headW,
        a.y2 - Math.sin(angle) * headLen + Math.cos(angle) * headW,
      );
      ctx.closePath();
      ctx.fill();

    }
    ctx.strokeStyle = inkColor;
    ctx.fillStyle = inkColor;
    ctx.lineWidth = arrowStroke;

    // Labels
    for (const l of board.labels) {
      if (l.bitmap.isColored && useDarkBoard) {
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, l.x - 8, l.y - 8, l.width + 16, l.height + 16, 14);
        ctx.fill();
      }
      const lVec =
        useSvg && !l.bitmap.isColored && l.bitmap.recIdx !== undefined
          ? path2dCache.get(l.bitmap.recIdx)
          : undefined;
      if (lVec) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.scale(l.width / lVec.sw, l.height / lVec.sh);
        ctx.fillStyle = inkColor;
        ctx.fill(lVec.path, 'evenodd');
        ctx.restore();
      } else {
        const img = drawableMap.get(l.bitmap.canvas) ?? l.bitmap.canvas;
        ctx.drawImage(img, l.x, l.y, l.width, l.height);
      }
    }

    // Nodes
    const maskFill = useDarkBoard ? '#1E293B' : '#F1F5F9';
    const maskStroke = useDarkBoard ? '#475569' : '#CBD5E1';
    const maskText = useDarkBoard ? '#CBD5E1' : '#334155';

    for (const n of board.nodes) {
      const isMasked = n.hiddenByDefault && !revealedNodes.has(n.index);
      if (isMasked) {
        const cr = Math.max(20, 10 / scale);
        ctx.fillStyle = maskFill;
        ctx.strokeStyle = maskStroke;
        ctx.lineWidth = Math.max(4, 1.5 / scale);
        drawRoundedRect(ctx, n.x, n.y, n.width, n.height, cr);
        ctx.fill();
        ctx.stroke();

        const fontSize = Math.max(48, Math.min(130, Math.min(n.width, n.height) * 0.28));
        ctx.fillStyle = maskText;
        ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(n.stageNumber), n.x + n.width / 2, n.y + n.height / 2);
      } else {
        if (n.bitmap.isColored && useDarkBoard) {
          ctx.fillStyle = '#FFFFFF';
          drawRoundedRect(ctx, n.x - 10, n.y - 10, n.width + 20, n.height + 20, 16);
          ctx.fill();
        }
        const vec =
          useSvg && !n.bitmap.isColored && n.bitmap.recIdx !== undefined
            ? path2dCache.get(n.bitmap.recIdx)
            : undefined;
        if (vec) {
          ctx.save();
          ctx.translate(n.x, n.y);
          ctx.scale(n.width / vec.sw, n.height / vec.sh);
          ctx.fillStyle = inkColor;
          ctx.fill(vec.path, 'evenodd');
          ctx.restore();
        } else {
          const img = drawableMap.get(n.bitmap.canvas) ?? n.bitmap.canvas;
          ctx.drawImage(img, n.x, n.y, n.width, n.height);
        }
      }
    }

    ctx.restore();
  }, [board, drawableMap, inkColor, path2dCache, revealedNodes, revealedReactions, size, useDarkBoard, useSvg, highlightedSteps, activeHighlightReaction]);

  const resetFit = useCallback(() => {
    // Compute tight bounding box across nodes, labels, and arrows for accurate fit-to-screen
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of board.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    for (const l of board.labels) {
      minX = Math.min(minX, l.x);
      minY = Math.min(minY, l.y);
      maxX = Math.max(maxX, l.x + l.width);
      maxY = Math.max(maxY, l.y + l.height);
    }
    for (const a of board.arrows) {
      minX = Math.min(minX, a.x1, a.x2);
      minY = Math.min(minY, a.y1, a.y2);
      maxX = Math.max(maxX, a.x1, a.x2);
      maxY = Math.max(maxY, a.y1, a.y2);
    }
    if (!Number.isFinite(minX)) {
      minX = 0; minY = 0; maxX = board.width; maxY = board.height;
    }
    const contentW = Math.max(1, maxX - minX);
    const contentH = Math.max(1, maxY - minY);
    const padX = Math.min(48, size.w * 0.05);
    const padY = Math.min(48, size.h * 0.06);
    const availW = Math.max(80, size.w - padX * 2);
    const availH = Math.max(80, size.h - padY * 2);
    const fitScale = Math.min(availW / contentW, availH / contentH);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    transformRef.current = {
      scale: fitScale,
      fitScale,
      panX: size.w / 2 - cx * fitScale,
      panY: size.h / 2 - cy * fitScale,
    };
    fittedBoardRef.current = board;
    fittedSeqRef.current = sequence;
    drawRef.current();
  }, [board, sequence, size]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect;
        if (cr.width > 0 && cr.height > 0) {
          setSize({ w: cr.width, h: cr.height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  // Fit on initial open, board change, or significant width/height resize (ignore small mobile bar shifts)
  const fittedSizeRef = useRef({ w: 0, h: 0 });
  useEffect(() => {
    if (size.w <= 10 || size.h <= 10) return;
    const widthChanged = Math.abs(size.w - fittedSizeRef.current.w) > 24;
    const majorHeightChange = Math.abs(size.h - fittedSizeRef.current.h) > 140;
    if (fittedSeqRef.current !== sequence || widthChanged || majorHeightChange) {
      fittedSizeRef.current = { w: size.w, h: size.h };
      resetFit();
    } else {
      drawRef.current();
    }
  }, [sequence, board, size.w, size.h, resetFit]);

  useEffect(() => {
    draw();
  }, [draw]);

  const zoomAt = (px: number, py: number, factor: number) => {
    const t = transformRef.current;
    const minScale = Math.max(0.02, t.fitScale * 0.45);
    const maxScale = Math.max(1.5, t.fitScale * 14);
    const next = Math.max(minScale, Math.min(maxScale, t.scale * factor));
    const ratio = next / t.scale;
    t.panX = px - (px - t.panX) * ratio;
    t.panY = py - (py - t.panY) * ratio;
    t.scale = next;
    draw();
  };

  // Pointer gesture handling (pan, pinch, tap, double-tap)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    lastPinchDist: number;
    lastMidX: number;
    lastMidY: number;
  }>({ startX: 0, startY: 0, moved: false, lastPinchDist: 0, lastMidX: 0, lastMidY: 0 });
  const lastTapRef = useRef(0);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointersRef.current.set(e.pointerId, { x, y });

    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        startX: x,
        startY: y,
        moved: false,
        lastPinchDist: 0,
        lastMidX: x,
        lastMidY: y,
      };
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      gestureRef.current.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      gestureRef.current.lastMidX = (pts[0].x + pts[1].x) / 2;
      gestureRef.current.lastMidY = (pts[0].y + pts[1].y) / 2;
      gestureRef.current.moved = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const prev = pointersRef.current.get(e.pointerId)!;
    pointersRef.current.set(e.pointerId, { x, y });

    if (pointersRef.current.size === 1) {
      const dx = x - prev.x;
      const dy = y - prev.y;
      if (Math.hypot(x - gestureRef.current.startX, y - gestureRef.current.startY) > 6) {
        gestureRef.current.moved = true;
      }
      transformRef.current.panX += dx;
      transformRef.current.panY += dy;
      draw();
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const t = transformRef.current;
      const minScale = Math.max(0.02, t.fitScale * 0.45);
      const maxScale = Math.max(1.5, t.fitScale * 14);
      const factor = dist / Math.max(1, gestureRef.current.lastPinchDist);
      const nextScale = Math.max(minScale, Math.min(maxScale, t.scale * factor));
      const ratio = nextScale / t.scale;

      t.panX = midX - (midX - t.panX) * ratio + (midX - gestureRef.current.lastMidX);
      t.panY = midY - (midY - t.panY) * ratio + (midY - gestureRef.current.lastMidY);
      t.scale = nextScale;

      gestureRef.current.lastPinchDist = dist;
      gestureRef.current.lastMidX = midX;
      gestureRef.current.lastMidY = midY;
      gestureRef.current.moved = true;
      draw();
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const wasSingleTap = pointersRef.current.size === 1 && !gestureRef.current.moved;
    pointersRef.current.delete(e.pointerId);

    if (wasSingleTap && e.button === 0) {
      const t = transformRef.current;
      const bx = (x - t.panX) / t.scale;
      const by = (y - t.panY) / t.scale;
      const hit = board.nodes.find(
        (n) =>
          n.hiddenByDefault &&
          bx >= n.x - 16 &&
          bx <= n.x + n.width + 16 &&
          by >= n.y - 16 &&
          by <= n.y + n.height + 16,
      );

      if (hit) {
        hapticLight();
        const next = new Set(revealedNodes);
        if (next.has(hit.index)) next.delete(hit.index);
        else next.add(hit.index);
        onRevealedNodesChange(next);
        return;
      }

      // Clicking a named reaction pill/label toggles that reaction open/closed on LKM
      const hitLabel = board.labels.find(
        (l) =>
          highlightedSteps?.[l.stepIndex]?.length &&
          bx >= l.x - 14 &&
          bx <= l.x + l.width + 14 &&
          by >= l.y - 14 &&
          by <= l.y + l.height + 14,
      );
      if (hitLabel) {
        hapticLight();
        setRevealedReactions((prev) => {
          const next = new Set(prev);
          if (next.has(hitLabel.stepIndex)) next.delete(hitLabel.stepIndex);
          else next.add(hitLabel.stepIndex);
          return next;
        });
        return;
      }

      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        if (t.scale > t.fitScale * 1.4) resetFit();
        else zoomAt(x, y, 2.4);
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    }
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    gestureRef.current.moved = true;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const t = transformRef.current;
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      const minScale = Math.max(0.02, t.fitScale * 0.45);
      const maxScale = Math.max(1.5, t.fitScale * 14);
      const next = Math.max(minScale, Math.min(maxScale, t.scale * factor));
      const ratio = next / t.scale;
      t.panX = x - (x - t.panX) * ratio;
      t.panY = y - (y - t.panY) * ratio;
      t.scale = next;
      drawRef.current();
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  const onContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onNodeContextMenu) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const t = transformRef.current;
    const bx = (x - t.panX) / t.scale;
    const by = (y - t.panY) / t.scale;
    const hit = board.nodes.find(
      (n) =>
        bx >= n.x - 16 &&
        bx <= n.x + n.width + 16 &&
        by >= n.y - 16 &&
        by <= n.y + n.height + 16,
    );
    if (hit) {
      e.preventDefault();
      const slotKey = hit.index === 0 ? 's' : String(hit.index - 1);
      onNodeContextMenu(slotKey, e.clientX, e.clientY);
    }
  };

  return (
    <div ref={containerRef} className="snake-container">
      <canvas
        ref={canvasRef}
        className="snake-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={onContextMenu}
      />

      {hiddenCount > 0 && (
        <div className="snake-hint-pill">
          Нажмите на карточку, чтобы открыть
        </div>
      )}

      <div className="snake-controls">
        <button
          type="button"
          onClick={() => zoomAt(size.w / 2, size.h / 2, 0.78)}
          aria-label="Уменьшить"
        >
          <Minus size={18} />
        </button>
        <button type="button" onClick={resetFit} aria-label="Вместить">
          <Maximize2 size={17} />
        </button>
        <button
          type="button"
          onClick={() => zoomAt(size.w / 2, size.h / 2, 1.28)}
          aria-label="Увеличить"
        >
          <Plus size={18} />
        </button>
        {(hiddenCount > 0 || rxnStepIndices.length > 0) && (
          <button
            type="button"
            className="snake-reveal-all-btn"
            onClick={() => {
              hapticLight();
              if (allRevealed) {
                onRevealedNodesChange(new Set());
                setRevealedReactions(new Set());
              } else {
                onRevealedNodesChange(
                  new Set(board.nodes.filter((n) => n.hiddenByDefault).map((n) => n.index)),
                );
                setRevealedReactions(new Set(rxnStepIndices));
              }
            }}
            aria-label={allRevealed ? 'Скрыть всё' : 'Открыть всё'}
            style={{ color: 'var(--primary)', width: 'auto', padding: '0 12px', gap: 6, display: 'inline-flex', alignItems: 'center', fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap' }}
          >
            {allRevealed ? <EyeOff size={16} /> : <Eye size={16} />}
            <span>{allRevealed ? 'Скрыть всё' : 'Открыть всё'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
