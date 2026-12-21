import { StatusBadge } from '../../Membership';
import { elementLabels, familyKey } from './periodicArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  ArrowRight,
  CheckCircle2,
  Circle,
  Dices,
  Grid3X3,
  Heart,
  LayoutGrid,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { GalaxyId, InorganicChainMeta } from '../../types/models';
import {
  ELEMENT_GALAXIES,
  getGalaxyById,
  type GalaxyElementStar,
} from '../../data/galaxies';
import { ElementPixelIcon } from '../components/ElementPixelIcon';
import { hapticLight } from '../../utils/telegram';

interface InorganicCatalogScreenV2Props {
  items: InorganicChainMeta[];
  query: string;
  activeGalaxy: GalaxyId | 'all';
  favorites: Set<string>;
  completed: Set<string>;
  isDark: boolean;
  selectedRandomId: string | null;
  randomScrollRequest: number;
  onQueryChange: (q: string) => void;
  onGalaxyChange: (g: GalaxyId | 'all') => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompleted: (id: string) => void;
  onOpenChain: (id: string) => void;
  onSelectRandom: () => void;
}

interface PeriodicCellDef {
  z: number | string;
  sym: string;
  nameRu: string;
  row: number; // 1..7 main table, 8 lanthanides, 9 actinides
  col: number; // 1..18
  galaxyId: GalaxyId;
  chainId?: string;
}

