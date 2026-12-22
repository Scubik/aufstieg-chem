/**
 * Client-side protecting-group / substituent abbreviation engine for ACS 1996 rendering.
 *
 * Two stages:
 * 1. `preprocessBracketAbbreviations(smiles)`: converts non-standard bracket
 *    abbreviations emitted by MolSight / MolParser-V2 raw outputs (e.g. `[TBSO]`,
 *    `[OMe]`, `[NBoc]`, `[OPMB]`) into valid isotope-tagged dummy atoms (`[900*]`)
 *    so `smiles-drawer` parses them cleanly without syntax errors.
 * 2. `contractAbbreviations(graph)`: collapses expanded protecting-group /
 *    common substituent subtrees into single leaf atoms with `alias`, preserving
 *    the attachment atom coordinates and bond stereo (wedge/hash).
 */

export interface SimpleAtom {
  x: number;
  y: number;
  sym: string;
  alias: string | null;
  charge: number;
  hCount: number;
  aromatic?: boolean;
}

export interface SimpleBond {
  b: number;
  e: number;
  order: number;
  stereo: number; // 0 none, 1 up wedge, 6 down hash
  aromatic?: boolean;
}

export interface SimpleGraph {
  atoms: SimpleAtom[];
  bonds: SimpleBond[];
  adj: number[][];
  bondOrderMap: Map<string, number>;
  aromaticEdges?: Set<string>;
}

export function edgeKey(i: number, j: number): string {
  return i < j ? `${i}_${j}` : `${j}_${i}`;
}

/** Divalent bracket abbreviations (e.g. `[NBoc]` -> `N([9xx*])`). */
const DIVALENT_ABBR: Record<string, [string, string]> = {
  NBoc: ['N', 'Boc'],
  NTs: ['N', 'Ts'],
  NCbz: ['N', 'Cbz'],
  NFmoc: ['N', 'Fmoc'],
  NAc: ['N', 'Ac'],
  NBz: ['N', 'Bz'],
  NBn: ['N', 'Bn'],
  NPMB: ['N', 'PMB'],
  NMs: ['N', 'Ms'],
  NTf: ['N', 'Tf'],
  NMe: ['N', 'Me'],
  NEt: ['N', 'Et'],
  NPiv: ['N', 'Piv'],
  NTMS: ['N', 'TMS'],
  NTBS: ['N', 'TBS'],
  NBn2: ['N', 'Bn'],
};

/** Known monovalent bracket abbreviations preserved verbatim as aliases. */
const MONOVALENT_CLEAN: Record<string, string> = {
  TlPSO: 'TIPSO',
  OTlPS: 'OTIPS',
  TIPS0: 'TIPS',
  OTBDP: 'OTBDPS',
  TBSO: 'TBSO',
  OTBS: 'OTBS',
  TMSO: 'TMSO',
  OTMS: 'OTMS',
  TESO: 'TESO',
  OTES: 'OTES',
  TIPSO: 'TIPSO',
  OTIPS: 'OTIPS',
  TBDPSO: 'TBDPSO',
  OTBDPS: 'OTBDPS',
  PMBO: 'PMBO',
  OPMB: 'OPMB',
  BnO: 'BnO',
  OBn: 'OBn',
  BzO: 'BzO',
  OBz: 'OBz',
  AcO: 'AcO',
  OAc: 'OAc',
  PivO: 'PivO',
  OPiv: 'OPiv',
  MOMO: 'MOMO',
  OMOM: 'OMOM',
  SEMO: 'SEMO',
  OSEM: 'OSEM',
  THPO: 'THPO',
  OTHP: 'OTHP',
  MsO: 'MsO',
  OMs: 'OMs',
  TsO: 'TsO',
  OTs: 'OTs',
  TfO: 'TfO',
  OTf: 'OTf',
  MeO: 'MeO',
  OMe: 'OMe',
  EtO: 'EtO',
  OEt: 'OEt',
  iPrO: 'iPrO',
  OiPr: 'OiPr',
  tBuO: 'tBuO',
  OtBu: 'OtBu',
  CO2Me: 'CO2Me',
  MeO2C: 'MeO2C',
  CO2Et: 'CO2Et',
  EtO2C: 'EtO2C',
  CO2tBu: 'CO2tBu',
  tBuO2C: 'tBuO2C',
  CO2Bn: 'CO2Bn',
  BnO2C: 'BnO2C',
  CO2H: 'CO2H',
  HO2C: 'HO2C',
  CHO: 'CHO',
  OHC: 'OHC',
  NO2: 'NO2',
  O2N: 'O2N',
  CN: 'CN',
  CF3: 'CF3',
  SO2Ph: 'SO2Ph',
  PhO2S: 'PhO2S',
  SO2Me: 'SO2Me',
  MeO2S: 'MeO2S',
  Bu3Sn: 'Bu3Sn',
  SnBu3: 'SnBu3',
  Me3Sn: 'Me3Sn',
  SnMe3: 'SnMe3',
  SePh: 'SePh',
  PhSe: 'PhSe',
  TePh: 'TePh',
  PhTe: 'PhTe',
  Boc: 'Boc',
  Cbz: 'Cbz',
  Fmoc: 'Fmoc',
  Ac: 'Ac',
  Bz: 'Bz',
  Piv: 'Piv',
  Bn: 'Bn',
  PMB: 'PMB',
  Ts: 'Ts',
  Ms: 'Ms',
  Tf: 'Tf',
  TMS: 'TMS',
  TES: 'TES',
  TBS: 'TBS',
  TIPS: 'TIPS',
  TBDPS: 'TBDPS',
  MOM: 'MOM',
  SEM: 'SEM',
  THP: 'THP',
  Bpin: 'Bpin',
  N3: 'N3',
  NHBoc: 'NHBoc',
  BocHN: 'BocHN',
  NHAc: 'NHAc',
  AcHN: 'AcHN',
  NHCbz: 'NHCbz',
  CbzHN: 'CbzHN',
  NHBz: 'NHBz',
  BzHN: 'BzHN',
  NHTs: 'NHTs',
  TsHN: 'TsHN',
  NHMs: 'NHMs',
  MsHN: 'MsHN',
  NMe2: 'NMe2',
  NEt2: 'NEt2',
  Ph: 'Ph',
};

