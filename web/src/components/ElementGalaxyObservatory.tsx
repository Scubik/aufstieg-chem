import React, { useEffect, useRef } from 'react';
import { ELEMENT_GALAXIES, type ElementGalaxyConfig, type GalaxyElementStar } from '../data/galaxies';
import type { GalaxyId } from '../types/models';
import { getElementPixelSprite } from './pixelElementSprites';
import { CLIMBERS, getClimberSprite, type ClimberDef } from './pixelClimbers';

interface ElementGalaxyObservatoryProps {
  isDark: boolean;
  onSelectGalaxy: (galaxyId: GalaxyId) => void;
  onOpenChain: (chainId: string) => void;
  onInfoToast?: (msg: string) => void;
}

interface ProjectedClimberHit {
  x: number;
  y: number;
  w: number;
  h: number;
  climber: ClimberDef;
}

interface ProjectedStoneHit {
  x: number;
  y: number;
  size: number;
  galaxy: ElementGalaxyConfig;
  element: GalaxyElementStar;
}

interface ProjectedIslandHit {
  x: number;
  y: number;
  r: number;
  galaxy: ElementGalaxyConfig;
}

const ISLAND_POSITIONS: Record<
  GalaxyId,
  { rx: number; ry: number; orbitRx: number; orbitRy: number; bobSpeed: number; bobAmp: number }
> = {
  s: { rx: 0.14, ry: 0.24, orbitRx: 62, orbitRy: 22, bobSpeed: 1.05, bobAmp: 4 },
  p: { rx: 0.42, ry: 0.16, orbitRx: 78, orbitRy: 26, bobSpeed: 1.24, bobAmp: 5 },
  'noble-gases': { rx: 0.76, ry: 0.21, orbitRx: 60, orbitRy: 21, bobSpeed: 0.92, bobAmp: 6 },
  d: { rx: 0.24, ry: 0.56, orbitRx: 74, orbitRy: 24, bobSpeed: 1.15, bobAmp: 4 },
  'platinum-noble': { rx: 0.58, ry: 0.41, orbitRx: 62, orbitRy: 22, bobSpeed: 1.32, bobAmp: 5 },
  f: { rx: 0.85, ry: 0.55, orbitRx: 66, orbitRy: 23, bobSpeed: 0.98, bobAmp: 5 },
};

// Exact waving flag pixel frames from cbyd_flashcards/pixel_art.py relative to pole base (0, 0)
const FLAG_FRAMES: Array<Array<[number, number]>> = [
  [
    [1, -5], [2, -5],
    [1, -4], [2, -4], [3, -4], [4, -4],
    [1, -3], [2, -3], [3, -3], [4, -3],
  ],
  [
    [1, -5], [2, -5], [4, -5],
    [1, -4], [2, -4], [3, -4], [4, -4], [5, -4],
    [1, -3], [2, -3], [3, -3],
  ],
  [
    [3, -6],
    [1, -5], [2, -5], [3, -5], [4, -5],
    [1, -4], [2, -4], [4, -4], [5, -4],
    [1, -3], [2, -3],
  ],
  [
    [1, -5], [2, -5],
    [1, -4], [2, -4], [3, -4],
    [1, -3], [2, -3], [3, -3], [4, -3], [5, -3],
  ],
];

interface ElementOrbitSeed {
  element: GalaxyElementStar;
  angleOffset: number;
  rxMult: number;
  ryMult: number;
  cosTilt: number;
  sinTilt: number;
  speedMult: number;
  yOffset: number;
  bobPhase: number;
  bobFreq: number;
  bobAmp: number;
  daySprite: HTMLCanvasElement;
  nightSprite: HTMLCanvasElement;
}

const glowCache = new Map<string, HTMLCanvasElement>();

function getGlowCanvas(color: string, radius: number): HTMLCanvasElement {
  const key = `${color}:${radius}`;
  const cached = glowCache.get(key);
  if (cached) return cached;
  const size = radius * 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d')!;
  const grad = gctx.createRadialGradient(radius, radius, 1, radius, radius, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'transparent');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  glowCache.set(key, c);
  return c;
}

function bakeNightSprite(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const bctx = c.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(img, 0, 0);
  const data = bctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    px[i] = Math.round(px[i] * 0.6);
    px[i + 1] = Math.round(px[i + 1] * 0.63);
    px[i + 2] = Math.round(px[i + 2] * 0.7);
  }
  bctx.putImageData(data, 0, 0);
  return c;
}

const SUMMIT_CROP_X = 16;
const SUMMIT_CROP_W = 68; // x = 16..83 around the Aufstieg peak at x=41

function isInsideSummitMask(x: number, y: number): boolean {
  const leftEdge = y < 14 ? 34 : Math.round(34 - (y - 14) * 0.55);
  const rightEdge = y < 26 ? 73 : Math.round(73 + (y - 26) * 0.45);
  return x >= leftEdge && x <= rightEdge;
}

function muteNightMountainPixel(
  r: number,
  g: number,
  b: number,
  variant: 'far' | 'near',
): [number, number, number] {
  if (variant === 'far') {
    return [
      Math.round(r * 0.76),
      Math.round(g * 0.76),
      Math.round(b * 0.74),
    ];
  }
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lum > 110) {
    // Muted shadowed snow on non-flag night peaks (eliminates bright cyan "glow")
    const k = Math.min(1, (lum - 110) / 145);
    return [
      Math.round(32 + k * 16),
      Math.round(62 + k * 24),
      Math.round(98 + k * 30),
    ];
  }
  if (b > 150) {
    // Muted dark-slate slope (eliminates bright electric-blue highlights)
    return [
      Math.round(r * 0.62),
      Math.round(g * 0.52),
      Math.round(b * 0.4),
    ];
  }
  return [
    Math.round(r * 0.8),
    Math.round(g * 0.76),
    Math.round(b * 0.72),
  ];
}

function bakeNightMountainSprite(
  img: HTMLImageElement,
  variant: 'far' | 'near',
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const bctx = c.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(img, 0, 0);
  const data = bctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const [nr, ng, nb] = muteNightMountainPixel(px[i], px[i + 1], px[i + 2], variant);
    px[i] = nr;
    px[i + 1] = ng;
    px[i + 2] = nb;
  }
  bctx.putImageData(data, 0, 0);
  return c;
}