const MAIN_PERIODIC_CELLS: PeriodicCellDef[] = [
  // Period 1
  { z: 1, sym: 'H', nameRu: 'Водород', row: 1, col: 1, galaxyId: 's' },
  { z: 2, sym: 'He', nameRu: 'Гелий', row: 1, col: 18, galaxyId: 'noble-gases' },
  // Period 2
  { z: 3, sym: 'Li', nameRu: 'Литий', row: 2, col: 1, galaxyId: 's', chainId: 'li' },
  { z: 4, sym: 'Be', nameRu: 'Бериллий', row: 2, col: 2, galaxyId: 's', chainId: 'be' },
  { z: 5, sym: 'B', nameRu: 'Бор', row: 2, col: 13, galaxyId: 'p', chainId: 'b' },
  { z: 6, sym: 'C', nameRu: 'Углерод', row: 2, col: 14, galaxyId: 'p', chainId: 'c' },
  { z: 7, sym: 'N', nameRu: 'Азот', row: 2, col: 15, galaxyId: 'p', chainId: 'n' },
  { z: 8, sym: 'O', nameRu: 'Кислород', row: 2, col: 16, galaxyId: 'p', chainId: 'o' },
  { z: 9, sym: 'F', nameRu: 'Фтор', row: 2, col: 17, galaxyId: 'p', chainId: 'f' },
  { z: 10, sym: 'Ne', nameRu: 'Неон', row: 2, col: 18, galaxyId: 'noble-gases' },
  // Period 3
  { z: 11, sym: 'Na', nameRu: 'Натрий', row: 3, col: 1, galaxyId: 's', chainId: 'na' },
  { z: 12, sym: 'Mg', nameRu: 'Магний', row: 3, col: 2, galaxyId: 's', chainId: 'mg' },
  { z: 13, sym: 'Al', nameRu: 'Алюминий', row: 3, col: 13, galaxyId: 'p', chainId: 'al' },
  { z: 14, sym: 'Si', nameRu: 'Кремний', row: 3, col: 14, galaxyId: 'p', chainId: 'si' },
  { z: 15, sym: 'P', nameRu: 'Фосфор', row: 3, col: 15, galaxyId: 'p', chainId: 'p' },
  { z: 16, sym: 'S', nameRu: 'Сера', row: 3, col: 16, galaxyId: 'p', chainId: 's' },
  { z: 17, sym: 'Cl', nameRu: 'Хлор', row: 3, col: 17, galaxyId: 'p', chainId: 'cl' },
  { z: 18, sym: 'Ar', nameRu: 'Аргон', row: 3, col: 18, galaxyId: 'noble-gases' },
  // Period 4
  { z: 19, sym: 'K', nameRu: 'Калий', row: 4, col: 1, galaxyId: 's', chainId: 'k' },
  { z: 20, sym: 'Ca', nameRu: 'Кальций', row: 4, col: 2, galaxyId: 's', chainId: 'ca' },
  { z: 21, sym: 'Sc', nameRu: 'Скандий', row: 4, col: 3, galaxyId: 'd', chainId: 'sc' },
  { z: 22, sym: 'Ti', nameRu: 'Титан', row: 4, col: 4, galaxyId: 'd', chainId: 'ti' },
  { z: 23, sym: 'V', nameRu: 'Ванадий', row: 4, col: 5, galaxyId: 'd', chainId: 'v' },
  { z: 24, sym: 'Cr', nameRu: 'Хром', row: 4, col: 6, galaxyId: 'd', chainId: 'cr' },
  { z: 25, sym: 'Mn', nameRu: 'Марганец', row: 4, col: 7, galaxyId: 'd', chainId: 'mn' },
  { z: 26, sym: 'Fe', nameRu: 'Железо', row: 4, col: 8, galaxyId: 'd', chainId: 'fe' },
  { z: 27, sym: 'Co', nameRu: 'Кобальт', row: 4, col: 9, galaxyId: 'd', chainId: 'co' },
  { z: 28, sym: 'Ni', nameRu: 'Никель', row: 4, col: 10, galaxyId: 'd', chainId: 'ni' },
  { z: 29, sym: 'Cu', nameRu: 'Медь', row: 4, col: 11, galaxyId: 'd', chainId: 'cu' },
  { z: 30, sym: 'Zn', nameRu: 'Цинк', row: 4, col: 12, galaxyId: 'd', chainId: 'zn' },
  { z: 31, sym: 'Ga', nameRu: 'Галлий', row: 4, col: 13, galaxyId: 'p', chainId: 'ga' },
  { z: 32, sym: 'Ge', nameRu: 'Германий', row: 4, col: 14, galaxyId: 'p', chainId: 'ge' },
  { z: 33, sym: 'As', nameRu: 'Мышьяк', row: 4, col: 15, galaxyId: 'p', chainId: 'as' },
  { z: 34, sym: 'Se', nameRu: 'Селен', row: 4, col: 16, galaxyId: 'p', chainId: 'se' },
  { z: 35, sym: 'Br', nameRu: 'Бром', row: 4, col: 17, galaxyId: 'p', chainId: 'br' },
  { z: 36, sym: 'Kr', nameRu: 'Криптон', row: 4, col: 18, galaxyId: 'noble-gases', chainId: 'kr' },
  // Period 5
  { z: 37, sym: 'Rb', nameRu: 'Рубидий', row: 5, col: 1, galaxyId: 's', chainId: 'rb' },
  { z: 38, sym: 'Sr', nameRu: 'Стронций', row: 5, col: 2, galaxyId: 's', chainId: 'sr' },
  { z: 39, sym: 'Y', nameRu: 'Иттрий', row: 5, col: 3, galaxyId: 'd', chainId: 'y' },
  { z: 40, sym: 'Zr', nameRu: 'Цирконий', row: 5, col: 4, galaxyId: 'd', chainId: 'zr' },
  { z: 41, sym: 'Nb', nameRu: 'Ниобий', row: 5, col: 5, galaxyId: 'd', chainId: 'nb' },
  { z: 42, sym: 'Mo', nameRu: 'Молибден', row: 5, col: 6, galaxyId: 'd', chainId: 'mo' },
  { z: 43, sym: 'Tc', nameRu: 'Технеций', row: 5, col: 7, galaxyId: 'd', chainId: 'tc' },
  { z: 44, sym: 'Ru', nameRu: 'Рутений', row: 5, col: 8, galaxyId: 'platinum-noble', chainId: 'ru' },
  { z: 45, sym: 'Rh', nameRu: 'Родий', row: 5, col: 9, galaxyId: 'platinum-noble', chainId: 'rh' },
  { z: 46, sym: 'Pd', nameRu: 'Палладий', row: 5, col: 10, galaxyId: 'platinum-noble', chainId: 'pd' },
  { z: 47, sym: 'Ag', nameRu: 'Серебро', row: 5, col: 11, galaxyId: 'platinum-noble', chainId: 'ag' },
  { z: 48, sym: 'Cd', nameRu: 'Кадмий', row: 5, col: 12, galaxyId: 'd', chainId: 'cd' },
  { z: 49, sym: 'In', nameRu: 'Индий', row: 5, col: 13, galaxyId: 'p', chainId: 'in' },
  { z: 50, sym: 'Sn', nameRu: 'Олово', row: 5, col: 14, galaxyId: 'p', chainId: 'sn' },
  { z: 51, sym: 'Sb', nameRu: 'Сурьма', row: 5, col: 15, galaxyId: 'p', chainId: 'sb' },
  { z: 52, sym: 'Te', nameRu: 'Теллур', row: 5, col: 16, galaxyId: 'p', chainId: 'te' },
  { z: 53, sym: 'I', nameRu: 'Иод', row: 5, col: 17, galaxyId: 'p', chainId: 'i' },
  { z: 54, sym: 'Xe', nameRu: 'Ксенон', row: 5, col: 18, galaxyId: 'noble-gases', chainId: 'xe' },
  // Period 6
  { z: 55, sym: 'Cs', nameRu: 'Цезий', row: 6, col: 1, galaxyId: 's', chainId: 'cs' },
  { z: 56, sym: 'Ba', nameRu: 'Барий', row: 6, col: 2, galaxyId: 's', chainId: 'ba' },
  { z: '57–71', sym: 'Ln', nameRu: 'Лантаноиды', row: 6, col: 3, galaxyId: 'f', chainId: 'ln' },
  { z: 72, sym: 'Hf', nameRu: 'Гафний', row: 6, col: 4, galaxyId: 'd', chainId: 'hf' },
  { z: 73, sym: 'Ta', nameRu: 'Тантал', row: 6, col: 5, galaxyId: 'd', chainId: 'ta' },
  { z: 74, sym: 'W', nameRu: 'Вольфрам', row: 6, col: 6, galaxyId: 'd', chainId: 'w' },
  { z: 75, sym: 'Re', nameRu: 'Рений', row: 6, col: 7, galaxyId: 'd', chainId: 're' },
  { z: 76, sym: 'Os', nameRu: 'Осмий', row: 6, col: 8, galaxyId: 'platinum-noble', chainId: 'os' },
  { z: 77, sym: 'Ir', nameRu: 'Иридий', row: 6, col: 9, galaxyId: 'platinum-noble', chainId: 'ir' },
  { z: 78, sym: 'Pt', nameRu: 'Платина', row: 6, col: 10, galaxyId: 'platinum-noble', chainId: 'pt' },
  { z: 79, sym: 'Au', nameRu: 'Золото', row: 6, col: 11, galaxyId: 'platinum-noble', chainId: 'au' },
  { z: 80, sym: 'Hg', nameRu: 'Ртуть', row: 6, col: 12, galaxyId: 'd', chainId: 'hg' },
  { z: 81, sym: 'Tl', nameRu: 'Таллий', row: 6, col: 13, galaxyId: 'p', chainId: 'tl' },
  { z: 82, sym: 'Pb', nameRu: 'Свинец', row: 6, col: 14, galaxyId: 'p', chainId: 'pb' },
  { z: 83, sym: 'Bi', nameRu: 'Висмут', row: 6, col: 15, galaxyId: 'p', chainId: 'bi' },
  { z: 84, sym: 'Po', nameRu: 'Полоний', row: 6, col: 16, galaxyId: 'p' },
  { z: 85, sym: 'At', nameRu: 'Астат', row: 6, col: 17, galaxyId: 'p' },
  { z: 86, sym: 'Rn', nameRu: 'Радон', row: 6, col: 18, galaxyId: 'noble-gases' },
  // Period 7
  { z: 87, sym: 'Fr', nameRu: 'Франций', row: 7, col: 1, galaxyId: 's' },
  { z: 88, sym: 'Ra', nameRu: 'Радий', row: 7, col: 2, galaxyId: 's' },
  { z: '89*', sym: 'Ac*', nameRu: 'Актиноиды', row: 7, col: 3, galaxyId: 'f', chainId: 'ac' },
  { z: 104, sym: 'Rf', nameRu: 'Резерфордий', row: 7, col: 4, galaxyId: 'd' },
  { z: 105, sym: 'Db', nameRu: 'Дубний', row: 7, col: 5, galaxyId: 'd' },
  { z: 106, sym: 'Sg', nameRu: 'Сиборгий', row: 7, col: 6, galaxyId: 'd' },
  { z: 107, sym: 'Bh', nameRu: 'Борий', row: 7, col: 7, galaxyId: 'd' },
  { z: 108, sym: 'Hs', nameRu: 'Хассий', row: 7, col: 8, galaxyId: 'd' },
  { z: 109, sym: 'Mt', nameRu: 'Мейтнерий', row: 7, col: 9, galaxyId: 'd' },
  { z: 110, sym: 'Ds', nameRu: 'Дармштадтий', row: 7, col: 10, galaxyId: 'd' },
  { z: 111, sym: 'Rg', nameRu: 'Рентгений', row: 7, col: 11, galaxyId: 'd' },
  { z: 112, sym: 'Cn', nameRu: 'Коперниций', row: 7, col: 12, galaxyId: 'd' },
  { z: 113, sym: 'Nh', nameRu: 'Нихоний', row: 7, col: 13, galaxyId: 'p' },
  { z: 114, sym: 'Fl', nameRu: 'Флеровий', row: 7, col: 14, galaxyId: 'p' },
  { z: 115, sym: 'Mc', nameRu: 'Московий', row: 7, col: 15, galaxyId: 'p' },
  { z: 116, sym: 'Lv', nameRu: 'Ливерморий', row: 7, col: 16, galaxyId: 'p' },
  { z: 117, sym: 'Ts', nameRu: 'Теннессин', row: 7, col: 17, galaxyId: 'p' },
  { z: 118, sym: 'Og', nameRu: 'Оганесон', row: 7, col: 18, galaxyId: 'noble-gases' },
];

