// Hand-crafted mini pixel-art mountaineers based on user reference photos.
// Rendered crisply on the Aufstieg peak with imageSmoothingEnabled = false.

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
// Slightly wavy shoulder-length light-brown hair (NO headband!), black shirt,
// expedition backpack w/ sleeping pad, climbing harness, rope & ice axe.
const YASHER_PALETTE: Record<string, string> = {
  H: '#9f754e', // hair highlight
  h: '#7d5736', // hair mid
  d: '#593b24', // hair shadow
  s: '#f2c8a8', // skin
  S: '#d9a480', // skin shadow
  e: '#1f2937', // eye
  k: '#18181b', // black tee
  K: '#2f2f38', // black tee fold
  p: '#334155', // climbing pants
  P: '#1e293b', // pants shadow
  t: '#5c3c24', // sturdy mountaineering boot
  B: '#c2410c', // orange expedition backpack
  b: '#9a3412', // backpack shadow
  c: '#fde68a', // rolled yellow sleeping pad / harness strap
  m: '#cbd5e1', // steel ice axe head
  a: '#6b4423', // ice axe shaft
  r: '#e2e8f0', // climbing rope
};

// 16 x 22 pixels, facing RIGHT & leaning slightly uphill
const YASHER_FRAME_0 = [
  '.....HHHHHH.....',
  '....HhHhhhhH....',
  '...hHhhhhhhhd...',
  '...hHdhsssshd...',
  '..hHdhsssesS....',
  '..dhHhssssss....',
  '...hHdhssSS.....',
  '..dHdd..SS......',
  '.ccB..KKKKKK....',
  'BBBBKKKKKKKkr...',
  'BbBBKKKKKKrkam..',
  'BbBBkKkkkkkram..',
  'bBBBkkkkkkk.a...',
  '.bbBcckkkkc.a...',
  '...cpPPpppc.a...',
  '...pp..PPpp.a...',
  '..pp....pp..a...',
  '..pp.....pp.....',
  '..tt.....tt.....',
  '.ttt....ttt.....',
  '................',
  '................',
];

const YASHER_FRAME_1 = [
  '.....HHHHHH.....',
  '....HhHhhhhH....',
  '...hHhhhhhhhd...',
  '...hHdhsssshd...',
  '..hHdhsssesS....',
  '..dhHhssssss....',
  '...hHdhssSS.....',
  '..dHdd..SS......',
  '.ccB..KKKKKK....',
  'BBBBKKKKKKkram..',
  'BbBBKKKKKKkrkam.',
  'BbBBkKkkkkk.a...',
  'bBBBkkkkkkk.a...',
  '.bbBcckkkkc.a...',
  '...cppPPppc.a...',
  '....pp..ppp.a...',
  '...pp...pp......',
  '...pp...pp......',
  '...tt...tt......',
  '..ttt..ttt......',
  '................',
  '................',
];

// Photo 2 ("чел на фоне гор", Telegram URL TBD):
// Short fluffy dark-brown parted hair, dark rimless sunglasses, white shirt,
// expedition backpack w/ sleeping pad, climbing harness, rope & ice axe.
const MOUNTAIN_PALETTE: Record<string, string> = {
  W: '#5e4130', // hair highlight
  w: '#3d281c', // dark brown hair
  d: '#271810', // hair shadow
  s: '#f1c7a8', // skin
  S: '#d49d79', // skin shadow
  g: '#334155', // tinted sunglass lens
  G: '#64748b', // lens highlight
  o: '#d6b87c', // thin gold temple/bridge
  u: '#f8fafc', // crisp white shirt
  U: '#cbd5e1', // shirt fold/shadow
  p: '#1e293b', // climbing pants
  P: '#0f172a', // pants shadow
  t: '#4a3222', // mountaineering boot
  B: '#0369a1', // blue-teal expedition backpack
  b: '#0c4a6e', // backpack shadow
  c: '#fb923c', // sleeping pad / harness accent
  m: '#cbd5e1', // steel ice axe head
  a: '#6b4423', // ice axe shaft
  r: '#f1f5f9', // climbing rope
};

// 16 x 22 pixels, facing RIGHT internally (auto-mirrored to face LEFT up the right ridge)
const MOUNTAIN_FRAME_0 = [
  '.....WWWWWW.....',
  '....WwwwwwwwW...',
  '....dwdwwswwd...',
  '.....wdssssss...',
  '.....wdsoGGgG...',
  '.....wdssgggs...',
  '.....wdssssSs...',
  '......s.SSs.....',
  '.ccB..UUUUUU....',
  'BBBBuuuuuuUur...',
  'BbBBuuuuuuUram..',
  'BbBBuuUUUUuram..',
  'bBBBUUUUUuu.a...',
  '.bbBccuuuuc.a...',
  '...cpPPpppc.a...',
  '...pp..PPpp.a...',
  '..pp....pp..a...',
  '..pp.....pp.....',
  '..tt.....tt.....',
  '.ttt....ttt.....',
  '................',
  '................',
];

const MOUNTAIN_FRAME_1 = [
  '.....WWWWWW.....',
  '....WwwwwwwwW...',
  '....dwdwwswwd...',
  '.....wdssssss...',
  '.....wdsoGGgG...',
  '.....wdssgggs...',
  '.....wdssssSs...',
  '......s.SSs.....',
  '.ccB..UUUUUU....',
  'BBBBuuuuuuUram..',
  'BbBBuuuuuuUram..',
  'BbBBuuUUUUu.a...',
  'bBBBUUUUUuu.a...',
  '.bbBccuuuuc.a...',
  '...cppPPppc.a...',
  '....pp..ppp.a...',
  '...pp...pp......',
  '...pp...pp......',
  '...tt...tt......',
  '..ttt..ttt......',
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
