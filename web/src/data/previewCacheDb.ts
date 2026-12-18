import type { ChemBitmap } from '../types/models';

const DB_NAME = 'aufstieg_previews_v1';
const STORE_NAME = 'previews';
const DB_VERSION = 1;
const MAX_STORED_ENTRIES = 1500;

interface StoredPreviewRecord {
  path: string;
  blob: Blob;
  width: number;
  height: number;
  isColored: boolean;
  ts: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
let writesSincePrune = 0;
let dummyCanvas: HTMLCanvasElement | null = null;

function getDummyCanvas(): HTMLCanvasElement {
  if (!dummyCanvas) {
    dummyCanvas = document.createElement('canvas');
    dummyCanvas.width = 1;
    dummyCanvas.height = 1;
  }
  return dummyCanvas;
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'path' });
          store.createIndex('ts', 'ts', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function getCachedPreviewFromDb(path: string): Promise<ChemBitmap | null> {
  try {
    const db = await openDb();
    if (!db) return null;

    const record = await new Promise<StoredPreviewRecord | undefined>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(path);
        req.onsuccess = () => resolve(req.result as StoredPreviewRecord | undefined);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });

    if (!record || !record.blob) return null;

    return {
      canvas: getDummyCanvas(),
      width: record.width,
      height: record.height,
      isColored: record.isColored,
      dataUrl: URL.createObjectURL(record.blob),
    };
  } catch {
    return null;
  }
}

async function pruneOldEntries(db: IDBDatabase): Promise<void> {
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const countReq = store.count();
    countReq.onsuccess = () => {
      const total = countReq.result;
      if (total <= MAX_STORED_ENTRIES) return;
      let toDelete = total - MAX_STORED_ENTRIES + 150;
      const idx = store.index('ts');
      const cursorReq = idx.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor || toDelete <= 0) return;
        cursor.delete();
        toDelete--;
        cursor.continue();
      };
    };
  } catch {
    // Ignore pruning failures
  }
}

export function savePreviewToDb(path: string, chem: ChemBitmap): void {
  if (!chem.canvas || chem.canvas.width <= 1 || chem.canvas.height <= 1) return;

  chem.canvas.toBlob(
    (blob) => {
      if (!blob) return;
      if (!chem.dataUrl) {
        chem.dataUrl = URL.createObjectURL(blob);
      }

      openDb().then((db) => {
        if (!db) return;
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const rec: StoredPreviewRecord = {
            path,
            blob,
            width: chem.width,
            height: chem.height,
            isColored: chem.isColored,
            ts: Date.now(),
          };
          store.put(rec);
          writesSincePrune++;
          if (writesSincePrune >= 80) {
            writesSincePrune = 0;
            pruneOldEntries(db);
          }
        } catch {
          // Ignore IDB write errors
        }
      });
    },
    'image/png',
  );
}