const VALID_ELEMENTS_RE =
  /^(?:[0-9]{1,3})?(?:H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Ga|Ge|As|Se|Br|Kr|Rb|Sr|Y|Zr|Nb|Mo|Tc|Ru|Rh|Pd|Ag|Cd|In|Sn|Sb|Te|I|Xe|Cs|Ba|La|Ce|Pr|Nd|Pm|Sm|Eu|Gd|Tb|Dy|Ho|Er|Tm|Yb|Lu|Hf|Ta|W|Re|Os|Ir|Pt|Au|Hg|Tl|Pb|Bi|Po|At|Rn|Fr|Ra|Ac|Th|Pa|U|b|c|n|o|s|p|\*)(?:@{1,2})?(?:H[0-9]?)?(?:[+-][0-9]?)?(?::[0-9]+)?$/;

export interface PreprocessedSmiles {
  smiles: string;
  aliasMap: Map<number, string>;
}

/**
 * Replace bracket abbreviations (e.g. `[TBSO]`, `[OPMB]`, `[NBoc]`) with
 * valid isotope-tagged dummy atoms (`[900*]`, `[901*]`, ...) before parsing.
 */
export function preprocessBracketAbbreviations(raw: string): PreprocessedSmiles {
  const aliasMap = new Map<number, string>();
  let nextId = 900;

  // Strip MolParser esmi trailing `<sep>...` if ever passed directly
  const cleaned = raw.split('<sep>')[0].trim();

  const replaced = cleaned.replace(/\[([^\]]+)\]/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed) return full;
    if (trimmed in DIVALENT_ABBR) {
      const [het, grp] = DIVALENT_ABBR[trimmed];
      const id = nextId++;
      aliasMap.set(id, grp);
      return `${het}([${id}*])`;
    }
    if (trimmed in MONOVALENT_CLEAN) {
      const id = nextId++;
      aliasMap.set(id, MONOVALENT_CLEAN[trimmed]);
      return `[${id}*]`;
    }
    if (VALID_ELEMENTS_RE.test(trimmed)) {
      return full;
    }
    // Any other uppercase/mixed non-element bracket label (e.g. [OAll], [R1], [Ar])
    if (/^[A-Za-z][A-Za-z0-9'()+-]*$/.test(trimmed)) {
      const id = nextId++;
      aliasMap.set(id, trimmed);
      return `[${id}*]`;
    }
    return full;
  });

  return { smiles: replaced, aliasMap };
}

/** Helpers for structural subgraph matching on a `SimpleGraph`. */
function isSym(g: SimpleGraph, i: number, sym: string): boolean {
  return g.atoms[i].alias === null && g.atoms[i].sym === sym;
}

function getOrder(g: SimpleGraph, i: number, j: number): number {
  return g.bondOrderMap.get(edgeKey(i, j)) ?? 0;
}

