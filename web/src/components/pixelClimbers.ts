// Hand-crafted mini pixel-art mountaineers scaling the steep Aufstieg cliff.
// Drawn in dynamic 3/4 vertical-climbing pose (alternating high arm & high bent knee).

export interface ClimberDef {
  id: 'yasher2028' | 'mountain';
  label: string;
  telegramUrl: string | null;
  toastText?: string;
  facing: 'right' | 'left';
  palette: Record<string, string>;
  frames: string[][];
}

// Photo 3 ("чел с волосами", t.me/yasher2028):
// Slightly wavy light-brown hair (NO headband!), black tee, orange backpack w/ yellow pad,
// ice axe & coiled rope, hugging a steep cliff and reaching up alternately.
const YASHER_PALETTE: Record<string, string> = {
  H: '#a0764f', // hair highlight
  h: '#7d5736', // hair mid
  d: '#593b24', // hair shadow
  s: '#f2c8a8', // skin (hands/neck/cheek)
  S: '#d9a480', // skin shadow
  k: '#18181b', // black tee
  K: '#30303a', // tee highlight
  p: '#334155', // climbing pants
  P: '#1e293b', // pants shadow
  t: '#5c3c24', // climbing boot
  B: '#c2410c', // orange expedition backpack
  b: '#9a3412', // backpack shadow
  c: '#fde68a', // yellow sleeping pad / harness
  m: '#cbd5e1', // steel ice axe head
  a: '#6b4423', // axe shaft
  r: '#e2e8f0', // climbing rope
};

// 16 x 24 pixels: steep cliff-climbing pose (body tilted into cliff to the RIGHT)
const YASHER_FRAME_0 = [
  '...........mm...', // ice axe planted high into the rock
  '..........sma...', // upper reaching hand gripping axe/rock
  '.........ssa....',
  '......HHHHaH....', // slightly wavy light-brown hair (no headband)
  '.....HhHhhhhH...',
  '....hHhhhhhhhd..',
  '....hHdhssssh...',
  '...hHdhssSSs....',
  '...dHdd.KKkKs...', // front arm pulling up toward rock
  '..ccBBKKKKKKss..',
  '.BBBBBKKKKKKk...',
  '.BbBBBKKKKKrk...',
  '.bBBBBkkkkkrk...',
  '.bbBBBcckkkc....',
  '..bbb.cpPPpp....', // upper leg bent high on foothold
  '......pp..ppp...',
  '.....pp....tt...', // upper boot planted on rock ledge
  '....pp......t...',
  '...pp...........', // lower leg extended down
  '...tt...........',
  '..ttt...........',
  '................',
  '................',
  '................',
];

const YASHER_FRAME_1 = [
  '.........mm.....', // opposite ice axe swing / hand reaching high
  '........sma.....',
  '.......ssa......',
  '......HHHHHH....',
  '.....HhHhhhhH...',
  '....hHhhhhhhhd..',
  '....hHdhssssh...',
  '...hHdhssSSs....',
  '...dHddKKkkKs...',
  '..ccBBKKKKKKks..',
  '.BBBBBKKKKKKss..', // right hand reaching up higher
  '.BbBBBKKKKKrk...',
  '.bBBBBkkkkkrk...',
  '.bbBBBcckkkc....',
  '....ccpPPpp.....',
  '...pp...PPpp....', // opposite knee lifted high
  '...pp.....pp....',
  '...tt.....tt....',
  '..ttt....ttt....',
  '................',
  '................',
  '................',
  '................',
  '................',
];

