export interface RandomPrefetchOptions<T> {
  getId: (item: T) => string;
  isCached: (item: T) => boolean;
  prefetch: (item: T) => Promise<boolean>;
  bufferSize: number;
  concurrency?: number;
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export class RandomPrefetchQueue<T> {
  private readonly getId: (item: T) => string;
  private readonly isCached: (item: T) => boolean;
  private readonly prefetch: (item: T) => Promise<boolean>;
  private readonly bufferSize: number;
  private readonly concurrency: number;

  private deck: T[] = [];
  private ready: T[] = [];
  private inFlightIds = new Set<string>();
  private activeCount = 0;
  private allPool: T[] = [];
  private completedIds: Set<string> = new Set();
  private disposed = false;

  constructor(options: RandomPrefetchOptions<T>) {
    this.getId = options.getId;
    this.isCached = options.isCached;
    this.prefetch = options.prefetch;
    this.bufferSize = Math.max(1, options.bufferSize);
    this.concurrency = Math.max(1, options.concurrency ?? 2);
  }

  configure(pool: T[], completed: Set<string>): void {
    this.disposed = false;
    this.allPool = pool;
    this.completedIds = completed;
    if (this.deck.length === 0 && pool.length > 0) {
      this.rebuildDeck();
    }
    this.scheduleRefill();
  }

  dispose(): void {
    this.disposed = true;
  }

  private rebuildDeck(): void {
    const uncompleted: T[] = [];
    const done: T[] = [];
    for (const item of this.allPool) {
      if (this.completedIds.has(this.getId(item))) {
        done.push(item);
      } else {
        uncompleted.push(item);
      }
    }
    shuffleInPlace(uncompleted);
    shuffleInPlace(done);
    this.deck = [...uncompleted, ...done];
  }

  private takeNextCandidate(): T | null {
    if (this.allPool.length === 0) return null;

    const readyIds = new Set(this.ready.map((it) => this.getId(it)));
    let attempts = 0;
    const maxAttempts = this.allPool.length + 2;

    while (attempts < maxAttempts) {
      attempts++;
      if (this.deck.length === 0) {
        this.rebuildDeck();
        if (this.deck.length === 0) return null;
      }
      const candidate = this.deck.shift()!;
      const id = this.getId(candidate);
      if (readyIds.has(id) || this.inFlightIds.has(id)) {
        continue;
      }
      return candidate;
    }

    return null;
  }

  private scheduleRefill(): void {
    if (this.disposed || this.allPool.length === 0) return;

    const targetBuffer = Math.min(this.bufferSize, this.allPool.length);

    while (
      this.ready.length + this.inFlightIds.size < targetBuffer &&
      this.activeCount < this.concurrency
    ) {
      const candidate = this.takeNextCandidate();
      if (!candidate) break;

      const id = this.getId(candidate);
      if (this.isCached(candidate)) {
        this.ready.push(candidate);
        continue;
      }

      this.inFlightIds.add(id);
      this.activeCount++;

      this.prefetch(candidate)
        .then((ok) => {
          if (ok && !this.disposed) {
            if (!this.ready.some((it) => this.getId(it) === id)) {
              this.ready.push(candidate);
            }
          }
        })
        .catch(() => {
          // Ignore background prefetch errors
        })
        .finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this.inFlightIds.delete(id);
          if (!this.disposed) {
            this.scheduleRefill();
          }
        });
    }
  }

  popNext(pool: T[], completed: Set<string>): T | null {
    this.completedIds = completed;
    if (pool.length === 0) return null;

    const allowedIds = new Set(pool.map((it) => this.getId(it)));

    // 1. Prefer an already-prefetched uncompleted item from the ready buffer
    let readyIdx = this.ready.findIndex((it) => {
      const id = this.getId(it);
      return allowedIds.has(id) && !completed.has(id);
    });
    if (readyIdx === -1) {
      readyIdx = this.ready.findIndex((it) => allowedIds.has(this.getId(it)));
    }

    if (readyIdx !== -1) {
      const [picked] = this.ready.splice(readyIdx, 1);
      this.scheduleRefill();
      return picked;
    }

    // 2. Fallback: take matching item from the shuffled deck (preferring uncompleted)
    if (this.deck.length === 0 && this.allPool.length > 0) {
      this.rebuildDeck();
    }

    let deckIdx = this.deck.findIndex((it) => {
      const id = this.getId(it);
      return allowedIds.has(id) && !completed.has(id);
    });
    if (deckIdx === -1) {
      deckIdx = this.deck.findIndex((it) => allowedIds.has(this.getId(it)));
    }

    if (deckIdx !== -1) {
      const [picked] = this.deck.splice(deckIdx, 1);
      this.scheduleRefill();
      return picked;
    }

    // 3. Final fallback: random item from the passed pool
    const uncompletedPool = pool.filter((it) => !completed.has(this.getId(it)));
    const source = uncompletedPool.length > 0 ? uncompletedPool : pool;
    const picked = source[Math.floor(Math.random() * source.length)];
    this.scheduleRefill();
    return picked;
  }
}