function nbrsExcept(g: SimpleGraph, i: number, exclude: Set<number> | number): number[] {
  if (typeof exclude === 'number') {
    return g.adj[i].filter((n) => n !== exclude);
  }
  return g.adj[i].filter((n) => !exclude.has(n));
}

function isMethyl(g: SimpleGraph, i: number, parent: number): boolean {
  return (
    isSym(g, i, 'C') &&
    g.adj[i].length === 1 &&
    g.adj[i][0] === parent &&
    getOrder(g, i, parent) === 1
  );
}

/** Match an ethyl subtree rooted at `c1` connected to `parent`. */
function matchEthyl(g: SimpleGraph, c1: number, parent: number): number[] | null {
  if (!isSym(g, c1, 'C') || g.adj[c1].length !== 2 || getOrder(g, c1, parent) !== 1) return null;
  const [c2] = nbrsExcept(g, c1, parent);
  if (c2 === undefined || !isMethyl(g, c2, c1)) return null;
  return [c1, c2];
}

/** Match an iPr subtree (`-CH(CH3)2`) rooted at `c` connected to `parent`. */
function matchIsopropyl(g: SimpleGraph, c: number, parent: number): number[] | null {
  if (!isSym(g, c, 'C') || g.adj[c].length !== 3 || getOrder(g, c, parent) !== 1) return null;
  const rest = nbrsExcept(g, c, parent);
  if (rest.length !== 2) return null;
  if (isMethyl(g, rest[0], c) && isMethyl(g, rest[1], c)) {
    return [c, rest[0], rest[1]];
  }
  return null;
}

/** Match a tBu subtree (`-C(CH3)3`) rooted at `c` connected to `parent`. */
function matchTertButyl(g: SimpleGraph, c: number, parent: number): number[] | null {
  if (!isSym(g, c, 'C') || g.adj[c].length !== 4 || getOrder(g, c, parent) !== 1) return null;
  const rest = nbrsExcept(g, c, parent);
  if (rest.length !== 3) return null;
  if (rest.every((n) => isMethyl(g, n, c))) {
    return [c, ...rest];
  }
  return null;
}

function isBenzene6Ring(g: SimpleGraph, order: number[]): boolean {
  let doubleCount = 0;
  let aromaticCount = 0;
  for (let k = 0; k < 6; k++) {
    const u = order[k];
    const v = order[(k + 1) % 6];
    const ek = edgeKey(u, v);
    const o = g.bondOrderMap.get(ek) ?? 0;
    if (o === 2) doubleCount++;
    if (o === 4 || g.aromaticEdges?.has(ek) || (g.atoms[u].aromatic && g.atoms[v].aromatic)) {
      aromaticCount++;
    }
  }
  return doubleCount === 3 || aromaticCount >= 5;
}

/** Match an unsubstituted 6-membered aromatic/alternating benzene ring attached at `c0` to `parent`. */
function matchPhenyl(g: SimpleGraph, c0: number, parent: number): number[] | null {
  if (!isSym(g, c0, 'C') || g.adj[c0].length !== 3 || getOrder(g, c0, parent) !== 1) return null;
  const ringStarts = nbrsExcept(g, c0, parent);
  if (ringStarts.length !== 2) return null;
  // BFS/walk 6-cycle where all 5 other carbons have degree 2
  const seen = new Set<number>([c0]);
  const order: number[] = [c0];
  let prev = c0;
  let cur = ringStarts[0];
  for (let step = 0; step < 5; step++) {
    if (!isSym(g, cur, 'C') || g.adj[cur].length !== 2) return null;
    if (seen.has(cur)) return null;
    seen.add(cur);
    order.push(cur);
    const nexts = nbrsExcept(g, cur, prev);
    if (nexts.length !== 1) return null;
    prev = cur;
    cur = nexts[0];
  }
  if (cur !== c0) return null;
  return isBenzene6Ring(g, order) ? order : null;
}

