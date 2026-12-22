/**
 * Static loader & chemical-text formatter for the open-access
 * chemistry-by-design/cbyd dataset (CC-BY-4.0, arXiv:2611.24996).
 *
 * Served from /data/cbyd_gh/index.json + 32 lazy shards (/data/cbyd_gh/shards/00..31.json).
 */

export interface CbydGhIndexItem {
  id: string;
  n: string;
  a: string;
  y: number | null;
  d: string;
  m: string;
  c: string;
  doi: string;
  s: number;
  /** Target and matched steps use one-based positions in the source route. */
  target: number;
  rx: Record<string, number[]>;
  t: string;
  sh: number;
}

export interface CbydGhIndex {
  source: string;
  license: string;
  citation: string;
  shards: number;
  count: number;
  steps: number;
  items: CbydGhIndexItem[];
}

/** [displayName] or [displayName, smiles] */
export type ConditionPair = [string] | [string, string];

export interface CbydGhStep {
  k: string;
  smiles: string;
  r: string[];
  p: string;
  desc?: string;
  explicit?: string[];
  reviewed?: Record<string, string>;
  reag?: ConditionPair[];
  cat?: ConditionPair[];
  lig?: ConditionPair[];
  solv?: ConditionPair[];
  mod?: string[];
  temp?: string[];
  yld?: string[];
}

export interface CbydGhRoute {
  bg: {
    n: string;
    a: string;
    y: number | null;
    d: string;
    m: string;
    c: string;
    doi: string;
  };
  steps: CbydGhStep[];
}

export type Drawing = [
  width: number, height: number, strokes: string, solids: string,
  labels: [x: number, y: number, size: number, glyph: string][],
];
export type DrawingMap = Record<string, Drawing>;

const drawingCache = new Map<string, Promise<DrawingMap>>();
const fileName = (n: number) => String(n).padStart(2, '0');

