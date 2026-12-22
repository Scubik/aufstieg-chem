/**
 * Faithful TypeScript port of `smiles_pipeline/render_acs1996.py` — the
 * monochrome ACS 1996 / Chemistry by Design SVG renderer.
 *
 * Uses `smiles-drawer` purely for SMILES parsing and 2D layout (including
 * stereochemistry wedges/dashes), then contracts protecting groups & common
 * substituents into single aliased atoms so all abbreviations stay rendered
 * as abbreviations, and finally emits crisp vector ACS 1996 SVG.
 */

import SmilesDrawer from 'smiles-drawer';
import {
  contractAbbreviations,
  edgeKey,
  preprocessBracketAbbreviations,
  type SimpleAtom,
  type SimpleBond,
  type SimpleGraph,
} from './abbreviations';

// Exact constants from render_acs1996.py
const BOND_SPACING_RATIO = 0.175;
const LINE_WIDTH_RATIO = 0.042;
const BOLD_WEDGE_RATIO = 0.21;
const HASH_COUNT = 5;
const FONT_SIZE_RATIO = 0.675;
const LABEL_GAP = 0.092;
const INK_INSET = 0.016;

interface Pt {
  x: number;
  y: number;
}

type Ring = number[];
type Box = [number, number, number, number]; // l, t, r, b

interface InkBox {
  bounds: Box;
  rounded: boolean;
}

interface TextRun {
  text: string;
  baseline: Pt;
  size: number;
  italic: boolean;
}

interface LabelData {
  runs: TextRun[];
  boxes: InkBox[];
}

function add(a: Pt, b: Pt): Pt {
  return { x: a.x + b.x, y: a.y + b.y };
}
function sub(a: Pt, b: Pt): Pt {
  return { x: a.x - b.x, y: a.y - b.y };
}
function scale(a: Pt, s: number): Pt {
  return { x: a.x * s, y: a.y * s };
}
function abs(a: Pt): number {
  return Math.hypot(a.x, a.y);
}
function cross(a: Pt, b: Pt): number {
  return a.x * b.y - a.y * b.x;
}
function dot(a: Pt, b: Pt): number {
  return a.x * b.x + a.y * b.y;
}
function mul(a: Pt, b: Pt): Pt {
  return { x: a.x * b.x - a.y * b.y, y: a.x * b.y + a.y * b.x };
}
function div(a: Pt, b: Pt): Pt {
  const d = b.x * b.x + b.y * b.y;
  return { x: (a.x * b.x + a.y * b.y) / d, y: (a.y * b.x - a.x * b.y) / d };
}
function conj(a: Pt): Pt {
  return { x: a.x, y: -a.y };
}
function rot90(a: Pt): Pt {
  return { x: -a.y, y: a.x };
}
function rect(r: number, theta: number): Pt {
  return { x: r * Math.cos(theta), y: r * Math.sin(theta) };
}
function phase(a: Pt): number {
  return Math.atan2(a.y, a.x);
}
function remainder(x: number, y: number): number {
  return x - y * Math.round(x / y);
}
function median(vals: number[]): number {
  if (vals.length === 0) return 1.0;
  const s = [...vals].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function ringEdges(ring: Ring): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let k = 0; k < ring.length; k++) {
    out.push([ring[k], ring[(k + 1) % ring.length]]);
  }
  return out;
}

function findRings(graph: SimpleGraph): Ring[] {
  const rings = new Map<string, Ring>();
  for (const key of graph.bondOrderMap.keys()) {
    const [sStr, eStr] = key.split('_');
    const start = Number(sStr);
    const end = Number(eStr);
    const parent = new Map<number, number | null>([[start, null]]);
    const todo: number[] = [start];
    let head = 0;
    while (head < todo.length && !parent.has(end)) {
      const i = todo[head++];
      for (const j of graph.adj[i]) {
        if (parent.has(j) || (i === start && j === end)) continue;
        parent.set(j, i);
        todo.push(j);
      }
    }
    if (parent.has(end)) {
      const path: number[] = [end];
      while (path[path.length - 1] !== start) {
        path.push(parent.get(path[path.length - 1])!);
      }
      const rKey = ringEdges(path)
        .map(([i, j]) => edgeKey(i, j))
        .sort()
        .join('|');
      rings.set(rKey, path);
    }
  }
  return Array.from(rings.values());
}

function winding(ring: Ring, pts: Pt[]): number {
  let sum = 0;
  for (const [i, j] of ringEdges(ring)) {
    sum += cross(pts[i], pts[j]);
  }
  return sum > 0 ? 1 : -1;
}