/** Match a 4-methoxy-phenyl ring (`-C6H4-p-OMe`) attached at `c0` to `parent`. */
function matchPMP(g: SimpleGraph, c0: number, parent: number): number[] | null {
  if (!isSym(g, c0, 'C') || g.adj[c0].length !== 3 || getOrder(g, c0, parent) !== 1) return null;
  const ringStarts = nbrsExcept(g, c0, parent);
  if (ringStarts.length !== 2) return null;
  const order: number[] = [c0];
  let prev = c0;
  let cur = ringStarts[0];
  let paraAtoms: number[] = [];
  for (let step = 0; step < 5; step++) {
    if (!isSym(g, cur, 'C')) return null;
    if (step === 2) {
      // para position: must be deg 3 with an -OMe substituent
      if (g.adj[cur].length !== 3) return null;
      const exts = g.adj[cur].filter((n) => n !== prev);
      let foundOMe: number[] | null = null;
      let nextRing = -1;
      for (const e of exts) {
        if (isSym(g, e, 'O') && g.adj[e].length === 2) {
          const [me] = nbrsExcept(g, e, cur);
          if (me !== undefined && isMethyl(g, me, e)) {
            foundOMe = [e, me];
          } else {
            return null;
          }
        } else {
          nextRing = e;
        }
      }
      if (!foundOMe || nextRing < 0) return null;
      paraAtoms = foundOMe;
      order.push(cur);
      prev = cur;
      cur = nextRing;
    } else {
      if (g.adj[cur].length !== 2) return null;
      order.push(cur);
      const nexts = nbrsExcept(g, cur, prev);
      if (nexts.length !== 1) return null;
      prev = cur;
      cur = nexts[0];
    }
  }
  if (cur !== c0 || new Set(order).size !== 6) return null;
  return isBenzene6Ring(g, order) ? [...order, ...paraAtoms] : null;
}

/** Match a 4-tolyl ring (`-C6H4-p-Me`) attached at `c0` to `parent`. */
function matchTolyl(g: SimpleGraph, c0: number, parent: number): number[] | null {
  if (!isSym(g, c0, 'C') || g.adj[c0].length !== 3 || getOrder(g, c0, parent) !== 1) return null;
  const ringStarts = nbrsExcept(g, c0, parent);
  if (ringStarts.length !== 2) return null;
  const order: number[] = [c0];
  let prev = c0;
  let cur = ringStarts[0];
  let paraMe = -1;
  for (let step = 0; step < 5; step++) {
    if (!isSym(g, cur, 'C')) return null;
    if (step === 2) {
      if (g.adj[cur].length !== 3) return null;
      const exts = g.adj[cur].filter((n) => n !== prev);
      let nextRing = -1;
      for (const e of exts) {
        if (isMethyl(g, e, cur)) {
          paraMe = e;
        } else {
          nextRing = e;
        }
      }
      if (paraMe < 0 || nextRing < 0) return null;
      order.push(cur);
      prev = cur;
      cur = nextRing;
    } else {
      if (g.adj[cur].length !== 2) return null;
      order.push(cur);
      const nexts = nbrsExcept(g, cur, prev);
      if (nexts.length !== 1) return null;
      prev = cur;
      cur = nexts[0];
    }
  }
  if (cur !== c0 || new Set(order).size !== 6) return null;
  return isBenzene6Ring(g, order) ? [...order, paraMe] : null;
}

/** Match a `-CX3` group (X = F, Cl, Br) attached to `parent`. */
function matchHalomethyl(g: SimpleGraph, c: number, parent: number, hal: string): number[] | null {
  if (!isSym(g, c, 'C') || g.adj[c].length !== 4 || getOrder(g, c, parent) !== 1) return null;
  const rest = nbrsExcept(g, c, parent);
  if (rest.length === 3 && rest.every((n) => isSym(g, n, hal) && g.adj[n].length === 1)) {
    return [c, ...rest];
  }
  return null;
}

/** Match a silyl group rooted at `si` connected to `parent`: returns [alias, allAtoms]. */
function matchSilyl(g: SimpleGraph, si: number, parent: number): [string, number[]] | null {
  if (!isSym(g, si, 'Si') || g.adj[si].length !== 4 || getOrder(g, si, parent) !== 1) return null;
  const rest = nbrsExcept(g, si, parent);
  if (rest.length !== 3) return null;

  const me: number[] = [];
  const et: number[][] = [];
  const ipr: number[][] = [];
  const tbu: number[][] = [];
  const ph: number[][] = [];

  for (const r of rest) {
    if (isMethyl(g, r, si)) {
      me.push(r);
      continue;
    }
    const e = matchEthyl(g, r, si);
    if (e) {
      et.push(e);
      continue;
    }
    const i = matchIsopropyl(g, r, si);
    if (i) {
      ipr.push(i);
      continue;
    }
    const t = matchTertButyl(g, r, si);
    if (t) {
      tbu.push(t);
      continue;
    }
    const p = matchPhenyl(g, r, si);
    if (p) {
      ph.push(p);
      continue;
    }
    return null;
  }

  const all = [si, ...me, ...et.flat(), ...ipr.flat(), ...tbu.flat(), ...ph.flat()];
  if (me.length === 3) return ['TMS', all];
  if (et.length === 3) return ['TES', all];
  if (ipr.length === 3) return ['TIPS', all];
  if (me.length === 2 && tbu.length === 1) return ['TBS', all];
  if (ph.length === 2 && tbu.length === 1) return ['TBDPS', all];
  return null;
}

