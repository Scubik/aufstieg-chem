export type ModelCode = 'mp' | 'sg' | 'ms' | 'id';

/** [smiles, formula, hasStar (0|1)] */
export type ModelPredictionTuple = [string, string, number];

export type SlotModelsMap = Partial<Record<ModelCode, ModelPredictionTuple>>;

/** slotKey: 's' for starting material, '0','1',... for step product */
export type SynthesisOcsrSlots = Record<string, SlotModelsMap>;

type ShardData = Record<string, SynthesisOcsrSlots>;

const NUM_SHARDS = 32;
const shardCache = new Map<number, Promise<ShardData>>();

export const MODEL_LABELS: Array<{ code: ModelCode; name: string; badge: string }> = [
  { code: 'mp', name: 'MolParser-V2', badge: 'MP-V2' },
  { code: 'sg', name: 'MolSight', badge: 'MolSight' },
  { code: 'ms', name: 'MolScribe', badge: 'MS' },
  { code: 'id', name: 'IDEA-OCSR', badge: 'IDEA' },
];

export function computeShardId(path: string): number {
  const bytes = new TextEncoder().encode(path);
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % NUM_SHARDS;
}

export function loadSynthesisOcsr(path: string): Promise<SynthesisOcsrSlots | null> {
  const id = computeShardId(path);
  let prom = shardCache.get(id);
  if (!prom) {
    const file = `/data/ocsr_4m/${String(id).padStart(2, '0')}.json`;
    prom = fetch(file)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
    shardCache.set(id, prom);
  }
  return prom.then((data) => data[path] ?? null);
}