function regularRing(ring: Ring, pts: Pt[]): Pt[] | null {
  if (ring.length > 7) return null;
  const vectors = ringEdges(ring).map(([i, j]) => sub(pts[j], pts[i]));
  const turn = ((Math.PI * 2) / ring.length) * winding(ring, pts);
  const basis = ring.map((_, k) => rect(1, k * turn));
  let sumRatio: Pt = { x: 0, y: 0 };
  for (let k = 0; k < vectors.length; k++) {
    sumRatio = add(sumRatio, div(vectors[k], basis[k]));
  }
  let angle = phase(sumRatio);
  const quarter = Math.PI / 2;
  let bestDelta = Infinity;
  for (let k = 0; k < ring.length; k++) {
    const d = remainder(angle + k * turn, quarter);
    if (Math.abs(d) < Math.abs(bestDelta)) bestDelta = d;
  }
  if (Math.abs(bestDelta) < (4 * Math.PI) / 180) {
    angle -= bestDelta;
  }
  const rot = rect(1, angle);
  const ideal = basis.map((u) => mul(rot, u));
  for (let k = 0; k < vectors.length; k++) {
    if (abs(sub(vectors[k], ideal[k])) > 0.19) return null;
  }
  return ideal;
}

function chainVector(
  i: number,
  j: number,
  graph: SimpleGraph,
  pts: Pt[],
  radial: Map<number, Pt>,
): Pt {
  const v = sub(pts[j], pts[i]);
  const len = abs(v);
  if (len < 0.8 || len > 1.22) return v;

  const radI = radial.get(i);
  if (radI && Math.abs(phase(div(v, radI))) < (6 * Math.PI) / 180) {
    return radI;
  }
  const radJ = radial.get(j);
  if (radJ) {
    const negRad = scale(radJ, -1);
    if (Math.abs(phase(div(v, negRad))) < (6 * Math.PI) / 180) {
      return negRad;
    }
  }

  for (const center of [i, j]) {
    const nbrs = graph.adj[center];
    if (nbrs.length !== 2 || graph.atoms[center].sym !== 'C') continue;
    const [a, b] = nbrs;
    if (
      !nbrs.every((n) => graph.atoms[n].alias && graph.adj[n].length === 1)
    ) {
      continue;
    }
    const left = sub(pts[a], pts[center]);
    const right = sub(pts[b], pts[center]);
    if (
      Math.abs(left.y - right.y) < 0.09 &&
      Math.abs(left.x + right.x) < 0.12 &&
      left.x * right.x < 0 &&
      Math.abs(v.y) > 0.32 &&
      Math.abs(v.y) < 0.71
    ) {
      return {
        x: Math.sign(v.x || 1) * (Math.sqrt(3) / 2),
        y: Math.sign(v.y || 1) * 0.5,
      };
    }
  }

  const angle = phase(v);
  const delta = remainder(angle, Math.PI / 6);
  return Math.abs(delta) <= (6 * Math.PI) / 180 ? rect(1, angle - delta) : v;
}

function layoutPoints(graph: SimpleGraph, rings: Ring[]): Pt[] {
  const raw: Pt[] = graph.atoms.map((a) => ({ x: a.x, y: a.y }));
  const lengths: number[] = [];
  for (const key of graph.bondOrderMap.keys()) {
    const [iStr, jStr] = key.split('_');
    const d = abs(sub(raw[Number(jStr)], raw[Number(iStr)]));
    if (d > 1e-6) lengths.push(d);
  }
  const unit = median(lengths.length > 0 ? lengths : [1.0]);
  const pts: Pt[] = raw.map((p) => scale(sub(p, raw[0]), 1 / unit));

  const vectors = new Map<string, Pt>();
  const radial = new Map<number, Pt>();
  for (const ring of rings) {
    const ideal = regularRing(ring, pts);
    if (!ideal) return pts;
    const edges = ringEdges(ring);
    for (let k = 0; k < edges.length; k++) {
      const [i, j] = edges[k];
      const v = ideal[k];
      const fwd = `${i}_${j}`;
      const existing = vectors.get(fwd);
      if (existing && abs(sub(existing, v)) > 1e-5) return pts;
      vectors.set(fwd, v);
      vectors.set(`${j}_${i}`, scale(v, -1));
      const prevV = ideal[(k - 1 + ideal.length) % ideal.length];
      const outward = sub(prevV, v);
      const olen = abs(outward);
      if (olen > 1e-6) {
        radial.set(i, scale(outward, 1 / olen));
      }
    }
  }

  const result: Pt[] = pts.map((p) => ({ ...p }));
  const seen = new Set<number>();
  for (let start = 0; start < pts.length; start++) {
    if (seen.has(start)) continue;
    const component = [start];
    seen.add(start);
    for (let idx = 0; idx < component.length; idx++) {
      const i = component[idx];
      for (const j of graph.adj[i]) {
        if (seen.has(j)) continue;
        const v = vectors.get(`${i}_${j}`) ?? chainVector(i, j, graph, pts, radial);
        result[j] = add(result[i], v);
        seen.add(j);
        component.push(j);
      }
    }
    let sx = 0;
    let sy = 0;
    for (const i of component) {
      sx += pts[i].x - result[i].x;
      sy += pts[i].y - result[i].y;
    }
    sx /= component.length;
    sy /= component.length;
    for (const i of component) {
      result[i].x += sx;
      result[i].y += sy;
    }
  }

  // Guard against inverting local order at a stereocentre
  for (let i = 0; i < graph.adj.length; i++) {
    const nbrs = graph.adj[i];
    for (let k = 0; k < nbrs.length; k++) {
      const j = nbrs[k];
      for (let mIdx = 0; mIdx < k; mIdx++) {
        const m = nbrs[mIdx];
        const before = cross(sub(pts[j], pts[i]), sub(pts[m], pts[i]));
        const after = cross(sub(result[j], result[i]), sub(result[m], result[i]));
        if (Math.abs(before) > 0.12 && before * after <= 0) {
          return pts;
        }
      }
    }
  }
  return result;
}