/** Match a sulfonyl group `-S(=O)2-R` rooted at `s` connected to `parent`. */
function matchSulfonyl(g: SimpleGraph, s: number, parent: number): [string, number[]] | null {
  if (!isSym(g, s, 'S') || g.adj[s].length !== 4 || getOrder(g, s, parent) !== 1) return null;
  const rest = nbrsExcept(g, s, parent);
  const oxys: number[] = [];
  const others: number[] = [];
  for (const r of rest) {
    if (isSym(g, r, 'O') && g.adj[r].length === 1 && getOrder(g, s, r) === 2) {
      oxys.push(r);
    } else {
      others.push(r);
    }
  }
  if (oxys.length !== 2 || others.length !== 1) return null;
  const r = others[0];
  if (isMethyl(g, r, s)) return ['Ms', [s, ...oxys, r]];
  const cf3 = matchHalomethyl(g, r, s, 'F');
  if (cf3) return ['Tf', [s, ...oxys, ...cf3]];
  const tol = matchTolyl(g, r, s);
  if (tol) return ['Ts', [s, ...oxys, ...tol]];
  const ph = matchPhenyl(g, r, s);
  if (ph) return ['SO2Ph', [s, ...oxys, ...ph]];
  return null;
}

/** Match an acyl / ester-like carbonyl `-C(=O)-R` rooted at `c` connected to `parent`. */
function matchCarbonylGroup(g: SimpleGraph, c: number, parent: number): [string, number[]] | null {
  if (!isSym(g, c, 'C') || g.adj[c].length !== 3 || getOrder(g, c, parent) !== 1) return null;
  const rest = nbrsExcept(g, c, parent);
  const oxys: number[] = [];
  const others: number[] = [];
  for (const r of rest) {
    if (isSym(g, r, 'O') && g.adj[r].length === 1 && getOrder(g, c, r) === 2) {
      oxys.push(r);
    } else {
      others.push(r);
    }
  }
  if (oxys.length !== 1 || others.length !== 1) return null;
  const o2 = oxys[0];
  const r = others[0];

  if (isMethyl(g, r, c)) return ['Ac', [c, o2, r]];
  const tbu = matchTertButyl(g, r, c);
  if (tbu) return ['Piv', [c, o2, ...tbu]];
  const ph = matchPhenyl(g, r, c);
  if (ph) return ['Bz', [c, o2, ...ph]];

  // Alkoxycarbonyl: -C(=O)-O-R'
  if (isSym(g, r, 'O') && getOrder(g, c, r) === 1) {
    if (g.adj[r].length === 1) {
      return ['CO2H', [c, o2, r]];
    }
    if (g.adj[r].length === 2) {
      const [r2] = nbrsExcept(g, r, c);
      if (isMethyl(g, r2, r)) return ['CO2Me', [c, o2, r, r2]];
      const et = matchEthyl(g, r2, r);
      if (et) return ['CO2Et', [c, o2, r, ...et]];
      const ipr = matchIsopropyl(g, r2, r);
      if (ipr) return ['CO2iPr', [c, o2, r, ...ipr]];
      const tbu2 = matchTertButyl(g, r2, r);
      if (tbu2) return ['CO2tBu', [c, o2, r, ...tbu2]];
      // -C(=O)-O-CH2-Ph -> Cbz
      if (isSym(g, r2, 'C') && g.adj[r2].length === 2 && getOrder(g, r, r2) === 1) {
        const [r3] = nbrsExcept(g, r2, r);
        const ph2 = r3 !== undefined ? matchPhenyl(g, r3, r2) : null;
        if (ph2) return ['Cbz', [c, o2, r, r2, ...ph2]];
      }
    }
  }
  return null;
}

/** Match a `-CH2-Ar` protecting group (Bn, PMB) rooted at `ch2` connected to `parent`. */
function matchBenzylLike(g: SimpleGraph, ch2: number, parent: number): [string, number[]] | null {
  if (!isSym(g, ch2, 'C') || g.adj[ch2].length !== 2 || getOrder(g, ch2, parent) !== 1) return null;
  const [ar] = nbrsExcept(g, ch2, parent);
  if (ar === undefined) return null;
  const pmp = matchPMP(g, ar, ch2);
  if (pmp) return ['PMB', [ch2, ...pmp]];
  const ph = matchPhenyl(g, ar, ch2);
  if (ph) return ['Bn', [ch2, ...ph]];
  return null;
}