function bakeSummitPeakSprite(
  img: HTMLImageElement,
  isNight: boolean,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SUMMIT_CROP_W;
  c.height = img.height;
  const bctx = c.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(
    img,
    SUMMIT_CROP_X,
    0,
    SUMMIT_CROP_W,
    img.height,
    0,
    0,
    SUMMIT_CROP_W,
    img.height,
  );
  const data = bctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let y = 0; y < c.height; y++) {
    const muteBlend = isNight ? Math.max(0, Math.min(1, (y - 15) / 15)) : 0;
    for (let lx = 0; lx < c.width; lx++) {
      const idx = (y * c.width + lx) * 4;
      if (px[idx + 3] === 0) continue;
      const sx = SUMMIT_CROP_X + lx;
      if (!isInsideSummitMask(sx, y)) {
        px[idx + 3] = 0;
        continue;
      }
      if (isNight) {
        const r = px[idx];
        const g = px[idx + 1];
        const b = px[idx + 2];
        const [mr, mg, mb] = muteNightMountainPixel(r, g, b, 'near');
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const blend = lum <= 50 && b <= 150 ? 1 : muteBlend;
        px[idx] = Math.round(r + (mr - r) * blend);
        px[idx + 1] = Math.round(g + (mg - g) * blend);
        px[idx + 2] = Math.round(b + (mb - b) * blend);
      }
    }
  }
  bctx.putImageData(data, 0, 0);
  return c;
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RgbTuple = [number, number, number];

