import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Circle } from 'lucide-react';

export type Account = { user: User | null; signIn: () => void };
type Doc = { kind: string; label: string; url: string };

async function request(user: User, code: string, change?: { key: string; solved: boolean }, signal?: AbortSignal) {
  const response = await fetch('https://aufstieg-visits.ribbedoleander256.chatgpt.site/progress', {
    method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify({ code, ...change }), signal, keepalive: !!change,
  });
  if (!response.ok) throw new Error('progress');
  return response.json();
}

function useAccountProgress({ user, signIn }: Account, code: string) {
  const [solved, setSolved] = useState(new Set<string>());
  const [state, setState] = useState<'loading'|'ready'|'saving'|'error'|'failed'>('loading');
  const [retry, setRetry] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    if (!user || !code) return;
    let controller: AbortController | undefined;
    function refresh() {
      if (!user || saving.current || document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setState('loading');
      request(user, code, undefined, signal).then(data => {
        if (signal.aborted) return;
        if (!Array.isArray(data.solved)) throw new Error('progress');
        setSolved(new Set<string>(data.solved));
        setState('ready');
      }).catch(() => { if (!signal.aborted) setState('error'); });
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { controller?.abort(); document.removeEventListener('visibilitychange', refresh); };
  }, [code, user, retry]);

  async function toggle(key: string) {
    if (!user || saving.current || state !== 'ready') return;
    saving.current = true;
    setState('saving');
    const value = !solved.has(key);
    try {
      const result = await request(user, code, { key, solved: value });
      if (result.solved !== value) throw new Error('progress');
      const next = new Set(solved);
      if (value) next.add(key); else next.delete(key);
      setSolved(next);
      setState('ready');
    } catch { setState('failed'); }
    finally { saving.current = false; }
  }

  const counts = new Map<number, number>();
  for (const id of solved) {
    const year = Number(id.split(':')[0]);
    counts.set(year, (counts.get(year) || 0) + 1);
  }
  const suffix = (year: number) => counts.has(year) ? '  ✓ ' + counts.get(year) : '';
  return { user, signIn, solved, state, toggle, suffix, counts, reload: () => setRetry(n => n + 1) };
}

const Progress = createContext<ReturnType<typeof useAccountProgress> | null>(null);
export const useProgress = () => useContext(Progress)!;

export function ArchiveProgress(props: Account & { code: string; children: React.ReactNode }) {
  const progress = useAccountProgress(props, props.code);
  return <Progress.Provider value={progress}>{props.children}</Progress.Provider>;
}

export function YearProgress({ year }: { year: number }) {
  const { counts, state, user, reload } = useProgress();
  if (!user) return null;
  if (state === 'error' || state === 'failed') return <span role="alert" className="oa-sync-error">
    {state === 'error' ? 'Не удалось загрузить отметки.' : 'Не удалось подтвердить сохранение.'}
    {' '}<button type="button" onClick={reload}>Обновить</button>
  </span>;
  const count = counts.get(year);
  return count ? <span className="oa-done-count" role="status"><Check size={16}/>Решено за год · {count}</span> : null;
}

// Keep page anchors for papers stored in a common PDF. Pair solutions only when unambiguous.
function questionUrls(docs: Doc[]) {
  const tasks = docs.filter(d => /^Задания|^Подготовительные/.test(d.kind));
  return docs.map(d => {
    if (d.kind === 'Задания' || d.kind.startsWith('Подготовительные')) return d.url;
    if (!/^Задания|^Решения|^Ответы|^Критерии/.test(d.kind)) return '';
    const matches = tasks.filter(t => t.label === d.label && t.kind === 'Задания');
    if (matches.length === 1) return matches[0].url;
    if (tasks.includes(d)) return d.url;
    const same = tasks.filter(t => t.label === d.label);
    return same.length === 1 ? same[0].url : tasks.length === 1 && !d.label ? tasks[0].url : '';
  });
}

async function paperKey(url: string, year: number) {
  if (!url) return '';
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  return year + ':' + Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

export function usePapers(docs: Doc[], year: number, selected: number) {
  const { solved, toggle, user, signIn, state } = useProgress();
  const urls = questionUrls(docs);
  const signature = JSON.stringify(urls);
  const [keys, setKeys] = useState<string[]>();
  useEffect(() => {
    let active = true;
    if (user) Promise.all((JSON.parse(signature) as string[]).map(url => paperKey(url, year)))
      .then(result => { if (active) setKeys(result); })
      .catch(() => { if (active) setKeys([]); });
    return () => { active = false; };
  }, [signature, year, user]);
  const done = (i: number) => solved.has(keys?.[i] || '');
  const key = keys?.[selected];
  const marked = done(selected);
  const action = !urls[selected] ? null : !user ?
    <button className="oa-mark" type="button" onClick={signIn}>Войти, чтобы отметить</button> :
    keys && !key ? <span role="alert">Для отметок нужен защищённый браузер</span> :
    <button className="oa-mark" type="button" aria-pressed={marked} disabled={!key || state !== 'ready'}
      title={marked ? 'Снять отметку' : 'Отметить этот вариант решённым'} onClick={() => key && toggle(key)}>
      {marked ? <Check size={16}/> : <Circle size={15}/>}
      {state === 'saving' ? 'Сохранение…' : marked ? 'Решено' : 'Отметить решённым'}
    </button>;
  return { done, action };
}
