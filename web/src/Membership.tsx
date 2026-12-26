import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Heart } from 'lucide-react';
import { auth, db } from './firebase';
import { activeLabel, confirmMembership, type Grant, type Membership } from './data/membership';
import './styles/membership.css';

export function useRecord(uid?: string) {
  const [result, setResult] = useState<{ uid: string; record: Membership | null; error?: boolean }>();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setResult(undefined);
    if (!uid || !db) return;
    return onSnapshot(doc(db, 'memberships', uid), { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.hasPendingWrites) return;
      if (snapshot.metadata.fromCache && navigator.onLine && !snapshot.exists()) return;
      setNow(Date.now());
      setResult({ uid, record: snapshot.exists() ? snapshot.data() as Membership : null });
    }, () => setResult({ uid, record: null, error: true }));
  }, [uid]);
  const current = result?.uid === uid ? result : undefined;
  const record = current?.record ?? null;
  useEffect(() => {
    if (!record?.expires) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [record]);
  const label = activeLabel(record, now);
  const until = record?.expires && label === record.plan
    ? record.expires.toDate().toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  return { uid, record, label, until, loading: !!uid && !current, error: current?.error };
}

const StatusContext = createContext<ReturnType<typeof useRecord> | null>(null);
export const useMembership = () => useContext(StatusContext);

export function MembershipProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string>();
  useEffect(() => {
    if (auth) return onAuthStateChanged(auth, user => setUid(user?.uid));
  }, []);
  return <StatusContext.Provider value={useRecord(uid)}>{children}</StatusContext.Provider>;
}

export function HeaderMembership({ onOpen }: { onOpen: () => void }) {
  const status = useMembership();
  const label = status?.loading ? '…' : status?.error ? 'Статус' : status?.label ?? 'Бесплатно';
  const description = status?.loading ? 'Проверяем подписку'
    : status?.error ? 'Не удалось получить статус подписки'
    : status?.until ? label + ' до ' + status.until
    : status?.label ? 'Поддержал проект' : 'Бесплатный доступ';
  const title = description + ' · Открыть раздел поддержки';
  return (
    <button type="button" className="membership-badge membership-link"
      data-tier={status?.label ?? 'free'} title={title} aria-label={title} onClick={onOpen}>
      <Heart size={14} fill={status?.label ? 'currentColor' : 'none'} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export function StatusBadge() {
  const status = useMembership();
  if (!status?.label) return null;
  const title = status.until ? status.label + ' до ' + status.until : 'Поддержал проект';
  return (
    <span className="membership-badge" data-tier={status.label} title={title} aria-label={title}>
      <Heart size={12} fill="currentColor" aria-hidden="true" />
      <span>{status.label}</span>
    </span>
  );
}

export function MembershipEditor({ uid, close }: { uid: string; close: () => void }) {
  const { record, label, until, loading, error } = useRecord(uid);
  const [grant, setGrant] = useState<Grant>('Pro');
  const [months, setMonths] = useState<1 | 6 | 12>(1);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const paid = grant === 'Pro' || grant === 'Pro+';
  const revoke = grant === 'Снять статус';
  const save = async () => {
    const action = revoke ? 'Снять все статусы' : 'Подтвердить оплату — ' + grant + (paid ? ' на ' + months + ' мес.' : '');
    if (!window.confirm(action + ' для аккаунта ' + uid + '?')) return;
    setBusy(true);
    try {
      await confirmMembership(uid, record, grant, months);
      setFeedback(revoke ? 'Статус снят' : 'Оплата подтверждена');
    } catch (e) {
      setFeedback(e instanceof Error && e.message === 'changed'
        ? 'Статус уже изменился. Проверьте его перед повторной попыткой.'
        : 'Не удалось сохранить статус. Проверьте подключение и права Firestore.');
    } finally { setBusy(false); }
  };
  return (
    <div className="membership-editor">
      <code>{uid}</code>
      {loading ? 'Загрузка…' : error ? 'Нет доступа к статусам' : <>
        <strong>{label ?? 'Бесплатный'} {until && 'до ' + until}</strong>
        <select aria-label="Статус" value={grant} disabled={busy}
          onChange={e => { setGrant(e.target.value as Grant); setFeedback(''); }}>
          <option>Pro</option><option>Pro+</option><option value="Поддержал">Разовая поддержка</option>
          {record && <option>Снять статус</option>}
        </select>
        {paid && <select aria-label="Срок" value={months} disabled={busy}
          onChange={e => { setMonths(Number(e.target.value) as 1 | 6 | 12); setFeedback(''); }}>
          <option value="1">1 месяц</option><option value="6">6 месяцев</option><option value="12">1 год</option>
        </select>}
        {paid && until && <small>{label === grant ? 'Продление с текущей даты окончания' : 'Новый тариф заменит действующий сегодня'}</small>}
        {feedback ? <span role="status">{feedback}</span> :
          <button type="button" disabled={busy} onClick={save}>{revoke ? 'Снять статус' : 'Подтвердить оплату'}</button>}
      </>}
      <button type="button" disabled={busy} onClick={close}>Закрыть</button>
    </div>
  );
}
