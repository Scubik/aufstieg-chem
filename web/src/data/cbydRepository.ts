import type { CatalogItem, CatalogManifest, ChemBitmap, SequenceModel } from '../types/models';
import { scaleChemBitmap, unpackSequence, unpackTargetPreview } from './cbydDecoder';
import { getCachedPreviewFromDb, savePreviewToDb } from './previewCacheDb';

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

export interface PreviewLoadOptions {
  signal?: AbortSignal;
  priority?: 'high' | 'normal';
}

interface PreviewQueueEntry {
  run: () => void;
  cancel: () => void;
  priority: 'high' | 'normal';
}

class CbydRepository {
  private manifest: CatalogManifest | null = null;
  private items: CatalogItem[] = [];
  private itemsByPath = new Map<string, CatalogItem>();

  private blobCache = new LruCache<string, Uint8Array>(48);
  private sequenceCache = new LruCache<string, SequenceModel>(16);
  private previewCache = new LruCache<string, ChemBitmap>(400);

  private inflightBlobs = new Map<string, Promise<Uint8Array | null>>();
  private inflightPreviews = new Map<string, Promise<ChemBitmap | null>>();

  // Limit concurrent Range requests + worker decodes while prioritizing visible/high-priority cards
  private activePreviewCount = 0;
  private previewQueue: PreviewQueueEntry[] = [];
  private readonly maxPreviewConcurrency = 6;

  async loadCatalog(): Promise<CatalogItem[]> {
    if (this.items.length > 0) return this.items;

    const resp = await fetch('./data/catalog.json?v=2', { cache: 'no-cache' });
    if (!resp.ok) {
      throw new Error(`Не удалось загрузить каталог (${resp.status})`);
    }
    const manifest: CatalogManifest = await resp.json();
    this.manifest = manifest;

    this.items = manifest.items.map((raw) => {
      const displayTitle = raw.n.trim() ? raw.n : raw.f;
      const yearInt = parseInt(raw.y, 10) || 0;
      return {
        path: raw.p,
        full: raw.f,
        name: raw.n,
        author: raw.a,
        year: raw.y,
        drug: raw.d,
        chunkIndex: raw.c,
        offset: raw.o,
        length: raw.l,
        isDrug: raw.d.trim().length > 0,
        yearInt,
        stepCount: raw.s,
        displayTitle,
        searchBlob: `${raw.f} ${raw.n} ${raw.a} ${raw.y} ${raw.d}`.toLowerCase(),
      };
    });

    this.itemsByPath.clear();
    for (const item of this.items) {
      this.itemsByPath.set(item.path, item);
    }

    return this.items;
  }

  getItem(path: string): CatalogItem | undefined {
    return this.itemsByPath.get(path);
  }

  getCachedPreview(path: string): ChemBitmap | undefined {
    return this.previewCache.get(path);
  }

  getCachedSequence(path: string): SequenceModel | undefined {
    return this.sequenceCache.get(path);
  }

  async prefetchSequence(path: string): Promise<boolean> {
    if (this.sequenceCache.get(path)) return true;
    try {
      const seq = await this.loadSequence(path);
      return Boolean(seq);
    } catch {
      return false;
    }
  }

  private async fetchBlob(item: CatalogItem): Promise<Uint8Array | null> {
    const cached = this.blobCache.get(item.path);
    if (cached) return cached;

    if (item.chunkIndex < 0 || item.length <= 0 || !this.manifest) {
      return null;
    }

    const inflight = this.inflightBlobs.get(item.path);
    if (inflight) return inflight;

    const chunkName = this.manifest.chunks[item.chunkIndex];
    if (!chunkName) return null;

    const start = item.offset;
    const end = item.offset + item.length - 1;

    const promise = (async () => {
      const resp = await fetch(`./data/${chunkName}`, {
        headers: { Range: `bytes=${start}-${end}` },
      });

      if (resp.status === 206) {
        const buf = await resp.arrayBuffer();
        const bytes = new Uint8Array(buf);
        this.blobCache.set(item.path, bytes);
        return bytes;
      }

      if (resp.status === 200) {
        // Fallback if a dev proxy ignores Range and returns the whole chunk
        const fullBuf = await resp.arrayBuffer();
        if (start < 0 || item.length < 0 || start + item.length > fullBuf.byteLength) {
          throw new Error('Некорректный ответ сервера при загрузке данных синтеза');
        }
        const slice = new Uint8Array(fullBuf, start, item.length);
        const copy = new Uint8Array(slice.byteLength);
        copy.set(slice);
        this.blobCache.set(item.path, copy);
        return copy;
      }

      throw new Error(`HTTP ${resp.status} при загрузке данных синтеза`);
    })();

    this.inflightBlobs.set(item.path, promise);
    try {
      return await promise;
    } finally {
      this.inflightBlobs.delete(item.path);
    }
  }

