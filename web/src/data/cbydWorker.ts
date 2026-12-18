import { XzReadableStream } from 'xz-decompress';

const GRAY4_ALPHA = [255, 170, 85, 0];
const PREVIEW_PAD = 6;

interface RawImageRecord {
  mode: number;
  width: number;
  height: number;
  offset: number;
  length: number;
}

interface TreeStepJson {
  target?: number;
}

interface TreeJson {
  start?: number;
  steps?: TreeStepJson[];
}

type WorkerRequest =
  | { id: number; type: 'decompress'; payload: ArrayBuffer }
  | { id: number; type: 'preview'; payload: ArrayBuffer };

const workerScope = self as unknown as {
  onmessage: ((ev: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (msg: unknown, transfer?: Transferable[]) => void;
};

async function decompressXz(payload: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(payload.byteLength);
  copy.set(payload);
  const inputStream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(copy);
      controller.close();
    },
  });

  const decompressedStream = new XzReadableStream(inputStream);
  const reader = decompressedStream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      chunks.push(value);
      total += value.byteLength;
    }
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function parseRecords(raw: Uint8Array, startPos: number): RawImageRecord[] {
  const records: RawImageRecord[] = [];
  let pos = startPos;
  while (pos + 9 <= raw.length) {
    const mode = raw[pos];
    const w = raw[pos + 1] | (raw[pos + 2] << 8);
    const h = raw[pos + 3] | (raw[pos + 4] << 8);
    const dlen =
      (raw[pos + 5] |
        (raw[pos + 6] << 8) |
        (raw[pos + 7] << 16) |
        (raw[pos + 8] << 24)) >>>
      0;
    pos += 9;
    if (pos + dlen > raw.length) break;
    records.push({ mode, width: w, height: h, offset: pos, length: dlen });
    pos += dlen;
  }
  return records;
}

function decodeGray4Cropped(
  raw: Uint8Array,
  rec: RawImageRecord,
): { width: number; height: number; rgba: ArrayBuffer } | null {
  const w = rec.width;
  const h = rec.height;
  if (w <= 0 || h <= 0) return null;

  const fullAlpha = new Uint8Array(w * h);
  const stride = (w + 3) >> 2;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  let srcRow = rec.offset;
  for (let y = 0; y < h; y++) {
    let x = 0;
    let s = srcRow;
    const rowBase = y * w;
    while (x < w) {
      const b = raw[s++];

      const a0 = GRAY4_ALPHA[(b >> 6) & 0x03];
      fullAlpha[rowBase + x] = a0;
      if (a0 > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }

      if (x + 1 < w) {
        const x1 = x + 1;
        const a1 = GRAY4_ALPHA[(b >> 4) & 0x03];
        fullAlpha[rowBase + x1] = a1;
        if (a1 > 8) {
          if (x1 < minX) minX = x1;
          if (x1 > maxX) maxX = x1;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      if (x + 2 < w) {
        const x2 = x + 2;
        const a2 = GRAY4_ALPHA[(b >> 2) & 0x03];
        fullAlpha[rowBase + x2] = a2;
        if (a2 > 8) {
          if (x2 < minX) minX = x2;
          if (x2 > maxX) maxX = x2;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      if (x + 3 < w) {
        const x3 = x + 3;
        const a3 = GRAY4_ALPHA[b & 0x03];
        fullAlpha[rowBase + x3] = a3;
        if (a3 > 8) {
          if (x3 < minX) minX = x3;
          if (x3 > maxX) maxX = x3;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      x += 4;
    }
    srcRow += stride;
  }

  if (maxX < minX || maxY < minY) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const outW = cropW + PREVIEW_PAD * 2;
  const outH = cropH + PREVIEW_PAD * 2;
  const rgba = new Uint8ClampedArray(outW * outH * 4);

  for (let cy = 0; cy < cropH; cy++) {
    const srcOff = (minY + cy) * w + minX;
    let dstOff = ((cy + PREVIEW_PAD) * outW + PREVIEW_PAD) * 4 + 3;
    for (let cx = 0; cx < cropW; cx++) {
      rgba[dstOff] = fullAlpha[srcOff + cx];
      dstOff += 4;
    }
  }

  return { width: outW, height: outH, rgba: rgba.buffer };
}

workerScope.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  try {
    const raw = await decompressXz(new Uint8Array(req.payload));
    if (req.type === 'decompress') {
      const out = new Uint8Array(raw.byteLength);
      out.set(raw);
      workerScope.postMessage({ id: req.id, ok: true, kind: 'raw', raw: out.buffer }, [out.buffer]);
      return;
    }

    if (raw.length < 4) {
      workerScope.postMessage({ id: req.id, ok: true, kind: 'empty' });
      return;
    }

    const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    const treeLen = view.getInt32(0, true);
    if (treeLen <= 0 || 4 + treeLen > raw.length) {
      workerScope.postMessage({ id: req.id, ok: true, kind: 'empty' });
      return;
    }

    const treeStr = new TextDecoder('utf-8').decode(raw.subarray(4, 4 + treeLen));
    const tree: TreeJson = JSON.parse(treeStr);
    const stepsJson = Array.isArray(tree.steps) ? tree.steps : [];
    let targetIdx =
      stepsJson.length > 0 && typeof stepsJson[stepsJson.length - 1].target === 'number'
        ? (stepsJson[stepsJson.length - 1].target as number)
        : typeof tree.start === 'number'
          ? tree.start
          : -1;

    if (targetIdx < 0 && typeof tree.start === 'number') {
      targetIdx = tree.start;
    }
    if (targetIdx < 0) {
      workerScope.postMessage({ id: req.id, ok: true, kind: 'empty' });
      return;
    }

    const records = parseRecords(raw, 4 + treeLen);
    if (targetIdx >= records.length) {
      workerScope.postMessage({ id: req.id, ok: true, kind: 'empty' });
      return;
    }

    const rec = records[targetIdx];
    if (rec.mode === 0) {
      const decoded = decodeGray4Cropped(raw, rec);
      if (!decoded) {
        workerScope.postMessage({ id: req.id, ok: true, kind: 'empty' });
        return;
      }
      workerScope.postMessage(
        {
          id: req.id,
          ok: true,
          kind: 'rgba',
          width: decoded.width,
          height: decoded.height,
          rgba: decoded.rgba,
        },
        [decoded.rgba],
      );
      return;
    }

    const slice = raw.subarray(rec.offset, rec.offset + rec.length);
    const copy = new Uint8Array(slice.byteLength);
    copy.set(slice);
    workerScope.postMessage(
      {
        id: req.id,
        ok: true,
        kind: 'encoded',
        width: rec.width,
        height: rec.height,
        bytes: copy.buffer,
      },
      [copy.buffer],
    );
  } catch (err) {
    workerScope.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
