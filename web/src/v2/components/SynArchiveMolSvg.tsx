import React from 'react';

/**
 * Compact monochrome RDKit SVG geometry tuple emitted by `synarchive_depict.py`:
 *   [width, height, strokesPathD, solidsPathD, labels]
 * or with optional 6th element for bridged bond crossing white-gap halos:
 *   [width, height, strokesPathD, solidsPathD, labels, haloPathD]
 * where each label is [x, y, fontSize, glyphText].
 */
export type MolDrawingTuple =
  | [
      number,
      number,
      string,
      string,
      Array<[number, number, number, string]>,
    ]
  | [
      number,
      number,
      string,
      string,
      Array<[number, number, number, string]>,
      string,
    ];

interface SynArchiveMolSvgProps {
  drawing: MolDrawingTuple | undefined;
  /** Nominal pixel scale factor (1.0 = exact uniform ACS 1996 bond length ~18px). */
  scale?: number;
  /** Optional bounding cap — shrinks uniformly if exceeded, never stretches up. */
  maxWidth?: number;
  maxHeight?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Renders a precomputed ACS 1996 / SynArchive monochrome vector chemical structure.
 * Uses `currentColor` for crisp black-on-white paper or light-on-dark rendering,
 * plus two-layer label halos (100% compatible across all browsers and PDF engines)
 * and optional bridge crossing white-gap halos for polycycles like Morphine.
 */
export const SynArchiveMolSvg: React.FC<SynArchiveMolSvgProps> = ({
  drawing,
  scale = 1.0,
  maxWidth,
  maxHeight,
  className,
  ariaLabel,
}) => {
  if (!drawing) {
    return (
      <span className="sa-mol-missing" aria-label={ariaLabel ?? 'Structure unavailable'}>
        ?
      </span>
    );
  }

  const [w, h, strokes, solids, labels] = drawing;
  const haloPath = drawing.length >= 6 ? drawing[5] : '';
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);

  let s = scale;
  if (maxWidth && safeW * s > maxWidth) {
    s = maxWidth / safeW;
  }
  if (maxHeight && safeH * s > maxHeight) {
    s = Math.min(s, maxHeight / safeH);
  }

