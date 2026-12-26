import type { SvgMoleculeTuple } from '../types/models';
import { decompressXz } from './cbydDecoder';
import { decompressInWorker } from './cbydWorkerPool';

interface SvgCatalogManifest {
  version: number;
  chunks: string[];
  chunkSizes: number[];
  /** path -> [chunkIndex, byteOffset, byteLength, targetRecIdx] */
  items: Record<string, [number, number, number, number]>;
}

class LruCache<K, V> {
  private map = new Map<K, V>();
  constructor(private readonly maxSize: number) {}

  get(key: K): V | undefined {
    const val = this.map.get(key);
    if (val === undefined) return undefined;
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }

  set(key: K, val: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, val);
    if (this.map.size > this.maxSize) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }
}

interface QueueEntry {
  run: () => void;
  cancel: () => void;
}

class SvgRepository {
  private manifest: SvgCatalogManifest | null = null;
  private manifestPromise: Promise<SvgCatalogManifest | null> | null = null;
  private synthesisCache = new LruCache<string, Record<number, SvgMoleculeTuple>>(48);
  private targetCache = new LruCache<string, SvgMoleculeTuple>(500);
  private inflight = new Map<string, Promise<Record<number, SvgMoleculeTuple> | null>>();

  private activeCount = 0;
  private readonly maxConcurrency = 8;
  private queue: QueueEntry[] = [];

  async ensureManifest(): Promise<SvgCatalogManifest | null> {
    if (this.manifest) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestPromise = fetch('./data/svg_catalog.json', { cache: 'no-cache' })
      .then(async (resp) => {
        if (!resp.ok) return null;
        const data = (await resp.json()) as SvgCatalogManifest;
        this.manifest = data;
        return data;
      })
      .catch(() => null);
    return this.manifestPromise;
  }

  getCachedSynthesisSvgs(path: string): Record<number, SvgMoleculeTuple> | undefined {
    return this.synthesisCache.get(path);
  }

  getCachedTargetSvg(path: string): SvgMoleculeTuple | undefined {
    return this.targetCache.get(path);
  }

  async loadSynthesisSvgs(path: string): Promise<Record<number, SvgMoleculeTuple> | null> {
    const cached = this.synthesisCache.get(path);
    if (cached) return cached;

    const inflight = this.inflight.get(path);
    if (inflight) return inflight;

    const promise = (async (): Promise<Record<number, SvgMoleculeTuple> | null> => {
      const manifest = await this.ensureManifest();
      if (!manifest) return null;
      const entry = manifest.items[path];
      if (!entry) return null;
      const [chunkIdx, offset, length, targetRecIdx] = entry;
      const chunkName = manifest.chunks[chunkIdx];
      if (!chunkName || length <= 0) return null;

      const resp = await fetch(`./data/${chunkName}`, {
        headers: { Range: `bytes=${offset}-${offset + length - 1}` },
      });

      let compressed: Uint8Array;
      if (resp.status === 206) {
        compressed = new Uint8Array(await resp.arrayBuffer());
      } else if (resp.status === 200) {
        const full = await resp.arrayBuffer();
        if (offset < 0 || offset + length > full.byteLength) return null;
        const slice = new Uint8Array(full, offset, length);
        compressed = new Uint8Array(slice.byteLength);
        compressed.set(slice);
      } else {
        return null;
      }

      const raw = (await decompressInWorker(compressed)) ?? (await decompressXz(compressed));
      const text = new TextDecoder('utf-8').decode(raw);
      const parsed = JSON.parse(text) as Record<string, SvgMoleculeTuple>;
      const map: Record<number, SvgMoleculeTuple> = {};
      for (const [k, v] of Object.entries(parsed)) {
        map[Number(k)] = v;
      }
      this.synthesisCache.set(path, map);
      if (targetRecIdx >= 0 && map[targetRecIdx]) {
        this.targetCache.set(path, map[targetRecIdx]);
      }
      return map;
    })().catch(() => null);

    this.inflight.set(path, promise);
    try {
      return await promise;
    } finally {
      this.inflight.delete(path);
    }
  }

  private acquireSlot(signal?: AbortSignal): Promise<boolean> {
    if (signal?.aborted) return Promise.resolve(false);
    if (this.activeCount < this.maxConcurrency) {
      this.activeCount++;
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      let settled = false;
      const onAbort = () => {
        const idx = this.queue.indexOf(entry);
        if (idx !== -1) this.queue.splice(idx, 1);
        entry.cancel();
      };
      const entry: QueueEntry = {
        run: () => {
          if (settled) return;
          settled = true;
          signal?.removeEventListener('abort', onAbort);
          this.activeCount++;
          resolve(true);
        },
        cancel: () => {
          if (settled) return;
          settled = true;
          signal?.removeEventListener('abort', onAbort);
          resolve(false);
        },
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      // LIFO so newly scrolled cards render first
      this.queue.unshift(entry);
    });
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
    while (this.activeCount < this.maxConcurrency && this.queue.length > 0) {
      const next = this.queue.shift();
      next?.run();
    }
  }

  async loadTargetSvg(
    path: string,
    options?: { signal?: AbortSignal },
  ): Promise<SvgMoleculeTuple | null> {
    const cached = this.targetCache.get(path);
    if (cached) return cached;

    const acquired = await this.acquireSlot(options?.signal);
    if (!acquired) return null;
    try {
      const map = await this.loadSynthesisSvgs(path);
      if (!map) return null;
      const entry = this.manifest?.items[path];
      if (!entry) return null;
      const target = map[entry[3]] ?? null;
      if (target) this.targetCache.set(path, target);
      return target;
    } finally {
      this.releaseSlot();
    }
  }
}

export const svgRepository = new SvgRepository();