function doubleOffset(
  b: number,
  e: number,
  graph: SimpleGraph,
  pts: Pt[],
  rings: Ring[],
): [number, number] {
  const { atoms, adj, bondOrderMap } = graph;
  const targetKey = edgeKey(b, e);

  const faces = rings.filter((r) => ringEdges(r).some(([i, j]) => edgeKey(i, j) === targetKey));
  if (faces.length > 0) {
    const score = (ring: Ring): number => {
      let doubles = 0;
      for (const [i, j] of ringEdges(ring)) {
        if (bondOrderMap.get(edgeKey(i, j)) === 2) doubles++;
      }
      const six = ring.length === 6 ? 1 : 0;
      const benzene =
        six && doubles >= 2 && ring.every((idx) => atoms[idx].sym === 'C') ? 1 : 0;
      return benzene * 1e6 + six * 1e4 + doubles * 100 - ring.length;
    };
    let best = faces[0];
    let bestS = score(best);
    for (let k = 1; k < faces.length; k++) {
      const s = score(faces[k]);
      if (s > bestS) {
        best = faces[k];
        bestS = s;
      }
    }
    const forward = best[(best.indexOf(b) + 1) % best.length] === e;
    const side = winding(best, pts) * (forward ? 1 : -1);
    return [side, BOND_SPACING_RATIO * Math.tan(Math.PI / best.length)];
  }

  if (
    (adj[b].length === 1 && atoms[b].sym !== 'C') ||
    (adj[e].length === 1 && atoms[e].sym !== 'C')
  ) {
    return [0, 0];
  }

  const axis = sub(pts[e], pts[b]);
  const sides: number[] = [];
  for (const i of [b, e]) {
    for (const j of adj[i]) {
      if (j === b || j === e) continue;
      const t = cross(axis, sub(pts[j], pts[i]));
      if (Math.abs(t) > 1e-4) sides.push(t > 0 ? 1 : -1);
    }
  }
  const sum = sides.reduce((acc, v) => acc + v, 0);
  const vote = sum !== 0 ? sum : sides[0] ?? 1;
  return [vote > 0 ? 1 : -1, BOND_SPACING_RATIO / Math.sqrt(3)];
}

// Each pair is [right_attached (extends right), left_attached (extends left)].
const ORIENTED: Array<[string, string]> = [
  ['OH', 'HO'],
  ['NH', 'HN'],
  ['NH2', 'H2N'],
  ['SH', 'HS'],
  ['OTBS', 'TBSO'],
  ['OTMS', 'TMSO'],
  ['OTES', 'TESO'],
  ['OTIPS', 'TIPSO'],
  ['OTBDPS', 'TBDPSO'],
  ['OPMB', 'PMBO'],
  ['OBn', 'BnO'],
  ['OBz', 'BzO'],
  ['OAc', 'AcO'],
  ['OPiv', 'PivO'],
  ['OMOM', 'MOMO'],
  ['OSEM', 'SEMO'],
  ['OTHP', 'THPO'],
  ['OMs', 'MsO'],
  ['OTs', 'TsO'],
  ['OTf', 'TfO'],
  ['OMe', 'MeO'],
  ['OEt', 'EtO'],
  ['OiPr', 'iPrO'],
  ['OtBu', 'tBuO'],
  ['CHO', 'OHC'],
  ['CO2H', 'HO2C'],
  ['CO2Me', 'MeO2C'],
  ['CO2Et', 'EtO2C'],
  ['CO2Bu', 'BuO2C'],
  ['CO2tBu', 'tBuO2C'],
  ['CO2iPr', 'iPrO2C'],
  ['CO2Bn', 'BnO2C'],
  ['NO2', 'O2N'],
  ['SO2', 'O2S'],
  ['PO2', 'O2P'],
  ['CO2', 'O2C'],
  ['SO', 'OS'],
  ['SO2Ph', 'PhO2S'],
  ['SO2Me', 'MeO2S'],
  ['SnBu3', 'Bu3Sn'],
  ['SnMe3', 'Me3Sn'],
  ['SePh', 'PhSe'],
  ['TePh', 'PhTe'],
  ['NHBoc', 'BocHN'],
  ['NHAc', 'AcHN'],
  ['NHCbz', 'CbzHN'],
  ['NHBz', 'BzHN'],
  ['NHPiv', 'PivHN'],
  ['NHTs', 'TsHN'],
  ['NHMs', 'MsHN'],
  ['NHTf', 'TfHN'],
  ['NMe2', 'Me2N'],
  ['NEt2', 'Et2N'],
  ['SMe', 'MeS'],
  ['SEt', 'EtS'],
  ['SPh', 'PhS'],
  ['CF3', 'F3C'],
];

