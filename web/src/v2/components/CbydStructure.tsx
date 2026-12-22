import React from 'react';
import type { Drawing } from '../../data/cbydGhRepo';

interface Props {
  drawing?: Drawing;
  scale?: number;
  label: string;
}

export const CbydStructure = React.memo(({ drawing, scale = 1, label }: Props) => {
  if (!drawing) return <span className="syn-missing">Структура недоступна</span>;
  const [width, height, lines, wedges, glyphs] = drawing;
  return (
    <svg
      className="syn-structure"
      width={(width + 4) * scale}
      height={(height + 4) * scale}
      viewBox={`-2 -2 ${width + 4} ${height + 4}`}
      role="img"
      aria-label={label}
      fill="currentColor"
      fontFamily="Arial, Helvetica, sans-serif"
    >
      {lines && <path d={lines} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />}
      {wedges && <path d={wedges} stroke="currentColor" strokeWidth="0.35" />}
      {glyphs.map(([x, y, size, char], i) => (
        <text key={i} x={x} y={y - (size === 12 ? 1.5 : 2.5)} fontSize={size}>{char}</text>
      ))}
    </svg>
  );
});