function lerpRgb(a: RgbTuple, b: RgbTuple, k: number): RgbTuple {
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function rgbStr(c: RgbTuple, alpha = 1): string {
  return alpha >= 0.999
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
}

const SKY_NIGHT: [RgbTuple, RgbTuple, RgbTuple] = [
  [4, 9, 20],
  [8, 21, 41],
  [14, 36, 68],
];
const SKY_TWILIGHT: [RgbTuple, RgbTuple, RgbTuple] = [
  [28, 37, 82],
  [180, 83, 104],
  [251, 146, 60],
];
const SKY_DAY: [RgbTuple, RgbTuple, RgbTuple] = [
  [96, 165, 250],
  [147, 197, 253],
  [219, 234, 254],
];

function loadSprite(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export const ElementGalaxyObservatory: React.FC<ElementGalaxyObservatoryProps> = ({
  isDark,
  onSelectGalaxy,
  onOpenChain,
  onInfoToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tooltipElRef = useRef<HTMLDivElement | null>(null);

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const callbacksRef = useRef({ onSelectGalaxy, onOpenChain, onInfoToast });
  callbacksRef.current = { onSelectGalaxy, onOpenChain, onInfoToast };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    let inViewport = true;
    let pageVisible = document.visibilityState !== 'hidden';

    const spriteEntries: Array<[string, string]> = [
      ['mountains-far', './art/mountains-far.png'],
      ['mountains-near', './art/mountains-near.png'],
      ['mountains-far-day', './art/mountains-far-day.png'],
      ['mountains-near-day', './art/mountains-near-day.png'],
      ['island-s', './art/island-s.png'],
      ['island-p', './art/island-p.png'],
      ['island-noble-gases', './art/island-noble-gases.png'],
      ['island-d', './art/island-d.png'],
      ['island-platinum-noble', './art/island-platinum-noble.png'],
      ['island-f', './art/island-f.png'],
    ];

    const sprites = new Map<string, HTMLImageElement>();
    const nightSprites = new Map<string, HTMLCanvasElement>();
    const summitSprites = new Map<'night' | 'day', HTMLCanvasElement>();
    Promise.all(
      spriteEntries.map(async ([key, url]) => {
        try {
          const img = await loadSprite(url);
          if (cancelled) return;
          sprites.set(key, img);
          if (
            key === 'island-s' ||
            key === 'island-p' ||
            key === 'island-d' ||
            key === 'island-platinum-noble'
          ) {
            nightSprites.set(key, bakeNightSprite(img));
          } else if (key === 'mountains-far') {
            nightSprites.set(key, bakeNightMountainSprite(img, 'far'));
          } else if (key === 'mountains-near') {
            nightSprites.set(key, bakeNightMountainSprite(img, 'near'));
            summitSprites.set('night', bakeSummitPeakSprite(img, true));
          } else if (key === 'mountains-near-day') {
            summitSprites.set('day', bakeSummitPeakSprite(img, false));
          }
        } catch {
          // ignore
        }
      }),
    );

    const rng = createRng(424242);
    const skyStars = Array.from({ length: 95 }, () => ({
      rx: rng(),
      ry: rng() * 0.78,
      pxSize: rng() > 0.72 ? 4 : 2,
      isCross: rng() > 0.88,
      phase: rng() * Math.PI * 2,
      speed: 0.7 + rng() * 1.4,
      baseAlpha: 0.3 + rng() * 0.55,
    }));

    const dayClouds = [
      { rx: 0.16, ry: 0.11, speed: 0.008, scale: 3 },
      { rx: 0.56, ry: 0.15, speed: 0.005, scale: 2 },
      { rx: 0.82, ry: 0.09, speed: 0.006, scale: 3 },
    ];

    const orbitRng = createRng(918273);
    const galaxyOrbits = new Map<GalaxyId, ElementOrbitSeed[]>();
    const shellRadii = [0.76, 1.04, 1.32];
    const shellYOffsets = [-8, 1, 9];
    const shellTilts = [-0.26, 0.16, -0.1];
    const shellSpeeds = [1.12, 0.86, 0.68];

    for (const galaxy of ELEMENT_GALAXIES) {
      const isNightLit = galaxy.id === 'noble-gases' || galaxy.id === 'f';
      const count = galaxy.stars.length;
      const shellCount = count > 14 ? 3 : count > 7 ? 2 : 1;
      const shells: number[][] = Array.from({ length: shellCount }, () => []);
      galaxy.stars.forEach((_, idx) => {
        shells[idx % shellCount].push(idx);
      });

      const seeds: ElementOrbitSeed[] = [];
      shells.forEach((memberIndices, shellIdx) => {
        const tilt = shellTilts[shellIdx % shellTilts.length];
        const cosTilt = Math.cos(tilt);
        const sinTilt = Math.sin(tilt);
        const rxMult = shellRadii[shellIdx % shellRadii.length];
        const ryMult = rxMult * (0.94 + shellIdx * 0.1);
        const speedMult = shellSpeeds[shellIdx % shellSpeeds.length];
        const yOffset = shellYOffsets[shellIdx % shellYOffsets.length];
        const phaseShift = shellIdx * 0.85;

        memberIndices.forEach((starIdx, slotIdx) => {
          const el = galaxy.stars[starIdx];
          const base = (slotIdx / memberIndices.length) * Math.PI * 2 + phaseShift;
          const daySprite = getElementPixelSprite(el.visualKind, el.shape, el.colors, false);
          const nightSprite = isNightLit
            ? daySprite
            : getElementPixelSprite(el.visualKind, el.shape, el.colors, true);
          seeds.push({
            element: el,
            angleOffset: base + (orbitRng() - 0.5) * 0.32,
            rxMult,
            ryMult,
            cosTilt,
            sinTilt,
            speedMult,
            yOffset,
            bobPhase: orbitRng() * Math.PI * 2,
            bobFreq: 1.0 + orbitRng() * 1.1,
            bobAmp: 1.5 + orbitRng() * 0.7,
            daySprite,
            nightSprite,
          });
        });
      });
      galaxyOrbits.set(galaxy.id, seeds);
    }

    let width = 760;
    let height = 490;
    let skyGradDark: CanvasGradient | null = null;
    let skyGradLight: CanvasGradient | null = null;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    let stoneHits: ProjectedStoneHit[] = [];
    let islandHits: ProjectedIslandHit[] = [];
    let climberHits: ProjectedClimberHit[] = [];
    let hoveredStone: ProjectedStoneHit | null = null;
    let hoveredIsland: ElementGalaxyConfig | null = null;
    let hoveredClimber: ProjectedClimberHit | null = null;
    let lastHasHover = false;

    const TRANS_DURATION = 1.25;
    let dayProgress = isDarkRef.current ? 0 : 1;
    let lastDark = isDarkRef.current;
    let transActive = false;
    let transFrom = dayProgress;
    let transTo = dayProgress;
    let transStart = 0;

    const rebuildSkyGradients = () => {
      const darkG = ctx.createLinearGradient(0, 0, 0, height);
      darkG.addColorStop(0, '#040914');
      darkG.addColorStop(0.6, '#081529');
      darkG.addColorStop(1, '#0e2444');
      skyGradDark = darkG;

      const lightG = ctx.createLinearGradient(0, 0, 0, height);
      lightG.addColorStop(0, '#60a5fa');
      lightG.addColorStop(0.55, '#93c5fd');
      lightG.addColorStop(1, '#dbeafe');
      skyGradLight = lightG;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = canvas.clientWidth || 760;
      height = canvas.clientHeight || 490;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      rebuildSkyGradients();
    };

    const drawTiledMountains = (
      img: HTMLImageElement | HTMLCanvasElement | undefined,
      scale: number,
      offsetX: number,
      alpha: number,
      yOffset = 0,
    ) => {
      if (!img || img.width === 0) return;
      if (img instanceof HTMLImageElement && !img.complete) return;
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const y = Math.round(height - drawH + yOffset);
      let startX = Math.round(((offsetX % drawW) + drawW) % drawW) - drawW;
      ctx.globalAlpha = alpha;
      while (startX < width) {
        ctx.drawImage(img, Math.round(startX), y, drawW, drawH);
        startX += drawW;
      }
      ctx.globalAlpha = 1;
    };

    const drawPixelSun = (t: number, dayP: number, isMobile: boolean) => {
      if (dayP <= 0.02) return;
      const arc = 1 - dayP;
      const sx = Math.round(width - (isMobile ? 48 : 74) - arc * (isMobile ? 28 : 44) + smoothMouseX * 4);
      const sy = Math.round((isMobile ? 24 : 34) + arc * arc * height * 0.72 + smoothMouseY * (isMobile ? 2 : 3));
      const pulse = Math.sin(t * 1.8) > 0 ? 1 : 0;
      const lowSun = Math.max(0, 1 - dayP / 0.65);

      const haloAlpha = 0.25 * dayP;
      ctx.fillStyle = lowSun > 0.2
        ? `rgba(251, 146, 60, ${(haloAlpha * 1.25).toFixed(3)})`
        : `rgba(253, 224, 71, ${haloAlpha.toFixed(3)})`;
      ctx.fillRect(sx - 22 - pulse * 2, sy - 22 - pulse * 2, 44 + pulse * 4, 44 + pulse * 4);

      const rayColor = rgbStr(lerpRgb([253, 224, 71], [249, 115, 22], lowSun), Math.min(1, dayP * 1.3));
      const bodyColor = rgbStr(lerpRgb([250, 204, 21], [251, 146, 60], lowSun));
      const coreColor = rgbStr(lerpRgb([254, 249, 195], [253, 224, 71], lowSun));

      ctx.fillStyle = rayColor;
      ctx.fillRect(sx - 24 - pulse * 3, sy - 2, 6, 4);
      ctx.fillRect(sx + 18 + pulse * 3, sy - 2, 6, 4);
      ctx.fillRect(sx - 2, sy - 24 - pulse * 3, 4, 6);
      ctx.fillRect(sx - 2, sy + 18 + pulse * 3, 4, 6);
      ctx.fillStyle = bodyColor;
      ctx.fillRect(sx - 14, sy - 10, 28, 20);
      ctx.fillRect(sx - 10, sy - 14, 20, 28);
      ctx.fillStyle = coreColor;
      ctx.fillRect(sx - 8, sy - 8, 16, 16);
    };

    const drawDayCloud = (cx: number, cy: number, sc: number, alpha: number, twilight: number) => {
      const topRgb = lerpRgb([255, 255, 255], [254, 215, 170], twilight * 0.7);
      const botRgb = lerpRgb([186, 230, 253], [244, 114, 182], twilight * 0.45);
      ctx.fillStyle = rgbStr(topRgb, 0.85 * alpha);
      ctx.fillRect(cx - 10 * sc, cy - 2 * sc, 20 * sc, 5 * sc);
      ctx.fillRect(cx - 7 * sc, cy - 5 * sc, 12 * sc, 4 * sc);
      ctx.fillRect(cx - 3 * sc, cy - 7 * sc, 7 * sc, 3 * sc);
      ctx.fillStyle = rgbStr(botRgb, 0.7 * alpha);
      ctx.fillRect(cx - 9 * sc, cy + 2 * sc, 18 * sc, 2 * sc);
    };

    const draw = (now: number) => {
      if (cancelled || !inViewport || !pageVisible) {
        rafId = 0;
        return;
      }

      const t = now * 0.001;
      const wantDark = isDarkRef.current;
      if (wantDark !== lastDark) {
        lastDark = wantDark;
        transFrom = dayProgress;
        transTo = wantDark ? 0 : 1;
        transStart = t;
        transActive = true;
      }
      if (transActive) {
        const u = Math.min(1, (t - transStart) / TRANS_DURATION);
        const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        dayProgress = transFrom + (transTo - transFrom) * eased;
        if (u >= 1) {
          dayProgress = transTo;
          transActive = false;
        }
      }

      const dark = dayProgress < 0.5;
      const nightFactor = 1 - dayProgress;
      const twilight = Math.sin(dayProgress * Math.PI);

      smoothMouseX += (targetMouseX - smoothMouseX) * 0.06;
      smoothMouseY += (targetMouseY - smoothMouseY) * 0.06;

      ctx.imageSmoothingEnabled = false;

      // 1. Sky (Night <-> Golden/Rose Twilight <-> Clear Day)
      if (dayProgress <= 0.001) {
        ctx.fillStyle = skyGradDark ?? '#040914';
      } else if (dayProgress >= 0.999) {
        ctx.fillStyle = skyGradLight ?? '#93c5fd';
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        const pMid = 0.48;
        const [topC, midC, botC] =
          dayProgress < pMid
            ? [
                lerpRgb(SKY_NIGHT[0], SKY_TWILIGHT[0], dayProgress / pMid),
                lerpRgb(SKY_NIGHT[1], SKY_TWILIGHT[1], dayProgress / pMid),
                lerpRgb(SKY_NIGHT[2], SKY_TWILIGHT[2], dayProgress / pMid),
              ]
            : [
                lerpRgb(SKY_TWILIGHT[0], SKY_DAY[0], (dayProgress - pMid) / (1 - pMid)),
                lerpRgb(SKY_TWILIGHT[1], SKY_DAY[1], (dayProgress - pMid) / (1 - pMid)),
                lerpRgb(SKY_TWILIGHT[2], SKY_DAY[2], (dayProgress - pMid) / (1 - pMid)),
              ];
        grad.addColorStop(0, rgbStr(topC));
        grad.addColorStop(0.58, rgbStr(midC));
        grad.addColorStop(1, rgbStr(botC));
        ctx.fillStyle = grad;
      }
      ctx.fillRect(0, 0, width, height);

      // Subtle pixel-stepped warm horizon band during sunrise/sunset
      if (twilight > 0.03) {
        ctx.fillStyle = `rgba(251, 146, 60, ${(twilight * 0.22).toFixed(3)})`;
        ctx.fillRect(0, Math.round(height * 0.64), width, Math.round(height * 0.36));
        ctx.fillStyle = `rgba(253, 224, 71, ${(twilight * 0.14).toFixed(3)})`;
        ctx.fillRect(0, Math.round(height * 0.74), width, Math.round(height * 0.26));
      }

      // 2. Night stars + Rising/Setting Sun + Day clouds
      if (dayProgress < 0.75) {
        const starVis = Math.max(0, 1 - dayProgress / 0.75);
        for (let i = 0; i < skyStars.length; i++) {
          const st = skyStars[i];
          const sx = Math.round(st.rx * width + smoothMouseX * 8);
          const sy = Math.round(st.ry * height + smoothMouseY * 5);
          const tw = 0.45 + 0.55 * Math.sin(t * st.speed + st.phase);
          ctx.globalAlpha = st.baseAlpha * tw * starVis;
          ctx.fillStyle = st.isCross ? '#e0f2fe' : '#bae6fd';
          if (st.isCross && tw > 0.72) {
            ctx.fillRect(sx - 2, sy, 6, 2);
            ctx.fillRect(sx, sy - 2, 2, 6);
          } else {
            ctx.fillRect(sx, sy, st.pxSize, st.pxSize);
          }
        }
        ctx.globalAlpha = 1;
      }

      const isMobile = width < 640;

      drawPixelSun(t, dayProgress, isMobile);

      if (dayProgress > 0.18) {
        const cloudVis = Math.min(1, (dayProgress - 0.18) / 0.65);
        for (let i = 0; i < dayClouds.length; i++) {
          const cl = dayClouds[i];
          const cx = Math.round(((cl.rx + t * cl.speed) % 1.15 - 0.08) * width);
          const cy = Math.round(cl.ry * height * (isMobile ? 0.85 : 1));
          drawDayCloud(cx, cy, cl.scale, cloudVis, twilight);
        }
      }

      // 3. Far mountains (day/night crossfade; muted calm night palette)
      const mtnScale = isMobile ? 3.5 : 4.5;
      const farYOffset = isMobile ? 24 : 26;
      const farAlpha = 0.9 + 0.02 * dayProgress;
      const farNightImg = nightSprites.get('mountains-far') ?? sprites.get('mountains-far');
      const farDayImg = sprites.get('mountains-far-day');
      if (dayProgress <= 0.001) {
        drawTiledMountains(farNightImg, mtnScale, -smoothMouseX * 16, farAlpha, farYOffset);
      } else if (dayProgress >= 0.999) {
        drawTiledMountains(farDayImg, mtnScale, -smoothMouseX * 16, farAlpha, farYOffset);
      } else {
        drawTiledMountains(
          farNightImg,
          mtnScale,
          -smoothMouseX * 16,
          farAlpha * (1 - dayProgress),
          farYOffset,
        );
        drawTiledMountains(
          farDayImg,
          mtnScale,
          -smoothMouseX * 16,
          farAlpha * dayProgress,
          farYOffset,
        );
      }

      // 4. Near mountains (behind floating islands; muted calm night palette with no glowing peaks)
      const nearNightImg = nightSprites.get('mountains-near') ?? sprites.get('mountains-near');
      const nearDayImg = sprites.get('mountains-near-day');
      const nearOffsetX = -smoothMouseX * 32;
      const nearYOffset = isMobile ? 38 : 44;
      const nearAlpha = 0.96 + 0.02 * dayProgress;
      if (dayProgress <= 0.001) {
        drawTiledMountains(nearNightImg, mtnScale, nearOffsetX, nearAlpha, nearYOffset);
      } else if (dayProgress >= 0.999) {
        drawTiledMountains(nearDayImg, mtnScale, nearOffsetX, nearAlpha, nearYOffset);
      } else {
        drawTiledMountains(nearNightImg, mtnScale, nearOffsetX, nearAlpha * (1 - dayProgress), nearYOffset);
        drawTiledMountains(nearDayImg, mtnScale, nearOffsetX, nearAlpha * dayProgress, nearYOffset);
      }

      // 5. Floating islands + realistic orbiting element sprites
      const nextStoneHits: ProjectedStoneHit[] = [];
      const nextIslandHits: ProjectedIslandHit[] = [];
      const nextClimberHits: ProjectedClimberHit[] = [];
      const islandScale = isMobile ? 3.6 : 4.3;

      ELEMENT_GALAXIES.forEach((galaxy, gi) => {
        const pos = ISLAND_POSITIONS[galaxy.id];
        const isNightLit = galaxy.id === 'noble-gases' || galaxy.id === 'f';
        const isDenseIsland = galaxy.id === 's' || galaxy.id === 'p' || galaxy.id === 'd';
        const baseObjScale = isDenseIsland
          ? isMobile
            ? 2.0
            : 2.3
          : isMobile
            ? 2.6
            : 3.2;

        const bob = Math.sin(t * pos.bobSpeed + gi * 1.35) * pos.bobAmp;
        const slotSpacing = isMobile
          ? Math.max(220, width * 0.72)
          : Math.min(340, Math.max(260, width * 0.28));
        const trackLen = ELEMENT_GALAXIES.length * slotSpacing;
        const paradeSpeed = isMobile ? 28 : 30; // px/sec left-to-right
        const rawX = (gi * slotSpacing + t * paradeSpeed) % trackLen;
        const cx = Math.round(rawX - slotSpacing * 0.5 + smoothMouseX * 6);
        const cy = Math.round(
          height * 0.3 + bob + (gi % 2 === 0 ? -4 : 4) + smoothMouseY * 4,
        );
        if (cx < -210 || cx > width + 210) return;

        const orbitScale = isMobile ? 0.86 : 0.98;
        const orbitRx = pos.orbitRx * orbitScale;
        const orbitRy = pos.orbitRy * orbitScale;

        const seeds = galaxyOrbits.get(galaxy.id) ?? [];
        const projectedItems: Array<{
          x: number;
          y: number;
          z: number;
          seed: ElementOrbitSeed;
        }> = new Array(seeds.length);

        for (let i = 0; i < seeds.length; i++) {
          const seed = seeds[i];
          const speed = galaxy.spinSpeed * 2.1 * seed.speedMult;
          const ang = seed.angleOffset + t * speed;
          const ux = Math.cos(ang) * orbitRx * seed.rxMult;
          const uy = Math.sin(ang) * orbitRy * seed.ryMult;
          const ox = ux * seed.cosTilt - uy * seed.sinTilt;
          const oy =
            ux * seed.sinTilt +
            uy * seed.cosTilt +
            seed.yOffset +
            Math.sin(t * seed.bobFreq + seed.bobPhase) * seed.bobAmp;
          projectedItems[i] = {
            x: cx + ox,
            y: cy + oy,
            z: Math.sin(ang),
            seed,
          };
        }

        // Pairwise 2D separation so orbiting stones don't overlap each other
        const minSep = isDenseIsland ? (isMobile ? 15 : 19) : isMobile ? 21 : 27;
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < projectedItems.length; i++) {
            for (let j = i + 1; j < projectedItems.length; j++) {
              const a = projectedItems[i];
              const b = projectedItems[j];
              if (Math.abs(a.z - b.z) >= 0.75) continue;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              if (dist < minSep) {
                const overlap = (minSep - dist) * 0.5;
                const nx = dist > 0.01 ? dx / dist : 1;
                const ny = dist > 0.01 ? dy / dist : 0;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;
              }
            }
          }
        }

        const backItems: typeof projectedItems = [];
        const frontItems: typeof projectedItems = [];
        for (let i = 0; i < projectedItems.length; i++) {
          const item = projectedItems[i];
          item.x = Math.round(item.x);
          item.y = Math.round(item.y);
          if (item.z < 0) backItems.push(item);
          else frontItems.push(item);
        }

        backItems.sort((a, b) => a.z - b.z);
        frontItems.sort((a, b) => a.z - b.z);

        const drawOrbitElement = (s: (typeof backItems)[number], isFront: boolean) => {
          const el = s.seed.element;
          const hasChain = Boolean(el.chainId);
          const isHov =
            hoveredStone &&
            hoveredStone.galaxy.id === galaxy.id &&
            hoveredStone.element.symbol === el.symbol;

          const sc = isHov ? baseObjScale + 0.75 : baseObjScale;
          const sw = Math.round(s.seed.daySprite.width * sc);
          const sh = Math.round(s.seed.daySprite.height * sc);
          const sx = Math.round(s.x - sw / 2);
          const sy = Math.round(s.y - sh / 2);

          // Cached glow sprite for noble gas tubes or f-block nuclei at night
          if (el.visualKind === 'gas-tube') {
            const glowR = isFront ? 16 : 11;
            ctx.globalAlpha = isFront ? 0.3 + 0.15 * nightFactor : 0.2;
            ctx.drawImage(getGlowCanvas(el.colors[1], glowR), s.x - glowR, s.y - glowR);
          } else if (nightFactor > 0.05 && el.visualKind === 'nucleus') {
            const glowR = isFront ? 13 : 9;
            ctx.globalAlpha = (isFront ? 0.32 : 0.18) * nightFactor;
            ctx.drawImage(getGlowCanvas(el.colors[2], glowR), s.x - glowR, s.y - glowR);
          }

          const baseAlpha =
            el.visualKind === 'gas-cloud'
              ? isFront
                ? 0.92
                : 0.62
              : isFront
                ? hasChain
                  ? 1
                  : 0.85
                : hasChain
                  ? 0.68
                  : 0.5;

          if (isHov) {
            ctx.globalAlpha = baseAlpha;
            ctx.strokeStyle = dark ? '#e0f2fe' : '#0f172a';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx - 3, sy - 3, sw + 6, sh + 6);
          }

          if (isNightLit || dayProgress >= 0.999) {
            ctx.globalAlpha = baseAlpha;
            ctx.drawImage(s.seed.daySprite, sx, sy, sw, sh);
          } else if (dayProgress <= 0.001) {
            ctx.globalAlpha = baseAlpha;
            ctx.drawImage(s.seed.nightSprite, sx, sy, sw, sh);
          } else {
            ctx.globalAlpha = baseAlpha * (1 - dayProgress);
            ctx.drawImage(s.seed.nightSprite, sx, sy, sw, sh);
            ctx.globalAlpha = baseAlpha * dayProgress;
            ctx.drawImage(s.seed.daySprite, sx, sy, sw, sh);
          }

          nextStoneHits.push({
            x: s.x,
            y: s.y,
            size: Math.max(15, Math.max(sw, sh) * 0.72),
            galaxy,
            element: el,
          });
        };

        for (let i = 0; i < backItems.length; i++) drawOrbitElement(backItems[i], false);
        ctx.globalAlpha = 1;

        const islandKey = `island-${galaxy.id}`;
        const dayIsland = sprites.get(islandKey);
        const nightIsland = nightSprites.get(islandKey) ?? dayIsland;
        const iw = (dayIsland?.width || 32) * islandScale;
        const ih = (dayIsland?.height || 32) * islandScale;
        const ix = Math.round(cx - iw / 2);
        const iy = Math.round(cy - ih / 2);

        if (dayIsland && nightIsland) {
          if (isNightLit || dayProgress >= 0.999) {
            ctx.drawImage(dayIsland, ix, iy, iw, ih);
          } else if (dayProgress <= 0.001) {
            ctx.drawImage(nightIsland, ix, iy, iw, ih);
          } else {
            ctx.globalAlpha = 1 - dayProgress;
            ctx.drawImage(nightIsland, ix, iy, iw, ih);
            ctx.globalAlpha = dayProgress;
            ctx.drawImage(dayIsland, ix, iy, iw, ih);
            ctx.globalAlpha = 1;
          }
        }

        nextIslandHits.push({
          x: cx,
          y: cy,
          r: Math.max(iw, ih) * 0.55,
          galaxy,
        });

        for (let i = 0; i < frontItems.length; i++) drawOrbitElement(frontItems[i], true);
        ctx.globalAlpha = 1;
      });

      // 6. Foreground Aufstieg summit peak ONLY (drawn above islands) + snow crest + waving flag
      const nearBaseImg = dark ? nearNightImg : nearDayImg;
      const nearReady =
        nearBaseImg &&
        nearBaseImg.width > 0 &&
        (!(nearBaseImg instanceof HTMLImageElement) || nearBaseImg.complete);

      if (nearReady && nearBaseImg) {
        const drawW = nearBaseImg.width * mtnScale;
        const drawH = nearBaseImg.height * mtnScale;
        const baseY = Math.round(height - drawH + nearYOffset);
        const peakPx = 41;
        const peakPy = 6;
        const targetX = width * (isMobile ? 0.5 : 0.62);
        let startX = Math.round(((nearOffsetX % drawW) + drawW) % drawW) - drawW;
        let bestPeakX: number | null = null;
        let bestTileX: number | null = null;
        let bestDist = Infinity;
        while (startX < width) {
          const tileX = Math.round(startX);
          const candX = tileX + peakPx * mtnScale;
          const dist = Math.abs(candX - targetX);
          if (candX >= 24 && candX <= width - 36 && dist < bestDist) {
            bestDist = dist;
            bestPeakX = candX;
            bestTileX = tileX;
          }
          startX += drawW;
        }

        if (bestPeakX !== null && bestTileX !== null) {
          const peakY = baseY + peakPy * mtnScale;
          const px = mtnScale;
          const summitNight = summitSprites.get('night');
          const summitDay = summitSprites.get('day');
          const summitX = Math.round(bestTileX + SUMMIT_CROP_X * mtnScale);
          const summitW = SUMMIT_CROP_W * mtnScale;

          // Draw only this single foreground mountain peak above the floating islands
          if (dayProgress <= 0.001 && summitNight) {
            ctx.globalAlpha = nearAlpha;
            ctx.drawImage(summitNight, summitX, baseY, summitW, drawH);
            ctx.globalAlpha = 1;
          } else if (dayProgress >= 0.999 && summitDay) {
            ctx.globalAlpha = nearAlpha;
            ctx.drawImage(summitDay, summitX, baseY, summitW, drawH);
            ctx.globalAlpha = 1;
          } else {
            if (summitNight) {
              ctx.globalAlpha = nearAlpha * (1 - dayProgress);
              ctx.drawImage(summitNight, summitX, baseY, summitW, drawH);
            }
            if (summitDay) {
              ctx.globalAlpha = nearAlpha * dayProgress;
              ctx.drawImage(summitDay, summitX, baseY, summitW, drawH);
            }
            ctx.globalAlpha = 1;
          }

          if (nightFactor > 0.05) {
            const glowR = px * 10;
            ctx.globalAlpha = 0.28 * nightFactor;
            ctx.drawImage(
              getGlowCanvas('#7dd3fc', glowR),
              bestPeakX - glowR,
              peakY - px * 2 - glowR,
            );
            ctx.globalAlpha = 1;
          }

          // Crisp highlighted snow-crest cap on the chosen summit
          ctx.fillStyle = dark ? '#e0f2fe' : '#ffffff';
          ctx.fillRect(bestPeakX, peakY, px, px);
          ctx.fillRect(bestPeakX - px, peakY + px, px * 3, px);
          ctx.fillStyle = dark ? '#bae6fd' : '#e0f2fe';
          ctx.fillRect(bestPeakX - px * 2, peakY + px * 2, px * 5, px);

          // Flagpole (from dy=-5..-1) + finial at dy=-6
          ctx.fillStyle = dark ? '#2a1f3f' : '#334155';
          for (let dy = -5; dy <= -1; dy++) {
            ctx.fillRect(bestPeakX, peakY + dy * px, px, px);
          }
          ctx.fillStyle = dark ? '#7c86a8' : '#94a3b8';
          ctx.fillRect(bestPeakX, peakY - 6 * px, px, px);

          // Waving blue pixel flag (exact 4-frame cycle from pixel_art.py)
          const frame = FLAG_FRAMES[Math.floor(t * 4.5) % FLAG_FRAMES.length];
          for (let i = 0; i < frame.length; i++) {
            const [dx, dy] = frame[i];
            ctx.fillStyle = dx >= 4 ? '#5f9ef0' : '#3e7ad0';
            ctx.fillRect(bestPeakX + dx * px, peakY + dy * px, px, px);
          }

          // Natural tapered steep rock buttresses matching the mountain sprite's exact slate-blue palette
          const drawCliffBlock = (gx: number, gy: number, gw: number, gh: number, color: string) => {
            ctx.fillStyle = color;
            ctx.fillRect(
              Math.round(bestPeakX + gx * px),
              Math.round(peakY + gy * px),
              Math.round(gw * px),
              Math.round(gh * px),
            );
          };
          const rockDeep = dark ? '#16243a' : '#3a5d8a';
          const rockMid = dark ? '#223654' : '#537ba8';
          const rockLight = dark ? '#34517a' : '#7ba4d1';
          const ledgeSnow = dark ? '#bae6fd' : '#e8f4ff';

          // Left steep stepped cliff wall (blends organically down-left into the peak)
          drawCliffBlock(-4, 2, 3, 2, rockLight);
          drawCliffBlock(-4, 4, 4, 3, rockMid);
          drawCliffBlock(-5, 7, 5, 3, rockMid);
          drawCliffBlock(-6, 10, 6, 4, rockDeep);
          drawCliffBlock(-7, 14, 7, 5, rockDeep);
          drawCliffBlock(-4, 2, 2, 12, rockLight);
          drawCliffBlock(-5, 7, 1, 7, rockLight);
          drawCliffBlock(-4, 2, 3, 1, ledgeSnow);
          drawCliffBlock(-5, 7, 2, 1, ledgeSnow);
          drawCliffBlock(-6, 10, 2, 1, rockDeep);

          // Right steep stepped cliff wall (blends organically down-right into the peak)
          drawCliffBlock(2, 2, 3, 2, rockMid);
          drawCliffBlock(1, 4, 4, 3, rockMid);
          drawCliffBlock(1, 7, 5, 3, rockDeep);
          drawCliffBlock(1, 10, 6, 4, rockDeep);
          drawCliffBlock(1, 14, 7, 5, rockDeep);
          drawCliffBlock(3, 2, 1, 10, rockLight);
          drawCliffBlock(5, 7, 1, 5, rockMid);
          drawCliffBlock(2, 2, 3, 1, ledgeSnow);
          drawCliffBlock(4, 7, 2, 1, ledgeSnow);
          drawCliffBlock(5, 10, 2, 1, rockDeep);

          // Subtle pixel-stepped vertical climbing ropes anchored with pitons near the summit flag
          const ropeColor = dark ? 'rgba(241, 245, 249, 0.72)' : 'rgba(30, 41, 59, 0.58)';
          const pitonColor = dark ? '#fde68a' : '#f59e0b';
          const drawPiton = (gx: number, gy: number) => {
            ctx.fillStyle = pitonColor;
            ctx.fillRect(Math.round(bestPeakX + gx * px), Math.round(peakY + gy * px), Math.max(2, Math.round(px * 0.55)), Math.max(2, Math.round(px * 0.55)));
          };
          const drawVerticalRope = (x0: number, y0: number, x1: number, y1: number) => {
            ctx.fillStyle = ropeColor;
            const steps = 14;
            for (let s = 0; s <= steps; s++) {
              const u = s / steps;
              const sway = Math.sin(u * Math.PI) * 1.2;
              const rx = Math.round(x0 + (x1 - x0) * u + sway);
              const ry = Math.round(y0 + (y1 - y0) * u);
              ctx.fillRect(rx, ry, 2, 2);
            }
          };

          // Two small pixel-art mountaineers actively climbing up the steep rock faces
          const climberScale = isMobile ? 1.25 : 1.45;
          const climbDefs: Array<{ climber: ClimberDef; faceGx: number; baseGy: number; phase: number }> = [
            { climber: CLIMBERS[0], faceGx: -4.8, baseGy: 11.4, phase: 0 }, // @yasher2028 clinging to left cliff
            { climber: CLIMBERS[1], faceGx: 5.5, baseGy: 11.6, phase: 1.9 }, // second climber clinging to right cliff
          ];

          for (const pl of climbDefs) {
            // Smooth rhythmic vertical climbing motion (progresses up the cliff face, dips on re-grip)
            const cycle = (t * 0.68 + pl.phase) % 2;
            const climberFrame = cycle < 1 ? 0 : 1;
            const stridePhase = cycle % 1;
            const climbWave = Math.sin(stridePhase * Math.PI) * 1.2;
            const climbLift = (Math.sin(t * 0.48 + pl.phase) * 0.5 + 0.5) * 1.9; // slowly climbs ~2 cliff blocks up & down

            const sprite = getClimberSprite(pl.climber, climberFrame, dark);
            const cw = Math.round(sprite.width * climberScale);
            const ch = Math.round(sprite.height * climberScale);

            const drawX = Math.round(bestPeakX + pl.faceGx * px - cw / 2);
            const drawY = Math.round(peakY + (pl.baseGy - climbLift) * px - ch - climbWave);
            const isHovClimber = hoveredClimber?.climber.id === pl.climber.id;

            // Rope anchored at summit snow ledge straight down to climber's harness
            const anchorGx = pl.climber.facing === 'right' ? -2.2 : 2.8;
            const anchorX = Math.round(bestPeakX + anchorGx * px);
            const anchorY = Math.round(peakY + 1.8 * px);
            const waistX = drawX + Math.round(cw * (pl.climber.facing === 'right' ? 0.62 : 0.38));
            const waistY = drawY + Math.round(ch * 0.56);
            drawVerticalRope(anchorX, anchorY, waistX, waistY);
            drawPiton(anchorGx - 0.1, 1.8);

            // Tiny snow/chalk puff when a boot pushes off the cliff
            if (stridePhase > 0.72) {
              const puffAlpha = (1 - (stridePhase - 0.72) / 0.28) * 0.7;
              ctx.fillStyle = `rgba(241, 245, 249, ${puffAlpha.toFixed(2)})`;
              const puffX = drawX + Math.round(cw * (pl.climber.facing === 'right' ? 0.78 : 0.22));
              const puffY = drawY + Math.round(ch * 0.85) + Math.round((stridePhase - 0.72) * 8);
              ctx.fillRect(puffX, puffY, 3, 3);
              ctx.fillRect(puffX + (pl.climber.facing === 'right' ? -4 : 4), puffY + 2, 2, 2);
            }

            if (isHovClimber) {
              ctx.save();
              ctx.strokeStyle = dark ? 'rgba(224,242,254,0.92)' : 'rgba(15,23,42,0.85)';
              ctx.lineWidth = 2;
              ctx.strokeRect(drawX - 3, drawY - 3, cw + 6, ch + 6);
              ctx.restore();
            }

            ctx.drawImage(sprite, drawX, drawY, cw, ch);

            nextClimberHits.push({
              x: drawX + cw / 2,
              y: drawY + ch / 2,
              w: Math.max(26, cw + 12),
              h: Math.max(32, ch + 12),
              climber: pl.climber,
            });
          }
        }
      }

      stoneHits = nextStoneHits;
      islandHits = nextIslandHits;
      climberHits = nextClimberHits;

      rafId = requestAnimationFrame(draw);
    };

    const ensureLoop = () => {
      if (!cancelled && inViewport && pageVisible && rafId === 0) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const pickAt = (mx: number, my: number) => {
      // Climbers sit in the foreground on the summit peak, so check them first.
      for (let i = 0; i < climberHits.length; i++) {
        const cl = climberHits[i];
        if (Math.abs(mx - cl.x) <= cl.w / 2 && Math.abs(my - cl.y) <= cl.h / 2) {
          return { climber: cl, stone: null, galaxy: null };
        }
      }

      let bestStone: ProjectedStoneHit | null = null;
      let bestSDist = Infinity;
      for (let i = 0; i < stoneHits.length; i++) {
        const s = stoneHits[i];
        const d = Math.hypot(mx - s.x, my - s.y);
        if (d <= s.size && d < bestSDist) {
          bestSDist = d;
          bestStone = s;
        }
      }
      if (bestStone) {
        return { climber: null, stone: bestStone, galaxy: bestStone.galaxy };
      }

      let bestIsland: ElementGalaxyConfig | null = null;
      let bestIDist = Infinity;
      for (let i = 0; i < islandHits.length; i++) {
        const isl = islandHits[i];
        const d = Math.hypot(mx - isl.x, my - isl.y);
        if (d <= isl.r && d < bestIDist) {
          bestIDist = d;
          bestIsland = isl.galaxy;
        }
      }
      return { climber: null, stone: null, galaxy: bestIsland };
    };

    const updateTooltipDom = (
      stone: ProjectedStoneHit | null,
      climber: ProjectedClimberHit | null,
      clientX: number,
      clientY: number,
    ) => {
      const el = tooltipElRef.current;
      if (!el) return;
      const text = climber ? climber.climber.label : stone ? stone.element.symbol : null;
      if (text) {
        const tx = Math.min(window.innerWidth - 110, clientX + 12);
        const ty = Math.max(10, clientY - 30);
        if (el.textContent !== text) {
          el.textContent = text;
        }
        el.style.display = 'block';
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      } else {
        el.style.display = 'none';
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      targetMouseX = (mx / Math.max(1, width) - 0.5) * 2;
      targetMouseY = (my / Math.max(1, height) - 0.5) * 2;

      const { climber, stone, galaxy } = pickAt(mx, my);
      hoveredClimber = climber;
      hoveredStone = stone;
      hoveredIsland = galaxy;
      const hasHover = Boolean(climber || stone || galaxy);
      if (hasHover !== lastHasHover) {
        lastHasHover = hasHover;
        canvas.style.cursor = hasHover ? 'pointer' : 'default';
      }
      updateTooltipDom(stone, climber, e.clientX, e.clientY);
    };

    const handleMouseLeave = () => {
      targetMouseX = 0;
      targetMouseY = 0;
      hoveredClimber = null;
      hoveredStone = null;
      hoveredIsland = null;
      if (lastHasHover) {
        lastHasHover = false;
        canvas.style.cursor = 'default';
      }
      updateTooltipDom(null, null, 0, 0);
    };

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const { climber, stone, galaxy } = pickAt(mx, my);
      if (climber) {
        if (climber.climber.telegramUrl) {
          window.open(climber.climber.telegramUrl, '_blank', 'noopener,noreferrer');
        } else if (climber.climber.toastText) {
          callbacksRef.current.onInfoToast?.(climber.climber.toastText);
        }
      } else if (stone?.element.chainId) {
        callbacksRef.current.onOpenChain(stone.element.chainId);
      } else if (galaxy) {
        callbacksRef.current.onSelectGalaxy(galaxy.id);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries.some((entry) => entry.isIntersecting);
        if (inViewport) ensureLoop();
      },
      { threshold: 0.01 },
    );
    io.observe(canvas);

    const handleVisibility = () => {
      pageVisible = document.visibilityState !== 'hidden';
      if (pageVisible) ensureLoop();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    resize();
    ensureLoop();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => resize());
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseleave', handleMouseLeave);
    canvas.addEventListener('click', handleClick);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseleave', handleMouseLeave);
      canvas.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <div className="galaxy-stage">
      <canvas ref={canvasRef} className="galaxy-canvas" />
      <div ref={tooltipElRef} className="galaxy-tooltip-pill" style={{ display: 'none' }} />
    </div>
  );
};