/** Match a leaf subtree rooted at `root` attached to `parent` by a single bond. */
function matchSubtree(g: SimpleGraph, root: number, parent: number): [string, number[]] | null {
  if (getOrder(g, root, parent) !== 1) return null;
  const a = g.atoms[root];
  if (a.alias !== null) return null;

  // --- Oxygen-attached protecting groups & ethers/esters ---
  if (a.sym === 'O' && g.adj[root].length === 2) {
    const [child] = nbrsExcept(g, root, parent);
    if (child === undefined) return null;

    // OMe / OEt / OiPr / OtBu
    if (isMethyl(g, child, root)) return ['OMe', [root, child]];
    const et = matchEthyl(g, child, root);
    if (et) return ['OEt', [root, ...et]];
    const ipr = matchIsopropyl(g, child, root);
    if (ipr) return ['OiPr', [root, ...ipr]];
    const tbu = matchTertButyl(g, child, root);
    if (tbu) return ['OtBu', [root, ...tbu]];

    // Silyl ethers: OTMS, OTES, OTIPS, OTBS, OTBDPS
    const sil = matchSilyl(g, child, root);
    if (sil) return [`O${sil[0]}`, [root, ...sil[1]]];

    // Sulfonates: OMs, OTs, OTf
    const sul = matchSulfonyl(g, child, root);
    if (sul && (sul[0] === 'Ms' || sul[0] === 'Ts' || sul[0] === 'Tf')) {
      return [`O${sul[0]}`, [root, ...sul[1]]];
    }

    // Esters: OAc, OPiv, OBz
    const ac = matchCarbonylGroup(g, child, root);
    if (ac && (ac[0] === 'Ac' || ac[0] === 'Piv' || ac[0] === 'Bz')) {
      return [`O${ac[0]}`, [root, ...ac[1]]];
    }

    // Benzyl-like ethers: OBn, OPMB
    const bn = matchBenzylLike(g, child, root);
    if (bn) return [`O${bn[0]}`, [root, ...bn[1]]];

    // MOM / SEM ethers: -O-CH2-O-Me / -O-CH2-O-CH2-CH2-TMS
    if (isSym(g, child, 'C') && g.adj[child].length === 2 && getOrder(g, root, child) === 1) {
      const [o2] = nbrsExcept(g, child, root);
      if (o2 !== undefined && isSym(g, o2, 'O') && g.adj[o2].length === 2 && getOrder(g, child, o2) === 1) {
        const [r] = nbrsExcept(g, o2, child);
        if (r !== undefined && isMethyl(g, r, o2)) {
          return ['OMOM', [root, child, o2, r]];
        }
        // SEM: -CH2-CH2-SiMe3
        if (r !== undefined && isSym(g, r, 'C') && g.adj[r].length === 2 && getOrder(g, o2, r) === 1) {
          const [r2] = nbrsExcept(g, r, o2);
          if (r2 !== undefined && isSym(g, r2, 'C') && g.adj[r2].length === 2 && getOrder(g, r, r2) === 1) {
            const [si] = nbrsExcept(g, r2, r);
            if (si !== undefined) {
              const sil2 = matchSilyl(g, si, r2);
              if (sil2 && sil2[0] === 'TMS') {
                return ['OSEM', [root, child, o2, r, r2, ...sil2[1]]];
              }
            }
          }
        }
      }
    }
    return null;
  }

  // --- Nitrogen-attached groups: NO2, NHBoc, NHAc, NHCbz, NHBz, NHTs, NHMs, NMe2, NEt2 ---
  if (a.sym === 'N') {
    if (g.adj[root].length === 3) {
      const rest = nbrsExcept(g, root, parent);
      const o2 = rest.filter((n) => isSym(g, n, 'O') && g.adj[n].length === 1 && getOrder(g, root, n) === 2);
      const o1 = rest.filter((n) => isSym(g, n, 'O') && g.adj[n].length === 1 && getOrder(g, root, n) === 1);
      if (o2.length === 2 || (o2.length === 1 && o1.length === 1)) {
        return ['NO2', [root, ...rest]];
      }
      if (rest.every((n) => isMethyl(g, n, root))) {
        return ['NMe2', [root, ...rest]];
      }
      const et0 = matchEthyl(g, rest[0], root);
      const et1 = matchEthyl(g, rest[1], root);
      if (et0 && et1) {
        return ['NEt2', [root, ...et0, ...et1]];
      }
    }
    if (g.adj[root].length === 2) {
      const [child] = nbrsExcept(g, root, parent);
      if (child !== undefined) {
        const ac = matchCarbonylGroup(g, child, root);
        if (ac) {
          if (ac[0] === 'CO2tBu') return ['NHBoc', [root, ...ac[1]]];
          if (ac[0] === 'Cbz') return ['NHCbz', [root, ...ac[1]]];
          if (ac[0] === 'Ac') return ['NHAc', [root, ...ac[1]]];
          if (ac[0] === 'Bz') return ['NHBz', [root, ...ac[1]]];
          if (ac[0] === 'Piv') return ['NHPiv', [root, ...ac[1]]];
        }
        const sul = matchSulfonyl(g, child, root);
        if (sul && (sul[0] === 'Ts' || sul[0] === 'Ms' || sul[0] === 'Tf')) {
          return [`NH${sul[0]}`, [root, ...sul[1]]];
        }
      }
    }
    return null;
  }

  // --- Carbonyl groups attached to C or N: CO2Me, CO2Et, CO2tBu, CO2iPr, CO2H, Boc, Cbz, Ac, Bz, Piv ---
  if (a.sym === 'C') {
    // Aldehyde -CHO (only if attached to a ring or degree >= 2 atom, not standalone)
    if (g.adj[root].length === 2) {
      const [other] = nbrsExcept(g, root, parent);
      if (other !== undefined && isSym(g, other, 'O') && g.adj[other].length === 1 && getOrder(g, root, other) === 2) {
        return ['CHO', [root, other]];
      }
      if (other !== undefined && isSym(g, other, 'N') && g.adj[other].length === 1 && getOrder(g, root, other) === 3) {
        return ['CN', [root, other]];
      }
    }

    const ac = matchCarbonylGroup(g, root, parent);
    if (ac) {
      // On nitrogen, CO2tBu is standardly labeled Boc!
      if (ac[0] === 'CO2tBu' && g.atoms[parent].sym === 'N') {
        return ['Boc', ac[1]];
      }
      return ac;
    }

    const cf3 = matchHalomethyl(g, root, parent, 'F');
    if (cf3) return ['CF3', cf3];

    // Bn / PMB attached to N or S (already handled O above)
    if (g.atoms[parent].sym === 'N' || g.atoms[parent].sym === 'S') {
      const bn = matchBenzylLike(g, root, parent);
      if (bn) return bn;
    }
    return null;
  }

  // --- Silyl groups attached to C or N ---
  if (a.sym === 'Si') {
    return matchSilyl(g, root, parent);
  }

  // --- Sulfonyl groups attached to C or N ---
  if (a.sym === 'S') {
    const sul = matchSulfonyl(g, root, parent);
    if (sul) return sul;
    if (g.adj[root].length === 2) {
      const [r] = nbrsExcept(g, root, parent);
      if (r !== undefined && isMethyl(g, r, root)) return ['SMe', [root, r]];
      const et = r !== undefined ? matchEthyl(g, r, root) : null;
      if (et) return ['SEt', [root, ...et]];
      const ph = r !== undefined ? matchPhenyl(g, r, root) : null;
      if (ph) return ['SPh', [root, ...ph]];
    }
    return null;
  }

  // --- SnBu3 / SnMe3 ---
  if (a.sym === 'Sn' && g.adj[root].length === 4) {
    const rest = nbrsExcept(g, root, parent);
    if (rest.every((n) => isMethyl(g, n, root))) {
      return ['SnMe3', [root, ...rest]];
    }
    const buAtoms: number[] = [];
    let okBu = true;
    for (const c1 of rest) {
      if (!isSym(g, c1, 'C') || g.adj[c1].length !== 2) { okBu = false; break; }
      const [c2] = nbrsExcept(g, c1, root);
      if (c2 === undefined || !isSym(g, c2, 'C') || g.adj[c2].length !== 2) { okBu = false; break; }
      const [c3] = nbrsExcept(g, c2, c1);
      if (c3 === undefined || !isSym(g, c3, 'C') || g.adj[c3].length !== 2) { okBu = false; break; }
      const [c4] = nbrsExcept(g, c3, c2);
      if (c4 === undefined || !isMethyl(g, c4, c3)) { okBu = false; break; }
      buAtoms.push(c1, c2, c3, c4);
    }
    if (okBu && buAtoms.length === 12) {
      return ['SnBu3', [root, ...buAtoms]];
    }
  }

  // --- SePh / TePh ---
  if ((a.sym === 'Se' || a.sym === 'Te') && g.adj[root].length === 2) {
    const [r] = nbrsExcept(g, root, parent);
    const ph = r !== undefined ? matchPhenyl(g, r, root) : null;
    if (ph) return [`${a.sym}Ph`, [root, ...ph]];
  }

  return null;
}