const F_BLOCK_CELLS: PeriodicCellDef[] = [
  // Row 8: Lanthanides (all link conveniently to 'ln' aggregate chain!)
  { z: 57, sym: 'La', nameRu: 'Лантан (цепочка Ln)', row: 8, col: 4, galaxyId: 'f', chainId: 'ln' },
  { z: 58, sym: 'Ce', nameRu: 'Церий (цепочка Ln)', row: 8, col: 5, galaxyId: 'f', chainId: 'ln' },
  { z: 59, sym: 'Pr', nameRu: 'Празеодим (цепочка Ln)', row: 8, col: 6, galaxyId: 'f', chainId: 'ln' },
  { z: 60, sym: 'Nd', nameRu: 'Неодим (цепочка Ln)', row: 8, col: 7, galaxyId: 'f', chainId: 'ln' },
  { z: 61, sym: 'Pm', nameRu: 'Прометий (цепочка Ln)', row: 8, col: 8, galaxyId: 'f', chainId: 'ln' },
  { z: 62, sym: 'Sm', nameRu: 'Самарий (цепочка Ln)', row: 8, col: 9, galaxyId: 'f', chainId: 'ln' },
  { z: 63, sym: 'Eu', nameRu: 'Европий (цепочка Ln)', row: 8, col: 10, galaxyId: 'f', chainId: 'ln' },
  { z: 64, sym: 'Gd', nameRu: 'Гадолиний (цепочка Ln)', row: 8, col: 11, galaxyId: 'f', chainId: 'ln' },
  { z: 65, sym: 'Tb', nameRu: 'Тербий (цепочка Ln)', row: 8, col: 12, galaxyId: 'f', chainId: 'ln' },
  { z: 66, sym: 'Dy', nameRu: 'Диспрозий (цепочка Ln)', row: 8, col: 13, galaxyId: 'f', chainId: 'ln' },
  { z: 67, sym: 'Ho', nameRu: 'Гольмий (цепочка Ln)', row: 8, col: 14, galaxyId: 'f', chainId: 'ln' },
  { z: 68, sym: 'Er', nameRu: 'Эрбий (цепочка Ln)', row: 8, col: 15, galaxyId: 'f', chainId: 'ln' },
  { z: 69, sym: 'Tm', nameRu: 'Тулий (цепочка Ln)', row: 8, col: 16, galaxyId: 'f', chainId: 'ln' },
  { z: 70, sym: 'Yb', nameRu: 'Иттербий (цепочка Ln)', row: 8, col: 17, galaxyId: 'f', chainId: 'ln' },
  { z: 71, sym: 'Lu', nameRu: 'Лютеций (цепочка Ln)', row: 8, col: 18, galaxyId: 'f', chainId: 'ln' },
  // Row 9: Actinides
  { z: 89, sym: 'Ac', nameRu: 'Актиний', row: 9, col: 4, galaxyId: 'f', chainId: 'ac' },
  { z: 90, sym: 'Th', nameRu: 'Торий', row: 9, col: 5, galaxyId: 'f', chainId: 'th' },
  { z: 91, sym: 'Pa', nameRu: 'Протактиний', row: 9, col: 6, galaxyId: 'f', chainId: 'pa' },
  { z: 92, sym: 'U', nameRu: 'Уран', row: 9, col: 7, galaxyId: 'f', chainId: 'u' },
  { z: 93, sym: 'Np', nameRu: 'Нептуний', row: 9, col: 8, galaxyId: 'f', chainId: 'np' },
  { z: 94, sym: 'Pu', nameRu: 'Плутоний', row: 9, col: 9, galaxyId: 'f', chainId: 'pu' },
  { z: 95, sym: 'Am', nameRu: 'Америций', row: 9, col: 10, galaxyId: 'f', chainId: 'am' },
  { z: 96, sym: 'Cm', nameRu: 'Кюрий', row: 9, col: 11, galaxyId: 'f' },
  { z: 97, sym: 'Bk', nameRu: 'Берклий', row: 9, col: 12, galaxyId: 'f' },
  { z: 98, sym: 'Cf', nameRu: 'Калифорний', row: 9, col: 13, galaxyId: 'f' },
  { z: 99, sym: 'Es', nameRu: 'Эйнштейний', row: 9, col: 14, galaxyId: 'f' },
  { z: 100, sym: 'Fm', nameRu: 'Фермий', row: 9, col: 15, galaxyId: 'f' },
  { z: 101, sym: 'Md', nameRu: 'Менделевий', row: 9, col: 16, galaxyId: 'f' },
  { z: 102, sym: 'No', nameRu: 'Нобелий', row: 9, col: 17, galaxyId: 'f' },
  { z: 103, sym: 'Lr', nameRu: 'Лоуренсий', row: 9, col: 18, galaxyId: 'f' },
];

