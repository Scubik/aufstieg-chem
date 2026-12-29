import { doc, runTransaction, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';

export type Plan = 'Pro' | 'Pro+';
export const supportPlans = [
  { name: 'Aufstieg Pro', monthly: 99, halfYear: 500, annual: 1000 },
  { name: 'Aufstieg Pro+', monthly: 199, halfYear: 1000, annual: 2000 },
] as const;
export type Membership = {
  plan: Plan | null;
  expires: Timestamp | null;
  supporter: boolean;
  updatedAt: Timestamp;
};
export type Grant = 'Поддержал' | Plan | 'Снять статус';

export function activeLabel(record: Membership | null, now: number) {
  if (record?.plan && record.expires && record.expires.toMillis() > now) return record.plan;
  return record?.supporter ? 'Поддержал' : null;
}

// Clamp renewals on the 29th–31st to the last day of the target month.
export function addMonths(ms: number, months: number) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months + 1, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()));
  return d.getTime();
}

export async function confirmMembership(uid: string, previous: Membership | null, grant: Grant, months: 1 | 6 | 12) {
  if (!db) throw new Error('Firebase недоступен');
  const ref = doc(db, 'memberships', uid);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    const current = snapshot.exists() ? snapshot.data() as Membership : null;
    if (current ? !previous || !current.updatedAt.isEqual(previous.updatedAt) : previous) {
      throw new Error('changed');
    }
    if (grant === 'Снять статус') {
      tx.delete(ref);
      return;
    }
    const donation = grant === 'Поддержал';
    const start = Math.max(Date.now(), current?.plan === grant ? current.expires?.toMillis() ?? 0 : 0);
    tx.set(ref, {
      supporter: donation || !!current?.supporter,
      plan: donation ? current?.plan ?? null : grant,
      expires: donation ? current?.expires ?? null : Timestamp.fromMillis(addMonths(start, months)),
      updatedAt: serverTimestamp(),
    });
  });
}