/**
 * Contract protecting groups and common substituents into single aliased leaf atoms,
 * preserving the attachment vector coordinates and bond stereo.
 * Returns a new compacted `SimpleGraph`.
 */
export function contractAbbreviations(g: SimpleGraph): SimpleGraph {
  const n = g.atoms.length;
  if (n <= 2) return g;

  const removed = new Set<number>();
  const aliases = new Map<number, string>();

  // Collect candidate contractions greedily, preferring larger subtrees
  // (e.g. contract -OTBS before trying to contract -TBS, contract -NHBoc before -Boc).
  // Never remove ALL atoms of the molecule.
  const candidates: Array<{ parent: number; root: number; alias: string; atoms: number[] }> = [];

  for (const bond of g.bonds) {
    if (bond.order !== 1) continue;
    for (const [parent, root] of [
      [bond.b, bond.e],
      [bond.e, bond.b],
    ]) {
      const m = matchSubtree(g, root, parent);
      if (m) {
        candidates.push({ parent, root, alias: m[0], atoms: m[1] });
      }
    }
  }

  // Sort largest subtree first so OTBS beats TBS, NHBoc beats Boc, OPMB beats OMe, etc.
  candidates.sort((a, b) => b.atoms.length - a.atoms.length);

  for (const cand of candidates) {
    if (removed.has(cand.parent) || removed.has(cand.root)) continue;
    if (cand.atoms.some((idx) => removed.has(idx))) continue;
    // Keep at least 1 atom outside the contracted subtree
    const remaining = n - removed.size - (cand.atoms.length - 1);
    if (remaining < 2) continue;

    // Ensure no external edges leak out of cand.atoms except the single bond (cand.parent <-> cand.root)
    const set = new Set(cand.atoms);
    let leaks = false;
    for (const idx of cand.atoms) {
      for (const nb of g.adj[idx]) {
        if (!set.has(nb) && !(idx === cand.root && nb === cand.parent)) {
          leaks = true;
          break;
        }
      }
      if (leaks) break;
    }
    if (leaks) continue;

    // Collapse subtree into `cand.root` with `alias = cand.alias`
    aliases.set(cand.root, cand.alias);
    for (const idx of cand.atoms) {
      if (idx !== cand.root) {
        removed.add(idx);
      }
    }
  }

  if (removed.size === 0 && aliases.size === 0) {
    return g;
  }

  const oldToNew = new Map<number, number>();
  const newAtoms: SimpleAtom[] = [];
  for (let i = 0; i < n; i++) {
    if (removed.has(i)) continue;
    oldToNew.set(i, newAtoms.length);
    const a = g.atoms[i];
    const alias = aliases.get(i) ?? a.alias;
    newAtoms.push({
      x: a.x,
      y: a.y,
      sym: a.sym,
      alias,
      charge: alias ? 0 : a.charge,
      hCount: alias ? 0 : a.hCount,
      aromatic: a.aromatic,
    });
  }

  const newBonds: SimpleBond[] = [];
  const newAdj: number[][] = Array.from({ length: newAtoms.length }, () => []);
  const newMap = new Map<string, number>();

  for (const bd of g.bonds) {
    const nb = oldToNew.get(bd.b);
    const ne = oldToNew.get(bd.e);
    if (nb === undefined || ne === undefined || nb === ne) continue;
    newBonds.push({ b: nb, e: ne, order: bd.order, stereo: bd.stereo });
    newAdj[nb].push(ne);
    newAdj[ne].push(nb);
    newMap.set(edgeKey(nb, ne), bd.order);
  }

  // Recompute implicit H counts on unaliased heteroatoms
  const stdVal: Record<string, number> = { N: 3, O: 2, S: 2, P: 3, F: 1, Cl: 1, Br: 1, I: 1 };
  const boSum = new Array<number>(newAtoms.length).fill(0);
  for (const bd of newBonds) {
    const bo = bd.order === 1 || bd.order === 2 || bd.order === 3 ? bd.order : 1;
    boSum[bd.b] += bo;
    boSum[bd.e] += bo;
  }
  for (let i = 0; i < newAtoms.length; i++) {
    const a = newAtoms[i];
    if (a.alias === null && a.sym in stdVal) {
      a.hCount = Math.max(0, stdVal[a.sym] + a.charge - boSum[i]);
    }
  }

  return { atoms: newAtoms, bonds: newBonds, adj: newAdj, bondOrderMap: newMap };
}