const CENTRE: Record<string, number> = {
  O2S: 2,
  O2N: 2,
  O2P: 2,
  O2C: 2,
  HO2C: 3,
  OS: 1,
  SO2: 0,
  NO2: 0,
  PO2: 0,
  CO2: 0,
  SO: 0,
  NH: 0,
  HN: 1,
};

// Cached browser canvas font metrics for exact Arial Bold glyph bounds.
let measureCtx: CanvasRenderingContext2D | null = null;
const glyphCache = new Map<string, [number, Box]>();

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  measureCtx = c.getContext('2d');
  return measureCtx;
}

function glyph(ch: string, italic = false): [number, Box] {
  const key = `${italic ? 'i' : 'n'}:${ch}`;
  const cached = glyphCache.get(key);
  if (cached) return cached;

  const ctx = getMeasureCtx();
  if (ctx) {
    const px = 200;
    ctx.font = `${italic ? 'italic ' : ''}700 ${px}px Arial, "Liberation Sans", "DejaVu Sans", sans-serif`;
    const m = ctx.measureText(ch);
    const adv = m.width / px;
    const l = -(m.actualBoundingBoxLeft ?? 0) / px;
    const r = (m.actualBoundingBoxRight ?? m.width) / px;
    const t = -(m.actualBoundingBoxAscent ?? px * 0.72) / px;
    const b = (m.actualBoundingBoxDescent ?? 0) / px;
    const res: [number, Box] = [adv, [l, t, r, b]];
    glyphCache.set(key, res);
    return res;
  }

  // Fallback approximate Arial Bold metrics if DOM canvas unavailable
  const w = ch === 'i' || ch === 'l' || ch === 'I' ? 0.28 : ch === 'M' || ch === 'W' ? 0.85 : 0.62;
  const res: [number, Box] = [w, [0.03, -0.72, w - 0.03, ch === 'g' || ch === 'p' ? 0.2 : 0.01]];
  glyphCache.set(key, res);
  return res;
}

function typeset(text: string, anchor: number, pos: Pt, charge = 0): LabelData {
  const size = FONT_SIZE_RATIO;
  const y = -glyph('H')[1][1] * (size / 2);
  const runs: TextRun[] = [];
  const boxes: InkBox[] = [];
  let x = 0;
  let remaining = text;

  const pieces: Array<[string, number, number, boolean]> = [];
  if (
    remaining.startsWith('i-') ||
    remaining.startsWith('iPr') ||
    remaining.startsWith('iBu')
  ) {
    pieces.push(['i', 1.0, 0.0, true]);
    remaining = remaining.slice(1);
  }
  // Group contiguous digits vs non-digits
  let idx = 0;
  while (idx < remaining.length) {
    const isDigit = remaining[idx] >= '0' && remaining[idx] <= '9';
    let end = idx + 1;
    while (
      end < remaining.length &&
      (remaining[end] >= '0' && remaining[end] <= '9') === isDigit
    ) {
      end++;
    }
    const chunk = remaining.slice(idx, end);
    pieces.push(isDigit ? [chunk, 0.73, 0.225, false] : [chunk, 1.0, 0.0, false]);
    idx = end;
  }
  if (charge !== 0) {
    const sign = charge > 0 ? '+' : '−';
    const mag = Math.abs(charge) > 1 ? String(Math.abs(charge)) : '';
    pieces.push([mag + sign, 0.68, -0.46, false]);
  }

  for (const [chunk, factor, drop, italic] of pieces) {
    const sc = factor * size;
    const baselineY = y + drop * size;
    runs.push({ text: chunk, baseline: { x, y: baselineY }, size: sc, italic });
    for (const ch of chunk) {
      const [advance, [l, t, r, b]] = glyph(ch, italic);
      boxes.push({
        bounds: [x + l * sc, baselineY + t * sc, x + r * sc, baselineY + b * sc],
        rounded: ch === 'O' || ch === 'C' || ch === 'G' || ch === 'o',
      });
      x += advance * sc;
    }
  }

  const safeAnchor = Math.max(0, Math.min(boxes.length - 1, anchor));
  const ink = boxes[safeAnchor].bounds;
  const offX = pos.x - (ink[0] + ink[2]) / 2;
  const offY = pos.y;

  return {
    runs: runs.map((r) => ({
      ...r,
      baseline: { x: r.baseline.x + offX, y: r.baseline.y + offY },
    })),
    boxes: boxes.map((bx) => ({
      bounds: [
        bx.bounds[0] + offX,
        bx.bounds[1] + offY,
        bx.bounds[2] + offX,
        bx.bounds[3] + offY,
      ],
      rounded: bx.rounded,
    })),
  };
}

