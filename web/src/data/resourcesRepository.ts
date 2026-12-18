import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { ResourceInput, ResourceItem } from '../types/models';

function toMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribeResources(
  onData: (items: ResourceItem[]) => void,
  onError?: (err: string) => void,
): () => void {
  if (!db) {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, 'resources'),
    (snap) => {
      const list: ResourceItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : '',
          description: typeof data.description === 'string' ? data.description : '',
          url: typeof data.url === 'string' ? data.url : '',
          category: typeof data.category === 'string' ? data.category : 'Другое',
          order:
            typeof data.order === 'number' && Number.isFinite(data.order)
              ? Math.max(0, Math.trunc(data.order))
              : 0,
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      });
      list.sort((a, b) => a.order - b.order || b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      onError?.(err.message || 'Не удалось загрузить ресурсы');
    },
  );
}

function normalizeInput(input: ResourceInput): ResourceInput {
  return {
    title: input.title.trim().slice(0, 160),
    description: input.description.trim().slice(0, 1000),
    url: input.url.trim().slice(0, 1000),
    category: (input.category.trim() || 'Другое').slice(0, 60),
    order: Math.max(0, Math.min(100000, Math.trunc(input.order || 0))),
  };
}

export const HIDDEN_RESOURCE_CATEGORY = '__hidden__';

export async function createResource(input: ResourceInput): Promise<void> {
  if (!db) throw new Error('Firebase не настроен');
  const clean = normalizeInput(input);
  await addDoc(collection(db, 'resources'), {
    ...clean,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function saveResourceById(id: string, input: ResourceInput): Promise<void> {
  if (!db) throw new Error('Firebase не настроен');
  const clean = normalizeInput(input);
  await setDoc(doc(db, 'resources', id), {
    ...clean,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function hideBuiltInResource(id: string): Promise<void> {
  if (!db) throw new Error('Firebase не настроен');
  await setDoc(doc(db, 'resources', id), {
    title: '[deleted]',
    description: '',
    url: '',
    category: HIDDEN_RESOURCE_CATEGORY,
    order: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateResource(id: string, input: ResourceInput): Promise<void> {
  if (!db) throw new Error('Firebase не настроен');
  const clean = normalizeInput(input);
  await updateDoc(doc(db, 'resources', id), {
    ...clean,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteResource(id: string): Promise<void> {
  if (!db) throw new Error('Firebase не настроен');
  await deleteDoc(doc(db, 'resources', id));
}
