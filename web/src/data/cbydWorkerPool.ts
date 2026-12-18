export type WorkerPreviewResult =
  | { kind: 'rgba'; width: number; height: number; rgba: Uint8ClampedArray }
  | { kind: 'encoded'; width: number; height: number; bytes: Uint8Array }
  | { kind: 'empty' };

type WorkerResponse =
  | { id: number; ok: true; kind: 'raw'; raw: ArrayBuffer }
  | { id: number; ok: true; kind: 'empty' }
  | { id: number; ok: true; kind: 'rgba'; width: number; height: number; rgba: ArrayBuffer }
  | { id: number; ok: true; kind: 'encoded'; width: number; height: number; bytes: ArrayBuffer }
  | { id: number; ok: false; error: string };

interface WorkerSlot {
  worker: Worker;
  active: number;
}

interface PendingJob {
  slot: WorkerSlot;
  resolve: (res: WorkerResponse) => void;
  reject: (err: Error) => void;
}

const pool: WorkerSlot[] = [];
const pending = new Map<number, PendingJob>();
let nextId = 1;
let workersUnavailable = false;
let poolInitialized = false;

function initPool(): void {
  if (poolInitialized || workersUnavailable) return;
  poolInitialized = true;
  if (typeof Worker === 'undefined') {
    workersUnavailable = true;
    return;
  }

  const count = Math.min(
    4,
    Math.max(2, Math.floor((typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4) / 2)),
  );

  try {
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL('./cbydWorker.ts', import.meta.url), { type: 'module' });
      const slot: WorkerSlot = { worker, active: 0 };

      worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
        const msg = ev.data;
        const job = pending.get(msg.id);
        if (!job) return;
        pending.delete(msg.id);
        job.slot.active = Math.max(0, job.slot.active - 1);
        if (msg.ok) {
          job.resolve(msg);
        } else {
          job.reject(new Error(msg.error || 'Worker decode failed'));
        }
      };

      worker.onerror = () => {
        // Fail any pending jobs on this broken slot
        for (const [id, job] of pending.entries()) {
          if (job.slot === slot) {
            pending.delete(id);
            job.reject(new Error('Worker error'));
          }
        }
        slot.active = 0;
      };

      pool.push(slot);
    }
  } catch {
    workersUnavailable = true;
    pool.length = 0;
  }
}

function pickLeastBusySlot(): WorkerSlot | null {
  initPool();
  if (workersUnavailable || pool.length === 0) return null;
  let best = pool[0];
  for (let i = 1; i < pool.length; i++) {
    if (pool[i].active < best.active) {
      best = pool[i];
    }
  }
  return best;
}

function runWorkerJob(
  type: 'decompress' | 'preview',
  payload: Uint8Array,
): Promise<WorkerResponse | null> {
  const slot = pickLeastBusySlot();
  if (!slot) return Promise.resolve(null);

  const id = nextId++;
  const copy = new Uint8Array(payload.byteLength);
  copy.set(payload);
  slot.active++;

  return new Promise<WorkerResponse>((resolve, reject) => {
    pending.set(id, { slot, resolve, reject });
    slot.worker.postMessage({ id, type, payload: copy.buffer }, [copy.buffer]);
  });
}

export async function decompressInWorker(payload: Uint8Array): Promise<Uint8Array | null> {
  try {
    const res = await runWorkerJob('decompress', payload);
    if (!res || !res.ok || res.kind !== 'raw') return null;
    return new Uint8Array(res.raw);
  } catch {
    return null;
  }
}

export async function decodePreviewInWorker(
  payload: Uint8Array,
): Promise<WorkerPreviewResult | null> {
  try {
    const res = await runWorkerJob('preview', payload);
    if (!res || !res.ok) return null;
    if (res.kind === 'empty') return { kind: 'empty' };
    if (res.kind === 'rgba') {
      return {
        kind: 'rgba',
        width: res.width,
        height: res.height,
        rgba: new Uint8ClampedArray(res.rgba),
      };
    }
    if (res.kind === 'encoded') {
      return {
        kind: 'encoded',
        width: res.width,
        height: res.height,
        bytes: new Uint8Array(res.bytes),
      };
    }
    return null;
  } catch {
    return null;
  }
}