function atomLabel(i: number, graph: SimpleGraph, pts: Pt[]): LabelData | null {
  const atom = graph.atoms[i];
  const { sym, alias, charge } = atom;
  if (sym === 'C' && !alias && !charge) return null;

  const directions = graph.adj[i].map((j) => sub(pts[j], pts[i]));
  const horizontal = directions
    .filter((v) => abs(v) > 1e-6)
    .map((v) => v.x / abs(v));
  const blockedLeft = horizontal.length > 0 && Math.min(...horizontal) < -0.6;
  const blockedRight = horizontal.length > 0 && Math.max(...horizontal) > 0.6;
  const sumH = horizontal.reduce((a, b) => a + b, 0);
  let extendLeft = sumH > 0.2;

  let text: string;
  let anchor: number;
  if (alias) {
    text = alias;
    for (const [right, left] of ORIENTED) {
      if (text === right || text === left) {
        if (Math.abs(sumH) <= 0.2) {
          extendLeft = text === left;
        }
        text = extendLeft ? left : right;
        break;
      }
    }
    const alphaIndices: number[] = [];
    for (let k = 0; k < text.length; k++) {
      if (/[A-Za-z]/.test(text[k])) alphaIndices.push(k);
    }
    anchor =
      alphaIndices.length > 0
        ? extendLeft
          ? alphaIndices[alphaIndices.length - 1]
          : alphaIndices[0]
        : 0;
    if (text in CENTRE) anchor = CENTRE[text];
  } else {
    const h = atom.hCount;
    const hydrogens = h ? (h === 1 ? 'H' : `H${h}`) : '';
    text = extendLeft ? hydrogens + sym : sym + hydrogens;
    anchor = extendLeft ? hydrogens.length : 0;
  }

  if (
    blockedLeft &&
    blockedRight &&
    (text in CENTRE || (!alias && atom.hCount > 0))
  ) {
    const center = alias ? text[anchor] : sym;
    const tail = text.slice(0, anchor) + text.slice(anchor + center.length);
    const sumY = directions.reduce((acc, v) => acc + v.y, 0);
    const below = sumY < 0;
    const dy = below ? 0.58 : /\d/.test(tail) ? -0.72 : -0.58;
    const head = typeset(center, 0, pts[i], charge);
    const extra = typeset(tail, 0, { x: pts[i].x, y: pts[i].y + dy });
    return {
      runs: [...head.runs, ...extra.runs],
      boxes: [...head.boxes, ...extra.boxes],
    };
  }

  return typeset(text, anchor, pts[i], charge);
}

function intersection(
  p: Pt,
  u: Pt,
  half: number,
  ink: InkBox,
  gap: number,
): [number, number] | null {
  const { bounds: box, rounded } = ink;
  if (rounded) {
    const [l, t, r, b] = box;
    const center: Pt = { x: (l + r) / 2, y: (t + b) / 2 };
    const radius = Math.max(r - l, b - t) / 2 + gap;
    const local = mul(sub(center, p), conj(u));
    const distance = Math.max(0, Math.abs(local.y) - half);
    if (distance > radius) return null;
    const span = Math.sqrt(radius * radius - distance * distance);
    return [local.x - span, local.x + span];
  }

  let lo = -Infinity;
  let hi = Infinity;
  const axes: Array<[number, number, number, number, number]> = [
    [p.x, u.x, u.y, box[0], box[2]],
    [p.y, u.y, u.x, box[1], box[3]],
  ];
  for (const [origin, velocity, normal, low, high] of axes) {
    const pad = gap + half * Math.abs(normal);
    const a = low - pad - origin;
    const b = high + pad - origin;
    if (Math.abs(velocity) < 1e-8) {
      if (a > 0 || b < 0) return null;
    } else {
      const t1 = a / velocity;
      const t2 = b / velocity;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
      if (lo > hi) return null;
    }
  }
  return [lo, hi];
}

function trim(p: Pt, u: Pt, half: number, boxes: InkBox[], gap: number): number {
  let maxT = 0;
  for (const box of boxes) {
    const hit = intersection(p, u, half, box, gap);
    if (hit && hit[1] > maxT) maxT = hit[1];
  }
  return maxT;
}

function band(p: Pt, q: Pt, startHalf: number, endHalf: number): Pt[] {
  const diff = sub(q, p);
  const len = abs(diff);
  if (len < 1e-9) return [];
  const normal = rot90(scale(diff, 1 / len));
  return [
    add(p, scale(normal, startHalf)),
    sub(p, scale(normal, startHalf)),
    sub(q, scale(normal, endHalf)),
    add(q, scale(normal, endHalf)),
  ];
}