const GALAXY_CSS_VAR: Record<GalaxyId, string> = {
  s: 'var(--gal-s)',
  p: 'var(--gal-p)',
  'noble-gases': 'var(--gal-noble)',
  d: 'var(--gal-d)',
  'platinum-noble': 'var(--gal-pt)',
  f: 'var(--gal-f)',
};

const STAR_BY_CHAIN_ID = new Map<string, GalaxyElementStar>();
for (const g of ELEMENT_GALAXIES) {
  for (const s of g.stars) {
    if (s.chainId) STAR_BY_CHAIN_ID.set(s.chainId, s);
  }
}

function ElementArtwork({ cell, count }: { cell: PeriodicCellDef; count?: number }) {
  const [, mass, oxidation, ru, en, radioactive] = elementLabels[cell.sym];
  return (
    <svg viewBox="0 0 74 78" className="v2-pcell-art" aria-label={cell.sym + " · " + ru}>
      <text x="4" y="20" fontSize="18" fontWeight="700">{cell.sym}</text>
      <text x="70" y="13" textAnchor="end" fontSize="11">{cell.z}</text>
      {count !== undefined && (
        <g>
          <rect x="35" y="17" width="27" height="11" rx="3" fill="#fff" fillOpacity=".52" />
          <text x="48.5" y="25.5" textAnchor="middle" fontSize="9" fontWeight="700">
            {cell.row === 8 ? 'Ln' : count + 'X'}
          </text>
        </g>
      )}
      <text x="4" y="40" fontSize="10">{mass}</text>
      <text x="70" y="40" textAnchor="end" fontSize="9">{oxidation}</text>
      <text x="4" y="53" fontSize={ru.length > 10 ? 8 : 9.5}>{ru}</text>
      <text x="4" y="68" fontSize={en.length > 10 ? 7.6 : 8.5} fontWeight="400">{en}</text>
      {mass && <circle cx="65" cy="65" r="4.5" fill="#fff" stroke="#6b6b6b" strokeWidth=".6" />}
      {radioactive && <circle cx="65" cy="65" r="2" fill="#d32f2f" />}
    </svg>
  );
}