export function loadDrawings(group: 'targets' | 'conditions' | number): Promise<DrawingMap> {
  const key = typeof group === 'number' ? fileName(group) : group;
  const cached = drawingCache.get(key);
  if (cached) return cached;
  const pending = fetch(`./data/cbyd_gh/drawings/${key}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<DrawingMap>;
    })
    .catch(() => {
      drawingCache.delete(key);
      return {};
    });
  // Keep the gallery and popover data, plus a few recently opened route sets.
  if (drawingCache.size >= 6) {
    const oldest = [...drawingCache.keys()].find((k) => /^\d+$/.test(k));
    if (oldest) drawingCache.delete(oldest);
  }
  drawingCache.set(key, pending);
  return pending;
}

type ShardMap = Record<string, CbydGhRoute>;

let indexPromise: Promise<CbydGhIndex | null> | null = null;
const shardCache = new Map<number, Promise<ShardMap>>();

export function loadCbydGhIndex(): Promise<CbydGhIndex | null> {
  if (!indexPromise) {
    indexPromise = fetch('./data/cbyd_gh/index.json?v=2')
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return indexPromise;
}

export function loadCbydGhRoute(item: Pick<CbydGhIndexItem, 'id' | 'sh'>): Promise<CbydGhRoute | null> {
  let prom = shardCache.get(item.sh);
  if (!prom) {
    const file = `./data/cbyd_gh/shards/${fileName(item.sh)}.json?v=2`;
    prom = fetch(file)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
    shardCache.set(item.sh, prom);
  }
  return prom.then((map) => map[item.id] ?? null);
}

const SUB_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function toSub(digits: string): string {
  let out = '';
  for (let i = 0; i < digits.length; i++) out += SUB_MAP[digits[i]] ?? digits[i];
  return out;
}

/**
 * Formats chemical condition tokens like "CH2Cl2", "Cs2CO3", "(EtO)2P(O)CH2SeMe",
 * "5A MS", "Pd(PPh3)4" with clean Unicode subscripts so arrow labels read like
 * a real SynArchive / ChemDraw scheme.
 */
export function formatChemToken(raw: string): string {
  if (!raw) return '';
  let s = raw.trim();
  // Normalize Angstrom molecular sieves
  s = s.replace(/\b([345])\s*A\s*MS\b/g, '$1 Å MS');
  // Normalize degrees C
  s = s.replace(/(-?\d+(?:\.\d+)?)\s*oC\b/g, '$1 °C');
  // Skip subscripting pure numbers/percentages/ranges/locants like "2,6-lutidine", "25 mol%", "18-crown-6"
  if (/^\d/.test(s) && /[\s,%-]/.test(s) && !/^[0-9]+,[0-9]+-[A-Za-z0-9()]*[A-Z]/.test(s)) {
    return s;
  }
  // Subscript digits immediately following an element/letter/closing paren/bracket
  // unless it looks like a hyphenated locant or crown ether (e.g. "-6", "C-1")
  s = s.replace(/([A-Za-z\)\]])(\d{1,2})(?![0-9]*(?:%|\s*mol\b|\s*eq\b|\s*h\b|\s*min\b|\s*°|°C|C\b))/g, (m, p1: string, d: string, offset: number, full: string) => {
    // Do not subscript digits inside words like "DBU", "THF", "step2", "Pd2(dba)3" is fine!
    // Avoid subscripting locants after hyphens like "Bu-2" or "crown-6"
    const prev = offset > 0 ? full[offset - 1] : '';
    if (prev === '-' && !/[A-Z]/.test(p1)) return m;
    // Avoid "C1", "N2" if followed by letter? In CH2Cl2, "H2" is followed by "C" -> MUST subscript.
    // Avoid "18-crown-6", "PEG-400", "TMS-1" -> handled by prev or length<=2
    if (/^[a-z]{3,}$/.test(full.slice(Math.max(0, offset - 3), offset + 1))) return m;
    return p1 + toSub(d);
  });
  return s;
}

export function formatTemp(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/^-?\d+(\.\d+)?(\s*(to|[-–])\s*-?\d+(\.\d+)?)?$/.test(s)) {
    return `${s} °C`;
  }
  if (/^rt$/i.test(s) || /^r\.t\.$/i.test(s)) return 'RT';
  return s.replace(/\s*oC\b/g, ' °C');
}

export function formatYield(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/%/.test(s) || /^quant/i.test(s)) return s;
  if (/^\d+(\.\d+)?$/.test(s)) return `${s}%`;
  return s;
}

/** Group the structured reagents and conditions around the arrow. */
export function buildStepGroups(step: CbydGhStep): {
  above: Array<{ label: string; smiles?: string; kind: 'reag' | 'cat' | 'lig' }>;
  below: Array<{ label: string; smiles?: string; kind: 'solv' | 'mod' | 'temp' }>;
  duration: string;
  yieldText: string;
} {
  const above: Array<{ label: string; smiles?: string; kind: 'reag' | 'cat' | 'lig' }> = [];
  const below: Array<{ label: string; smiles?: string; kind: 'solv' | 'mod' | 'temp' }> = [];

  for (const pair of step.cat ?? []) {
    above.push({ label: formatChemToken(pair[0]), smiles: pair[1], kind: 'cat' });
  }
  for (const pair of step.lig ?? []) {
    above.push({ label: formatChemToken(pair[0]), smiles: pair[1], kind: 'lig' });
  }
  for (const pair of step.reag ?? []) {
    above.push({ label: formatChemToken(pair[0]), smiles: pair[1], kind: 'reag' });
  }

  for (const pair of step.solv ?? []) {
    below.push({ label: formatChemToken(pair[0]), smiles: pair[1], kind: 'solv' });
  }
  for (const m of step.mod ?? []) {
    below.push({ label: formatChemToken(m), kind: 'mod' });
  }
  for (const t of step.temp ?? []) {
    below.push({ label: formatTemp(t), kind: 'temp' });
  }

  // Match the source order, including multi-part reagent sequences.
  const text = step.desc?.toLowerCase() ?? '';
  const position = (tok: { label: string }) => {
    const raw = tok.label.toLowerCase().replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080));
    const i = text.indexOf(raw);
    return i < 0 ? text.length : i;
  };
  above.sort((a, b) => position(a) - position(b));
  if (text.includes('reflux') && !below.some((t) => t.label.toLowerCase() === 'reflux')) {
    below.push({ label: 'Reflux', kind: 'temp' });
  }

  // Fallback if structured fields are empty but raw_description exists
  if (above.length === 0 && below.length === 0 && step.desc) {
    const parts = step.desc.split(';').map((x) => x.trim()).filter(Boolean);
    for (const part of parts) {
      if (/%/.test(part)) continue;
      above.push({ label: formatChemToken(part), kind: 'reag' });
    }
  }

  const yieldText = (step.yld ?? []).map(formatYield).filter(Boolean).join(', ');
  const times = text.match(/(?:^|[\s;,])\d+(?:\.\d+)?\s*(?:h|min|hr|hrs|hours?|days?|d)\b/g) ?? [];
  const duration = step.cat || step.lig || step.reag || step.solv || step.temp ? times.map((value) => value.replace(/^[\s;,]+/, '').replace(/(\d)([a-z])/, '$1 $2')).join(', ') : '';
  return { above, below, duration, yieldText };
}