function joinDist(
  i: number,
  j: number,
  offset: Pt,
  pts: Pt[],
  graph: SimpleGraph,
): number {
  const others = graph.adj[i].filter((k) => k !== j);
  const uDiff = sub(pts[j], pts[i]);
  const uLen = abs(uDiff);
  if (uLen < 1e-6) return 0;
  const u = scale(uDiff, 1 / uLen);
  const hasOffset = Math.abs(offset.x) > 1e-9 || Math.abs(offset.y) > 1e-9;

  const terminalDouble = (k: number): boolean =>
    graph.adj[k].length === 1 &&
    graph.atoms[k].sym !== 'C' &&
    graph.bondOrderMap.get(edgeKey(i, k)) === 2;

  const filtered =
    !hasOffset && others.length > 1
      ? others.filter((k) => !terminalDouble(k))
      : others;

  for (const k of filtered) {
    let v = sub(pts[k], pts[i]);
    const vLen = abs(v);
    if (vLen < 1e-6) continue;
    v = scale(v, 1 / vLen);
    const sine = cross(u, v);
    if (Math.abs(sine) < 0.15) continue;
    const cosine = dot(u, v);
    const miter =
      (LINE_WIDTH_RATIO / 2) * Math.min(2, Math.abs(sine) / (1 - cosine));
    if (hasOffset) {
      const outside = cross(u, offset) * sine < 0;
      if (outside && filtered.length > 1) continue;
      const t = cross(v, offset) / sine;
      return Math.max(-0.2, Math.min(0.2, t)) - (outside ? miter : 0);
    }
    if (filtered.length === 1) {
      if (terminalDouble(k)) {
        return -miter - BOND_SPACING_RATIO / (2 * Math.abs(sine));
      }
      return -miter;
    }
  }
  return 0;
}