function TableLegend() {
  return (
    <div className="v2-ptable-key">
      <div className="v2-ptable-guide">
        <b>Символ</b>
        <span>Атомная масса</span>
        <span>Название</span>
      </div>
      <div className="v2-ptable-example" style={{ backgroundColor: familyKey.transition.color }}>
        <ElementArtwork cell={MAIN_PERIODIC_CELLS.find(cell => cell.sym === 'Au')!} />
      </div>
      <div className="v2-ptable-guide">
        <b>Номер</b>
        <span>Степень окисления</span>
        <span><i className="v2-radioactive-mark" /> Радиоактивность</span>
      </div>
      <div className="v2-ptable-swatches">
        {Object.values(familyKey).map(({ label, color }) => (
          <span key={label}><i style={{ backgroundColor: color }} />{label}</span>
        ))}
      </div>
    </div>
  );
}

const chainByZ = new Map<number, string>();
for (const cell of [...MAIN_PERIODIC_CELLS, ...F_BLOCK_CELLS]) {
  if (typeof cell.z === 'number' && cell.chainId) chainByZ.set(cell.z, cell.chainId);
}

function InteractiveTable({ items, query, activeGalaxy, favorites, completed, isDark,
  selectedRandomId, randomScrollRequest, onOpenChain, matches, expanded, setExpanded }: Pick<InorganicCatalogScreenV2Props,
    'items' | 'query' | 'activeGalaxy' | 'favorites' | 'completed' | 'isDark' |
    'selectedRandomId' | 'randomScrollRequest' | 'onOpenChain'> & { matches: Set<string>; expanded: boolean; setExpanded: (value: boolean) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const settings = useMemo(() => ({
    type: 'aufstieg:catalog',
    dark: isDark,
    query: query.trim(),
    grouped: activeGalaxy !== 'all',
    chains: items.map(item => ({
      id: item.id, count: item.xCount, favorite: favorites.has(item.id),
      done: completed.has(item.id), matches: matches.has(item.id),
    })),
    elements: Object.fromEntries(chainByZ),
    random: selectedRandomId,
    request: randomScrollRequest,
  }), [items, isDark, query, activeGalaxy, favorites, completed, matches, selectedRandomId, randomScrollRequest]);

  const sync = React.useCallback(() => {
    frame.current?.contentWindow?.postMessage(settings, location.origin);
  }, [settings]);
  useEffect(sync, [sync]);
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'aufstieg:chain') {
        const id = chainByZ.get(event.data.z);
        if (id && items.some(item => item.id === id)) {
          hapticLight();
          onOpenChain(id);
        }
      }
      if (event.data?.type === 'aufstieg:collapse') setExpanded(false);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [items, onOpenChain, setExpanded]);

  return (
    <div className={'interactive-table' + (expanded ? ' expanded' : '')}>
      {expanded && (
        <div className="interactive-toolbar">
          <button type="button" className="v2-pill-btn" onClick={() => setExpanded(false)}>
            <Minimize2 size={15} /> Вернуться в каталог
          </button>
          <StatusBadge />
        </div>
      )}
      <iframe ref={frame} title="Интерактивная таблица Менделеева"
        src="./mendeleev/index.html" onLoad={sync} />
    </div>
  );
}