// Photo 2 ("чел на фоне гор", Telegram URL TBD):
// Short fluffy dark-brown hair, dark sunglasses glint, white linen shirt,
// blue-teal expedition backpack w/ orange pad, ice axe & rope.
const MOUNTAIN_PALETTE: Record<string, string> = {
  W: '#5e4130', // hair highlight
  w: '#3d281c', // dark brown hair
  d: '#271810', // hair shadow
  s: '#f1c7a8', // skin
  S: '#d49d79', // skin shadow
  g: '#1e293b', // dark sunglasses
  G: '#64748b', // lens glint
  o: '#d6b87c', // thin gold rim
  u: '#f8fafc', // white shirt
  U: '#cbd5e1', // shirt shadow
  p: '#1e293b', // climbing pants
  P: '#0f172a', // pants shadow
  t: '#4a3222', // boot
  B: '#0369a1', // blue-teal expedition backpack
  b: '#0c4a6e', // backpack shadow
  c: '#fb923c', // orange sleeping pad / harness
  m: '#cbd5e1', // steel ice axe head
  a: '#6b4423', // axe shaft
  r: '#f1f5f9', // climbing rope
};

// 16 x 24 pixels, hugging cliff to the RIGHT internally (mirrored for right-side cliff)
const MOUNTAIN_FRAME_0 = [
  '...........mm...',
  '..........sma...',
  '.........ssa....',
  '......WWWWaW....',
  '.....WwwwwwwwW..',
  '.....dwdwwswwd..',
  '......wdsoGgG...', // subtle sunglasses visible in 3/4 climb angle
  '......wdssggS...',
  '......s.UuuUs...',
  '..ccBBUUUUUUss..',
  '.BBBBBuuuuuuU...',
  '.BbBBBuuuuuUr...',
  '.bBBBBUUUUUur...',
  '.bbBBBccuuuc....',
  '..bbb.cpPPpp....',
  '......pp..ppp...',
  '.....pp....tt...',
  '....pp......t...',
  '...pp...........',
  '...tt...........',
  '..ttt...........',
  '................',
  '................',
  '................',
];

const MOUNTAIN_FRAME_1 = [
  '.........mm.....',
  '........sma.....',
  '.......ssa......',
  '......WWWWWW....',
  '.....WwwwwwwwW..',
  '.....dwdwwswwd..',
  '......wdsoGgG...',
  '......wdssggS...',
  '......sUUuuUs...',
  '..ccBBUUUUUUus..',
  '.BBBBBuuuuuUss..',
  '.BbBBBuuuuuUr...',
  '.bBBBBUUUUUur...',
  '.bbBBBccuuuc....',
  '....ccpPPpp.....',
  '...pp...PPpp....',
  '...pp.....pp....',
  '...tt.....tt....',
  '..ttt....ttt....',
  '................',
  '................',
  '................',
  '................',
  '................',
];

export const CLIMBERS: ClimberDef[] = [
  {
    id: 'yasher2028',
    label: '@yasher2028',
    telegramUrl: 'https://t.me/yasher2028',
    facing: 'right',
    palette: YASHER_PALETTE,
    frames: [YASHER_FRAME_0, YASHER_FRAME_1],
  },
  {
    id: 'mountain',
    label: 'ТГК скоро',
    telegramUrl: null,
    toastText: 'Ссылка на ТГК второго альпиниста скоро появится',
    facing: 'left',
    palette: MOUNTAIN_PALETTE,
    frames: [MOUNTAIN_FRAME_0, MOUNTAIN_FRAME_1],
  },
];

const spriteCache = new Map<string, HTMLCanvasElement>();

export function getClimberSprite(
  climber: ClimberDef,
  frameIdx: number,
  isNight: boolean,
): HTMLCanvasElement {
  const f = frameIdx % climber.frames.length;
  const key = `${climber.id}:${f}:${isNight ? 'n' : 'd'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const grid = climber.frames[f];
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || !climber.palette[ch]) continue;
      const drawX = climber.facing === 'left' ? w - 1 - x : x;
      let color = climber.palette[ch];
      if (isNight) {
        const num = parseInt(color.slice(1), 16);
        const r = Math.min(255, Math.round(((num >> 16) & 255) * 0.88));
        const g = Math.min(255, Math.round(((num >> 8) & 255) * 0.9));
        const b = Math.min(255, Math.round((num & 255) * 0.95));
        color = `rgb(${r},${g},${b})`;
      }
      ctx.fillStyle = color;
      ctx.fillRect(drawX, y, 1, 1);
    }
  }

  spriteCache.set(key, canvas);
  return canvas;
}
