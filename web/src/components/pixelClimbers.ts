// Hand-crafted pixel-art mountain climbers based on user reference photos.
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
// Long wavy light-brown hair, dark headband, oversized black t-shirt, dark pants, climbing ice axe.
const YASHER_PALETTE: Record<string, string> = {
  H: '#9d724c', // hair highlight
  h: '#7c5636', // hair mid
  d: '#593b24', // hair shadow
  b: '#1f2937', // dark headband
  s: '#f2c8a8', // skin
  S: '#d9a480', // skin shadow
  e: '#1f2937', // eye
  k: '#18181b', // oversized black tee
  K: '#2e2e36', // black tee highlight
  p: '#334155', // dark trousers
  P: '#1e293b', // trouser shadow
  t: '#5c4033', // climbing boot
  m: '#94a3b8', // ice axe metal
  a: '#785032', // axe handle
  r: '#475569', // backpack strap
};

// 16 x 22 pixels, facing RIGHT up the slope
const YASHER_FRAME_0 = [
  '.....HHHHHH.....',
  '....HhhhhhhH....',
  '...hbbbbbbbbh...',
  '...hdbbbbbbdd...',
  '...hdhssssshd...',
  '..hHdhsssesS....',
  '..hHdhssssss....',
  '..dHdhssSSs.....',
  '..dhd..SS.......',
  '..rrKKKKKKK.....',
  '.rrKKKKKKKKk....',
  '.rrkKkkkkkkkm...',
  '.rrkKkkkkkkkam..',
  '..rkKkkkkkkka...',
  '...kkkkkkkkka...',
  '...ppPPpppp.a...',
  '...pp..PPpp.a...',
  '..pp...pp.......',
  '..pp....pp......',
  '..tt....tt......',
  '.ttt....ttt.....',
  '................',
];

const YASHER_FRAME_1 = [
  '.....HHHHHH.....',
  '....HhhhhhhH....',
  '...hbbbbbbbbh...',
  '...hdbbbbbbdd...',
  '...hdhssssshd...',
  '..hHdhsssesS....',
  '..hHdhssssss....',
  '..dHdhssSSs.....',
  '..dhd..SS.......',
  '..rrKKKKKKK.....',
  '.rrKKKKKKKKkm...',
  '.rrkKkkkkkkkam..',
  '.rrkKkkkkkkka...',
  '..rkKkkkkkkka...',
  '...kkkkkkkkka...',
  '...pppPPppp.a...',
  '....pp..ppp.....',
  '...pp...pp......',
  '...pp...pp......',
  '...tt...tt......',
  '..ttt...ttt.....',
  '................',
];

// Photo 2 ("чел на фоне гор", Telegram URL TBD):
// Short fluffy dark-brown parted hair, rimless dark sunglasses w/ gold bridge/temple, white linen open-collar shirt.
const MOUNTAIN_PALETTE: Record<string, string> = {
  W: '#5c3f2e', // hair highlight
  w: '#3d281c', // dark brown hair
  d: '#271810', // hair shadow
  s: '#f1c7a8', // skin
  S: '#d49d79', // skin shadow
  g: '#334155', // tinted sunglass lens
  G: '#64748b', // lens highlight
  o: '#d6b87c', // thin gold sunglass temple/bridge
  u: '#f8fafc', // white linen shirt
  U: '#cbd5e1', // white shirt fold/shadow
  p: '#1e293b', // dark trousers
  P: '#0f172a', // trouser shadow
  t: '#4a3222', // boot
  m: '#94a3b8', // ice axe metal
  a: '#785032', // axe handle
  r: '#64748b', // backpack
};

// 16 x 22 pixels, facing RIGHT internally (auto-mirrored when facing LEFT up the right ridge)
const MOUNTAIN_FRAME_0 = [
  '....WWWWWW......',
  '...WwwwwwwwW....',
  '...dwwwwwwwwd...',
  '...dwdwwswwd....',
  '....wdssssss....',
  '....wdsoGGgG....',
  '....wdssgggs....',
  '....wdssssSs....',
  '.....s.SSs......',
  '..rruUUUUUU.....',
  '.rrUUuuuuuUU....',
  '.rruuuuuuuUum...',
  '.rruuuuuuuUuam..',
  '..ruuuuuuuUUa...',
  '...UUUUuuuu.a...',
  '...ppPPpppp.a...',
  '...pp..PPpp.a...',
  '..pp...pp.......',
  '..pp....pp......',
  '..tt....tt......',
  '.ttt....ttt.....',
  '................',
];

const MOUNTAIN_FRAME_1 = [
  '....WWWWWW......',
  '...WwwwwwwwW....',
  '...dwwwwwwwwd...',
  '...dwdwwswwd....',
  '....wdssssss....',
  '....wdsoGGgG....',
  '....wdssgggs....',
  '....wdssssSs....',
  '.....s.SSs......',
  '..rruUUUUUU.....',
  '.rrUUuuuuuUUm...',
  '.rruuuuuuuUuam..',
  '.rruuuuuuuUUa...',
  '..ruuuuuuuUUa...',
  '...UUUUuuuu.a...',
  '...pppPPppp.a...',
  '....pp..ppp.....',
  '...pp...pp......',
  '...pp...pp......',
  '...tt...tt......',
  '..ttt...ttt.....',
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
        // Subtle cool moonlight tint so climbers blend naturally with night summit while staying legible
        const num = parseInt(color.slice(1), 16);
        const r = Math.min(255, Math.round(((num >> 16) & 255) * 0.86));
        const g = Math.min(255, Math.round(((num >> 8) & 255) * 0.88));
        const b = Math.min(255, Math.round((num & 255) * 0.94));
        color = `rgb(${r},${g},${b})`;
      }
      ctx.fillStyle = color;
      ctx.fillRect(drawX, y, 1, 1);
    }
  }

  spriteCache.set(key, canvas);
  return canvas;
}