function bondPolygons(
  bond: SimpleBond,
  graph: SimpleGraph,
  pts: Pt[],
  rings: Ring[],
  labels: Map<number, LabelData>,
): Pt[][] {
  const { b: i, e: j, order, stereo } = bond;
  const a = pts[i];
  const b = pts[j];
  const diff = sub(b, a);
  const length = abs(diff);
  if (length < 1e-6) return [];

  const u = scale(diff, 1 / length);
  const normal = rot90(u);
  const half = LINE_WIDTH_RATIO / 2;
  const sep = BOND_SPACING_RATIO;
  const isWedge = order === 1 && (stereo === 1 || stereo === 6);
  const wide = isWedge ? BOLD_WEDGE_RATIO / 2 : half;
  const [side, inset] = order === 2 ? doubleOffset(i, j, graph, pts, rings) : [1, 0];
  const symmetric = order === 2 && side === 0;
  const boxesA = labels.get(i)?.boxes ?? [];
  const boxesB = labels.get(j)?.boxes ?? [];
  const extra = symmetric ? sep / 2 : 0;

  let start = 0;
  let end = length;
  let chosenGap = LABEL_GAP;
  for (const gap of [LABEL_GAP, LABEL_GAP / 2, 0.01]) {
    chosenGap = gap;
    start = Math.max(0, trim(a, u, half + extra, boxesA, gap));
    end = length - Math.max(0, trim(b, scale(u, -1), wide + extra, boxesB, gap));
    if (end - start >= 0.16) break;
  }
  if (end <= start) return [];

  const polys: Pt[][] = [];
  if (isWedge) {
    const p = add(a, scale(u, start));
    let q = add(a, scale(u, end));
    if (stereo === 1) {
      const poly = band(p, q, half, wide);
      if (poly.length) polys.push(poly);
    } else {
      if (boxesB.length === 0 && graph.adj[j].length > 1) {
        q = sub(q, scale(u, Math.min(0.14, 0.2 * (end - start))));
      }
      const pq = sub(q, p);
      const count = Math.max(2, Math.round(abs(pq) * HASH_COUNT));
      for (let k = 1; k <= count; k++) {
        const center = sub(add(p, scale(pq, k / count)), scale(u, half));
        const radius = half + ((wide - half) * (k - 1)) / (count - 1);
        const poly = band(
          sub(center, scale(normal, radius)),
          add(center, scale(normal, radius)),
          half,
          half,
        );
        if (poly.length) polys.push(poly);
      }
    }
    return polys;
  }

  const stroke = (distance: number) => {
    const offset = scale(normal, distance);
    const p = add(a, offset);
    const q = add(b, offset);
    let t0: number;
    let t1: number;
    if (distance !== 0 && !symmetric) {
      t0 = Math.max(inset, trim(p, u, half, boxesA, chosenGap));
      t1 = length - Math.max(inset, trim(q, scale(u, -1), half, boxesB, chosenGap));
    } else {
      t0 = boxesA.length > 0 ? start : joinDist(i, j, offset, pts, graph);
      t1 = boxesB.length > 0 ? end : length - joinDist(j, i, offset, pts, graph);
    }

    const cuts: Array<[number, number]> = [];
    for (const [atom, label] of labels.entries()) {
      if (atom === i || atom === j) continue;
      for (const box of label.boxes) {
        const hit = intersection(p, u, half, box, LABEL_GAP);
        if (hit && hit[0] < t1 && hit[1] > t0) cuts.push(hit);
      }
    }
    cuts.sort((x, y) => x[0] - y[0]);
    for (const [low, high] of cuts) {
      if (low - t0 > 0.02) {
        const poly = band(add(p, scale(u, t0)), add(p, scale(u, low)), half, half);
        if (poly.length) polys.push(poly);
      }
      t0 = Math.max(t0, high);
    }
    if (t1 - t0 > 0.02) {
      const poly = band(add(p, scale(u, t0)), add(p, scale(u, t1)), half, half);
      if (poly.length) polys.push(poly);
    }
  };

  if (symmetric) {
    stroke(-sep / 2);
    stroke(sep / 2);
  } else {
    stroke(0);
    if (order === 2) {
      stroke(side * sep);
    } else if (order === 3) {
      stroke(-sep);
      stroke(sep);
    }
  }
  return polys;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderGraphToAcs1996Svg(
  graph: SimpleGraph,
  maxW = 156,
  maxH = 112,
): string | null {
  if (graph.atoms.length === 0 || maxW <= 0 || maxH <= 0) return null;

  const rings = findRings(graph);
  const pts = layoutPoints(graph, rings);
  const labels = new Map<number, LabelData>();
  for (let i = 0; i < pts.length; i++) {
    const lbl = atomLabel(i, graph, pts);
    if (lbl) labels.set(i, lbl);
  }

  const polygons: Pt[][] = [];
  for (const bond of graph.bonds) {
    for (const poly of bondPolygons(bond, graph, pts, rings, labels)) {
      polygons.push(poly);
    }
  }
  const runs: TextRun[] = [];
  for (const lbl of labels.values()) {
    for (const r of lbl.runs) runs.push(r);
  }

  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  let hasBounds = false;
  for (const poly of polygons) {
    for (const p of poly) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
      hasBounds = true;
    }
  }
  for (const lbl of labels.values()) {
    for (const bx of lbl.boxes) {
      const [l, t, r, b] = bx.bounds;
      if (l < x0) x0 = l;
      if (r > x1) x1 = r;
      if (t < y0) y0 = t;
      if (b > y1) y1 = b;
      hasBounds = true;
    }
  }
  if (!hasBounds) return null;

  const margin = 0.34;
  const sc = Math.min(
    maxW / (x1 - x0 + 2 * margin),
    maxH / (y1 - y0 + 2 * margin),
  );
  const ox = (maxW - sc * (x0 + x1)) / 2;
  const oy = (maxH - sc * (y0 + y1)) / 2;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW}" height="${maxH}" viewBox="0 0 ${maxW} ${maxH}">`,
    `<rect width="100%" height="100%" fill="white"/>`,
    `<g transform="translate(${ox.toFixed(4)} ${oy.toFixed(4)}) scale(${sc.toFixed(5)})" fill="black" font-family="Arial, Liberation Sans, DejaVu Sans, sans-serif" font-weight="700" font-kerning="none">`,
  ];

  for (const poly of polygons) {
    const ptsStr = poly.map((p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`).join(' ');
    parts.push(`<polygon points="${ptsStr}"/>`);
  }
  for (const run of runs) {
    const sw = (2 * run.size * INK_INSET).toFixed(5);
    const style = run.italic ? ' font-style="italic"' : '';
    parts.push(
      `<text x="${run.baseline.x.toFixed(5)}" y="${run.baseline.y.toFixed(5)}" font-size="${run.size.toFixed(5)}" stroke="white" stroke-linejoin="round" stroke-width="${sw}"${style}>${escapeXml(run.text)}</text>`,
    );
  }
  parts.push('</g></svg>');
  return parts.join('');
}

interface SDVertex {
  id: number;
  position: { x: number; y: number };
  value: {
    element: string;
    charge?: number;
    isAromatic?: boolean;
    bracket?: {
      isotope?: number | null;
      element?: string;
      charge?: number | null;
      hcount?: number | null;
    } | null;
  };
}

interface SDEdge {
  sourceId: number;
  targetId: number;
  weight?: number;
  bondType?: string;
  wedge?: string;
  isPartOfAromaticRing?: boolean;
}

interface SDGraph {
  vertices: SDVertex[];
  edges: SDEdge[];
}

function smilesDrawerGraphToSimple(
  sdGraph: SDGraph,
  aliasMap: Map<number, string>,
): SimpleGraph {
  // Drop redundant explicit H vertices (e.g. chiral [C@H] H atoms added by smiles-drawer)
  // unless they are bonded to a hetero/terminal or alone.
  const degree = new Map<number, number>();
  for (const e of sdGraph.edges) {
    degree.set(e.sourceId, (degree.get(e.sourceId) ?? 0) + 1);
    degree.set(e.targetId, (degree.get(e.targetId) ?? 0) + 1);
  }
  const vertexById = new Map<number, SDVertex>();
  for (const v of sdGraph.vertices) vertexById.set(v.id, v);

  const dropH = new Set<number>();
  for (const v of sdGraph.vertices) {
    if (v.value.element === 'H' && (degree.get(v.id) ?? 0) === 1 && !v.value.bracket?.isotope) {
      const e = sdGraph.edges.find((ed) => ed.sourceId === v.id || ed.targetId === v.id);
      if (e) {
        const otherId = e.sourceId === v.id ? e.targetId : e.sourceId;
        const other = vertexById.get(otherId);
        // Hide explicit H bonded to carbon/hetero when not isolated
        if (other && other.value.element !== 'H' && (degree.get(otherId) ?? 0) >= 2) {
          dropH.add(v.id);
        }
      }
    }
  }

  const idToIdx = new Map<number, number>();
  const atoms: SimpleAtom[] = [];
  for (const v of sdGraph.vertices) {
    if (dropH.has(v.id)) continue;
    idToIdx.set(v.id, atoms.length);
    const iso = v.value.bracket?.isotope ?? null;
    const rawAlias = iso !== null && aliasMap.has(iso) ? aliasMap.get(iso)! : null;
    const sym = v.value.element || 'C';
    const charge = v.value.bracket?.charge ?? v.value.charge ?? 0;
    atoms.push({
      x: v.position.x,
      y: v.position.y,
      sym: rawAlias ? 'C' : sym,
      alias: rawAlias,
      charge: rawAlias ? 0 : charge,
      hCount: 0,
      aromatic: Boolean(v.value.isAromatic),
    });
  }

  const bonds: SimpleBond[] = [];
  const adj: number[][] = Array.from({ length: atoms.length }, () => []);
  const bondOrderMap = new Map<string, number>();
  const aromaticEdges = new Set<string>();

  for (const e of sdGraph.edges) {
    const b = idToIdx.get(e.sourceId);
    const t = idToIdx.get(e.targetId);
    if (b === undefined || t === undefined || b === t) continue;
    let order = 1;
    if (e.bondType === '=' || e.weight === 2) order = 2;
    else if (e.bondType === '#' || e.weight === 3) order = 3;
    let stereo = 0;
    if (e.wedge === 'up') stereo = 1;
    else if (e.wedge === 'down') stereo = 6;
    const isArom = Boolean(e.isPartOfAromaticRing);
    const ek = edgeKey(b, t);
    if (isArom) aromaticEdges.add(ek);
    bonds.push({ b, e: t, order, stereo, aromatic: isArom });
    adj[b].push(t);
    adj[t].push(b);
    bondOrderMap.set(ek, order);
  }

  // Recompute implicit H counts on unaliased heteroatoms
  const stdVal: Record<string, number> = { N: 3, O: 2, S: 2, P: 3, F: 1, Cl: 1, Br: 1, I: 1 };
  const boSum = new Array<number>(atoms.length).fill(0);
  for (const bd of bonds) {
    const bo = bd.order === 1 || bd.order === 2 || bd.order === 3 ? bd.order : 1;
    boSum[bd.b] += bo;
    boSum[bd.e] += bo;
  }
  for (let i = 0; i < atoms.length; i++) {
    const a = atoms[i];
    if (a.alias === null && a.sym in stdVal) {
      a.hCount = Math.max(0, stdVal[a.sym] + a.charge - boSum[i]);
    }
  }

  return { atoms, bonds, adj, bondOrderMap, aromaticEdges };
}

const svgCache = new Map<string, string | null>();

/**
 * Render a SMILES string (including MolSight/MolParser bracket abbreviations)
 * into a crisp monochrome ACS 1996 SVG string with all abbreviations kept contracted.
 */
export function renderSmilesToAcs1996Svg(
  rawSmiles: string,
  width = 156,
  height = 112,
): string | null {
  if (!rawSmiles || !rawSmiles.trim()) return null;
  const cacheKey = `${width}x${height}:${rawSmiles}`;
  const cached = svgCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const { smiles, aliasMap } = preprocessBracketAbbreviations(rawSmiles);
  let result: string | null = null;

  try {
    SmilesDrawer.parse(
      smiles,
      (tree: unknown) => {
        try {
          const sd = new SmilesDrawer.SvgDrawer({
            width,
            height,
            isomeric: true,
            compactDrawing: true,
            explicitHydrogens: false,
            overlapSensitivity: 0.42,
            bondLength: 28,
            padding: 8,
          });
          sd.preprocessor.initDraw(tree, 'light', true, []);
          sd.preprocessor.processGraph();
          const sdGraph = sd.preprocessor.graph as unknown as SDGraph;
          if (!sdGraph || !sdGraph.vertices || sdGraph.vertices.length === 0) return;
          const simple = smilesDrawerGraphToSimple(sdGraph, aliasMap);
          const contracted = contractAbbreviations(simple);
          result = renderGraphToAcs1996Svg(contracted, width, height);
        } catch {
          result = null;
        }
      },
      () => {
        result = null;
      },
    );
  } catch {
    result = null;
  }

  if (svgCache.size > 400) svgCache.clear();
  svgCache.set(cacheKey, result);
  return result;
}