export const InorganicCatalogScreenV2: React.FC<InorganicCatalogScreenV2Props> = ({
  items,
  query,
  activeGalaxy,
  favorites,
  completed,
  isDark,
  selectedRandomId,
  randomScrollRequest,
  onQueryChange,
  onGalaxyChange,
  onToggleFavorite,
  onToggleCompleted,
  onOpenChain,
  onSelectRandom,
}) => {
  const [viewMode, setViewMode] = useState<'cards' | 'ptable' | 'interactive'>(() => {
    const saved = localStorage.getItem('aufstieg_v2_inorg_view');
    return saved === 'cards' ? 'cards' : saved === 'chains' ? 'ptable' : 'interactive';
  });
  const [expanded, setExpanded] = useState(false);
  const [hoveredChainId, setHoveredChainId] = useState<string | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastHandledReq = useRef(0);

  const itemsById = useMemo(() => {
    const m = new Map<string, InorganicChainMeta>();
    for (const it of items) m.set(it.id, it);
    return m;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeGalaxy !== 'all' && item.galaxyId !== activeGalaxy) return false;
      if (!q) return true;
      const star = STAR_BY_CHAIN_ID.get(item.id);
      return (
        item.element.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.groupTitle.toLowerCase().includes(q) ||
        (star?.visualLabel.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, query, activeGalaxy]);

  const filteredIdSet = useMemo(() => new Set(filtered.map((i) => i.id)), [filtered]);

  useEffect(() => {
    if (randomScrollRequest > lastHandledReq.current && selectedRandomId) {
      lastHandledReq.current = randomScrollRequest;
      setHoveredChainId(selectedRandomId);
      requestAnimationFrame(() => {
        const targetEl = cardRefs.current.get(selectedRandomId);
        targetEl?.scrollIntoView({ behavior: 'auto', block: 'center' });
      });
    }
  }, [randomScrollRequest, selectedRandomId]);

  const inspectedMeta =
    itemsById.get(hoveredChainId || selectedRandomId || '') ??
    filtered[0] ??
    items[0] ??
    null;
  const inspectedStar = inspectedMeta ? STAR_BY_CHAIN_ID.get(inspectedMeta.id) : undefined;

  return (
    <div className="v2-catalog-shell">
      <div className="v2-catalog-header">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">Неорганическая химия</h1>
            <div className="v2-page-subtitle">
              {filtered.length} из {items.length} элементов · изучено {completed.size} · схемы Н.&nbsp;В.&nbsp;Мещерякова
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {(query.trim().length > 0 || activeGalaxy !== 'all') && (
              <button
                type="button"
                className="v2-pill-btn"
                onClick={() => {
                  onQueryChange('');
                  onGalaxyChange('all');
                }}
              >
                Сбросить фильтры
              </button>
            )}

            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => {
                hapticLight();
                onSelectRandom();
              }}
            >
              <Dices size={15} />
              <span>{viewMode === 'interactive' ? 'Случайная цепочка' : 'Случайный элемент'}</span>
            </button>

            {viewMode === 'interactive' && (
              <button type="button" className="v2-pill-btn" onClick={() => setExpanded(true)}>
                <Maximize2 size={15} /> На весь экран
              </button>
            )}
            <div className="v2-segmented inorganic-views" aria-label="Вид неорганики">
              <button
                type="button"
                className={`v2-seg-item ${viewMode === 'interactive' ? 'active' : ''}`}
                onClick={() => {
                  setViewMode('interactive');
                  localStorage.setItem('aufstieg_v2_inorg_view', 'interactive');
                }}
              >
                <Atom size={14} />
                <span>Таблица Менделеева</span>
              </button>
              <button
                type="button"
                className={`v2-seg-item ${viewMode === 'ptable' ? 'active' : ''}`}
                onClick={() => {
                  setViewMode('ptable');
                  localStorage.setItem('aufstieg_v2_inorg_view', 'chains');
                }}
              >
                <Grid3X3 size={14} />
                <span>Цепочки</span>
              </button>
              <button
                type="button"
                className={`v2-seg-item ${viewMode === 'cards' ? 'active' : ''}`}
                onClick={() => {
                  setViewMode('cards');
                  localStorage.setItem('aufstieg_v2_inorg_view', 'cards');
                }}
              >
                <LayoutGrid size={14} />
                <span>Карточки ({filtered.length})</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewMode === 'interactive' && (
        <InteractiveTable
          items={items} query={query} activeGalaxy={activeGalaxy} matches={filteredIdSet}
          expanded={expanded} setExpanded={setExpanded}
          favorites={favorites} completed={completed} isDark={isDark}
          selectedRandomId={selectedRandomId} randomScrollRequest={randomScrollRequest}
          onOpenChain={onOpenChain}
        />
      )}
      <div className="v2-scroll" hidden={viewMode === 'interactive'}>
        {viewMode === 'interactive' ? null : viewMode === 'ptable' ? (
          <div className="v2-ptable-section">
            {/* Live Element Preview Banner */}
            {inspectedMeta && (
              <div className="v2-ptable-inspector">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  <div
                    className="v2-el-tile"
                    style={
                      {
                        '--el-accent': GALAXY_CSS_VAR[inspectedMeta.galaxyId],
                        width: 58,
                        height: 58,
                      } as React.CSSProperties
                    }
                  >
                    {inspectedStar && (
                      <span className="v2-el-z">{inspectedStar.atomicNumber}</span>
                    )}
                    <span className="v2-el-sym">{inspectedMeta.element}</span>
                  </div>

                  {inspectedStar && (
                    <ElementPixelIcon
                      visualKind={inspectedStar.visualKind}
                      shape={inspectedStar.shape}
                      colors={inspectedStar.colors}
                      isDark={isDark}
                      size={36}
                    />
                  )}

                  <div style={{ minWidth: 0 }}>
                    <div className="v2-el-name">{inspectedMeta.title}</div>
                    <div className="v2-el-mineral">
                      {getGalaxyById(inspectedMeta.galaxyId).label} · {inspectedMeta.groupTitle}
                      {inspectedStar?.visualLabel ? ` · ${inspectedStar.visualLabel}` : ''}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="v2-x-pill">{inspectedMeta.xCount} веществ X</span>
                  {inspectedMeta.bookPage && (
                    <span style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>
                      стр. {inspectedMeta.bookPage}
                    </span>
                  )}
                  <button
                    type="button"
                    className="v2-pill-btn primary"
                    onClick={() => onOpenChain(inspectedMeta.id)}
                  >
                    <span>Открыть схему</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            <div className="v2-ptable-scroll">
              <div className="v2-ptable-card">
                <div className="v2-ptable-title">Периодическая система химических элементов Д. И. Менделеева</div>
                <div className="v2-ptable-groups" aria-hidden="true">
                  {Array.from({ length: 18 }, (_, i) => <span key={i}>{i + 1}</span>)}
                </div>
                <div className="v2-ptable-grid">
                  <TableLegend />
                  {MAIN_PERIODIC_CELLS.map((cell) => {
                    const meta = cell.chainId ? itemsById.get(cell.chainId) : undefined;
                    const hasChain = Boolean(meta);
                    const matchesFilter = meta ? filteredIdSet.has(meta.id) : false;
                    const isDimmed =
                      (activeGalaxy !== 'all' || query.trim().length > 0) &&
                      (!hasChain || !matchesFilter);
                    const isDone = meta ? completed.has(meta.id) : false;
                    const isFav = meta ? favorites.has(meta.id) : false;
                    const isFocused =
                      meta && (meta.id === hoveredChainId || meta.id === selectedRandomId);

                    return (
                      <div
                        key={`${cell.row}-${cell.col}-${cell.sym}`}
                        role={hasChain ? 'button' : undefined}
                        tabIndex={hasChain ? 0 : -1}
                        className={`v2-pcell ${hasChain ? 'has-chain' : 'inert'} ${isDimmed ? 'dimmed' : ''} ${isFocused ? 'focused' : ''}`}
                        style={
                          {
                            gridRow: cell.row,
                            gridColumn: cell.col,
                            backgroundColor: familyKey[elementLabels[cell.sym][0]].color,
                          } as React.CSSProperties
                        }
                        onMouseEnter={() => {
                          if (meta) setHoveredChainId(meta.id);
                        }}
                        onFocus={() => {
                          if (meta) setHoveredChainId(meta.id);
                        }}
                        onClick={() => {
                          if (meta) {
                            hapticLight();
                            onOpenChain(meta.id);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (meta && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            onOpenChain(meta.id);
                          }
                        }}
                        title={
                          meta
                            ? `${meta.title} — ${meta.xCount} превращений X`
                            : `${cell.nameRu} (${cell.sym}) — нет отдельной цепочки`
                        }
                      >
                        {cell.col === 1 && <span aria-hidden="true" className="v2-period">{cell.row}</span>}
                        <ElementArtwork cell={cell} count={meta?.xCount} />
                        {isDone ? (
                          <span className="v2-pcell-dot done" />
                        ) : isFav ? (
                          <span className="v2-pcell-dot fav" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="v2-ptable-fblock-sep" />

                <div className="v2-ptable-grid">
                  <div
                    style={{
                      gridRow: 1,
                      gridColumn: '1 / span 3',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      paddingRight: 8,
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: 'var(--v2-ink-muted)',
                    }}
                  >
                    Лантаноиды (Ln)
                  </div>
                  <div
                    style={{
                      gridRow: 2,
                      gridColumn: '1 / span 3',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      paddingRight: 8,
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: 'var(--v2-ink-muted)',
                    }}
                  >
                    Актиноиды (An)
                  </div>

                  {F_BLOCK_CELLS.map((cell) => {
                    const meta = cell.chainId ? itemsById.get(cell.chainId) : undefined;
                    const hasChain = Boolean(meta);
                    const matchesFilter = meta ? filteredIdSet.has(meta.id) : false;
                    const isDimmed =
                      (activeGalaxy !== 'all' || query.trim().length > 0) &&
                      (!hasChain || !matchesFilter);
                    const isDone = meta ? completed.has(meta.id) : false;
                    const isFav = meta ? favorites.has(meta.id) : false;

                    return (
                      <div
                        key={`f-${cell.row}-${cell.col}-${cell.sym}`}
                        role={hasChain ? 'button' : undefined}
                        tabIndex={hasChain ? 0 : -1}
                        className={`v2-pcell ${hasChain ? 'has-chain' : 'inert'} ${isDimmed ? 'dimmed' : ''}`}
                        style={
                          {
                            gridRow: cell.row - 7,
                            gridColumn: cell.col,
                            backgroundColor: familyKey[elementLabels[cell.sym][0]].color,
                          } as React.CSSProperties
                        }
                        onMouseEnter={() => {
                          if (meta) setHoveredChainId(meta.id);
                        }}
                        onClick={() => {
                          if (meta) {
                            hapticLight();
                            onOpenChain(meta.id);
                          }
                        }}
                        title={
                          meta
                            ? `${cell.nameRu} → открыть схему (${meta.xCount} X)`
                            : `${cell.nameRu} (${cell.sym})`
                        }
                      >
                        <ElementArtwork cell={cell} count={meta?.xCount} />
                        {isDone ? (
                          <span className="v2-pcell-dot done" />
                        ) : isFav ? (
                          <span className="v2-pcell-dot fav" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="center-screen">
            <div style={{ fontSize: 17, fontWeight: 700 }}>Элементы не найдены</div>
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => {
                onQueryChange('');
                onGalaxyChange('all');
              }}
            >
              Сбросить фильтры
            </button>
          </div>
        ) : (
          <div className="v2-el-grid">
            {filtered.map((item) => {
              const gal = getGalaxyById(item.galaxyId);
              const star = STAR_BY_CHAIN_ID.get(item.id);
              const isFav = favorites.has(item.id);
              const isDone = completed.has(item.id);
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    if (el) cardRefs.current.set(item.id, el);
                    else cardRefs.current.delete(item.id);
                  }}
                  role="button"
                  tabIndex={0}
                  style={{ '--el-accent': GALAXY_CSS_VAR[item.galaxyId] } as React.CSSProperties}
                  className={`v2-el-card ${item.id === selectedRandomId ? 'highlighted' : ''}`}
                  onClick={() => {
                    hapticLight();
                    onOpenChain(item.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenChain(item.id);
                    }
                  }}
                >
                  <div className="v2-el-top">
                    <div className="v2-el-badge-group">
                      <div className="v2-el-tile">
                        {star && <span className="v2-el-z">{star.atomicNumber}</span>}
                        <span className="v2-el-sym">{item.element}</span>
                      </div>
                      {star && (
                        <ElementPixelIcon
                          visualKind={star.visualKind}
                          shape={star.shape}
                          colors={star.colors}
                          isDark={isDark}
                          size={32}
                        />
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="v2-mini-action"
                        aria-label="В избранное"
                        onClick={(e) => {
                          e.stopPropagation();
                          hapticLight();
                          onToggleFavorite(item.id);
                        }}
                      >
                        <Heart
                          size={15}
                          color={isFav ? 'var(--v2-rose)' : 'currentColor'}
                          fill={isFav ? 'var(--v2-rose)' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        className="v2-mini-action"
                        aria-label="Отметить изученным"
                        onClick={(e) => {
                          e.stopPropagation();
                          hapticLight();
                          onToggleCompleted(item.id);
                        }}
                      >
                        {isDone ? (
                          <CheckCircle2 size={15} color="var(--v2-success)" />
                        ) : (
                          <Circle size={15} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="v2-el-name">{item.title}</div>
                    <div className="v2-el-mineral">
                      {star?.visualLabel || `${gal.label} · ${item.groupTitle}`}
                    </div>
                  </div>

                  <div className="v2-el-foot">
                    <span className="v2-x-pill">{item.xCount} веществ X</span>
                    <span>{item.bookPage ? `стр. ${item.bookPage}` : gal.shortLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