  async loadSequence(path: string): Promise<SequenceModel | null> {
    const cached = this.sequenceCache.get(path);
    if (cached) return cached;

    const item = this.itemsByPath.get(path);
    if (!item) return null;

    const blob = await this.fetchBlob(item);
    if (!blob) return null;

    const seq = await unpackSequence(blob);
    this.sequenceCache.set(path, seq);

    // Derive and cache the card preview from the already-decoded sequence
    if (!this.previewCache.get(path)) {
      const target =
        seq.steps.length > 0 ? seq.steps[seq.steps.length - 1].product : seq.start;
      if (target) {
        const thumb = scaleChemBitmap(target, 220);
        this.previewCache.set(path, thumb);
        savePreviewToDb(path, thumb);
      }
    }

    return seq;
  }

  private acquirePreviewSlot(
    priority: 'high' | 'normal',
    signal?: AbortSignal,
  ): Promise<boolean> {
    if (signal?.aborted) return Promise.resolve(false);

    if (this.activePreviewCount < this.maxPreviewConcurrency) {
      this.activePreviewCount++;
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      let settled = false;
      const cleanupAbort = () => {
        if (signal) signal.removeEventListener('abort', onAbort);
      };

      const entry: PreviewQueueEntry = {
        priority,
        run: () => {
          if (settled) return;
          settled = true;
          cleanupAbort();
          this.activePreviewCount++;
          resolve(true);
        },
        cancel: () => {
          if (settled) return;
          settled = true;
          cleanupAbort();
          resolve(false);
        },
      };

      const onAbort = () => {
        const idx = this.previewQueue.indexOf(entry);
        if (idx !== -1) {
          this.previewQueue.splice(idx, 1);
        }
        entry.cancel();
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      if (priority === 'high') {
        this.previewQueue.unshift(entry);
      } else {
        // LIFO for normal cards so newly scrolled-into-view cards load before older off-screen ones
        const firstNormalIdx = this.previewQueue.findIndex((e) => e.priority !== 'high');
        if (firstNormalIdx === -1) {
          this.previewQueue.push(entry);
        } else {
          this.previewQueue.splice(firstNormalIdx, 0, entry);
        }
      }
    });
  }

  private releasePreviewSlot(): void {
    this.activePreviewCount = Math.max(0, this.activePreviewCount - 1);
    const next = this.previewQueue.shift();
    if (next) next.run();
  }

  async loadTargetPreview(
    path: string,
    options?: PreviewLoadOptions,
  ): Promise<ChemBitmap | null> {
    const cached = this.previewCache.get(path);
    if (cached) return cached;

    if (options?.signal?.aborted) return null;

    // Persistent IndexedDB cache check (instant, no Range request or XZ decode)
    const dbCached = await getCachedPreviewFromDb(path);
    if (dbCached) {
      this.previewCache.set(path, dbCached);
      return dbCached;
    }

    if (options?.signal?.aborted) return null;

    const inflight = this.inflightPreviews.get(path);
    if (inflight) return inflight;

    const item = this.itemsByPath.get(path);
    if (!item || item.chunkIndex < 0) return null;

    const priority = options?.priority ?? 'normal';
    const promise = (async () => {
      const acquired = await this.acquirePreviewSlot(priority);
      if (!acquired) return null;
      try {
        const again = this.previewCache.get(path);
        if (again) return again;

        const blob = await this.fetchBlob(item);
        if (!blob) return null;

        const preview = await unpackTargetPreview(blob, 220);
        if (preview) {
          this.previewCache.set(path, preview);
          savePreviewToDb(path, preview);
        }
        return preview;
      } catch {
        return null;
      } finally {
        this.releasePreviewSlot();
      }
    })();

    this.inflightPreviews.set(path, promise);
    promise.finally(() => {
      this.inflightPreviews.delete(path);
    });
    if (options?.signal) {
      const sig = options.signal;
      if (sig.aborted) return null;
      return new Promise<ChemBitmap | null>((resolve) => {
        const onAbort = () => resolve(null);
        sig.addEventListener('abort', onAbort, { once: true });
        promise.then(
          (val) => {
            sig.removeEventListener('abort', onAbort);
            resolve(val);
          },
          () => {
            sig.removeEventListener('abort', onAbort);
            resolve(null);
          },
        );
      });
    }
    return promise;
  }
}

export const repository = new CbydRepository();