  const renderW = Math.round(safeW * s * 10) / 10;
  const renderH = Math.round(safeH * s * 10) / 10;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${safeW} ${safeH}`}
      width={renderW}
      height={renderH}
      className={className ? `sa-mol-svg ${className}` : 'sa-mol-svg'}
      role="img"
      aria-label={ariaLabel ?? 'Chemical structure'}
    >
      {strokes && (
        <path
          d={strokes}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.35}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {haloPath && (
        <path
          d={haloPath}
          fill="none"
          stroke="var(--sa-bg, #ffffff)"
          strokeWidth={5.5}
          strokeLinecap="round"
        />
      )}
      {solids && <path d={solids} fill="currentColor" stroke="none" />}
      {labels.length > 0 && (
        <>
          <g
            fill="none"
            stroke="var(--sa-bg, #ffffff)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight={400}
            aria-hidden="true"
          >
            {labels.map(([x, y, size, ch], i) => (
              <text key={`h-${i}`} x={x} y={y} fontSize={size}>
                {ch}
              </text>
            ))}
          </g>
          <g
            fill="currentColor"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight={400}
          >
            {labels.map(([x, y, size, ch], i) => (
              <text key={i} x={x} y={y} fontSize={size}>
                {ch}
              </text>
            ))}
          </g>
        </>
      )}
    </svg>
  );
};

// Matches element/group tokens immediately followed by a digit (stoichiometric subscript).
// Deliberately skips numbers followed by '%', 'h', 'min', 'd', 'equiv', 'mol', '°C', or '.'.
const SUBSCRIPT_RE =
  /([A-Za-z\)\]])(\d+)(?![A-Za-z0-9]*(?:\s*(?:°|%|h\b|hr\b|hrs\b|min\b|sec\b|d\b|days?\b|equiv\b|eq\b|mol\b|M\b|mM\b|atm\b|bar\b|psi\b|Å\b|nm\b|°C\b|°F\b)))/g;

// Chemical prefixes that legitimately carry stoichiometric subscripts
const CHEM_SUBSCRIPT_PREFIX_RE =
  /^(?:[A-Z][a-z]?\d|Me\d|Et\d|Pr\d|Bu\d|Ph\d|Bn\d|Bz\d|Ac\d|Tf\d|Ts\d|Ms\d|CF\d|CCl\d|CH\d|NH\d|OH\d|SH\d|PH\d|BH\d|SO\d|PO\d|NO\d|CO\d|BF\d|BCl\d|BBr\d|AlCl\d|TiCl\d|SnCl\d|FeCl\d|CuCl\d|CuBr\d|CuI\d|ZnCl\d|ZnBr\d|Pd\d|Rh\d|Ru\d|Os\d|Pt\d|Ag\d|MnO\d|SeO\d|SiO\d|Al\d|CrO\d|MgSO\d|Na\d|K\d|Li\d|Cs\d|Ca\d|Ba\d|Cu\d|Fe\d|Ni\d|Co\d|Zn\d|H\d|O\d|N\d|D\d|LiAlH\d|NaBH\d|LiBH\d|KBH\d|PPh\d|PCy\d|PBu\d|PMe\d|PEt\d|NEt\d|NMe\d|iPr\d|tBu\d|nBu\d|sBu\d|Boc\d|mCPBA)/;

// Non-chemical tokens / ligands / reagents with positional numbers that should NOT be subscripted
const SKIP_SUBSCRIPT_EXACT_RE =
  /^(?:4A|3A|5A|MS4A|MS3A|MS5A|18-c-6|18-crown-6|15-crown-5|12-crown-4|2-MeTHF|4-DMAP|p-TsOH|o-IBX|9-BBN|CDCl3|step\d+|part\d+|page\d+|vol\d+|fig\d+)$/i;

/**
 * Formats chemical reagent/condition strings with proper subscripts (CH2Cl2 -> CH₂Cl₂)
 * and typographic minus signs (-78 °C -> −78 °C) in authentic SynArchive style.
 */
export function formatChemText(raw: string): React.ReactNode {
  if (!raw) return raw;
  // Normalize minus sign before digits and standardize degree spacing
  const text = raw
    .replace(/(^|[\s(,;\[])-(?=\d)/g, '$1−')
    .replace(/(\d)\s*°\s*C\b/g, '$1 °C')
    .replace(/\bdeg\s*C\b/gi, '°C')
    .replace(/\bdeg\b/gi, '°');

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;

  // Tokenize by formula-like chunks containing digits next to letters/parens
  const tokenRe = /([A-Za-z\(\)\[\]]+\d+[A-Za-z0-9\(\)\[\]·•]*)/g;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(text)) !== null) {
    const start = m.index;
    const token = m[0];
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    const prevChar = start > 0 ? text[start - 1] : '';
    const isLikelyFormula =
      !SKIP_SUBSCRIPT_EXACT_RE.test(token) &&
      !/^[a-z]{3,}\d+$/i.test(token) &&
      prevChar !== '-' &&
      (CHEM_SUBSCRIPT_PREFIX_RE.test(token) ||
        /[A-Z][a-z]?\d/.test(token) ||
        /[\)\]]\d/.test(token));

    if (!isLikelyFormula) {
      parts.push(token);
    } else {
      const segs: React.ReactNode[] = [];
      let sLast = 0;
      SUBSCRIPT_RE.lastIndex = 0;
      let sm: RegExpExecArray | null;
      while ((sm = SUBSCRIPT_RE.exec(token)) !== null) {
        const prefix = sm[1];
        const digits = sm[2];
        const idx = sm.index;
        if (idx > sLast) {
          segs.push(token.slice(sLast, idx));
        }
        segs.push(prefix);
        segs.push(<sub key={`${start}-${idx}`}>{digits}</sub>);
        sLast = idx + prefix.length + digits.length;
      }
      if (sLast < token.length) {
        segs.push(token.slice(sLast));
      }
      parts.push(
        <React.Fragment key={start}>
          {segs.length > 0 ? segs : token}
        </React.Fragment>,
      );
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}
