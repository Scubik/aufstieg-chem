import { competitions } from './competitions';
import { achievements, paperCounts } from './study';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { totals } from './archiveTotals';
import type { User } from 'firebase/auth';
import { Check } from 'lucide-react';

export type Account = { user: User | null; signIn: () => void; notify?: (message:string) => void };
type Filter = 'all' | 'done' | 'todo';
type Marks = Map<string, Set<string>>;

async function request(user: User, code: string, change?: { key: string; solved: boolean }, signal?: AbortSignal) {
  const response = await fetch('https://aufstieg-visits.ribbedoleander256.chatgpt.site/progress', {
    method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(change ? { code, ...change } : { all: true }), signal, keepalive: !!change,
  });
  if (!response.ok) throw new Error('progress');
  return response.json();
}

function useAccountProgress({ user, signIn, notify }: Account) {
  const [marks, setMarks] = useState<Marks>();
  const [filter, setFilter] = useState<Filter>('all');
  const [state, setState] = useState<'loading'|'ready'|'saving'|'error'|'failed'>('loading');
  const [retry, setRetry] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    if (!user) return;
    let controller: AbortController | undefined;
    function refresh() {
      if (!user || saving.current || document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setState('loading');
      request(user, '', undefined, signal).then(data => {
        if (signal.aborted) return;
        const next: Marks = new Map();
        for (const [contest, key] of data.papers) {
          if (!next.has(contest)) next.set(contest, new Set());
          next.get(contest)!.add(key);
        }
        setMarks(next);
        setState('ready');
      }).catch(() => { if (!signal.aborted) setState('error'); });
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { controller?.abort(); document.removeEventListener('visibilitychange', refresh); };
  }, [user, retry]);

  async function toggle(code: string, key: string) {
    if (!user || saving.current || state !== 'ready') return;
    saving.current = true;
    setState('saving');
    const solved = marks?.get(code);
    const value = !solved?.has(key);
    try {
      const result = await request(user, code, { key, solved: value });
      if (result.solved !== value) throw new Error('progress');
      if(value) window.dispatchEvent(new Event('aufstieg-paper'));
      const next = new Set(solved);
      if (value) next.add(key); else next.delete(key);
      const updated = new Map(marks).set(code, next);
      setMarks(updated);
      if (value && marks && notify) {
        const archiveAwards = (items: Marks) => achievements({organic:new Set(),inorganic:new Set()},
          {organic:0,inorganic:0},paperCounts(items)).badges.filter(b=>b.earned && b.group===3).map(b=>b.title);
        const previous = archiveAwards(marks);
        const opened = archiveAwards(updated).filter(title=>!previous.includes(title));
        if (opened.length) notify('Получено · ' + opened.join(', '));
      }
      setState('ready');
    } catch { setState('failed'); }
    finally { saving.current = false; }
  }


  const single = (code: string, year?: number) => {
    const years = totals[code];
    const total = year ? years[year] || 0 : Object.values(years).reduce((a,b) => a+b, 0);
    const keys = marks?.get(code);
    let count = 0;
    if (keys) for (const id of keys) {
      const y = Number(id.split(':')[0]);
      if (years[y] && (!year || year === y)) count++;
    }
    const done = Math.min(count, total);
    return { total, done, matches: filter === 'all' || (filter === 'done' ? done > 0 : done < total) };
  };
  const progress = (code: string, year?: number) => {
    if (code !== 'ru') return single(code, year);
    const parts = competitions.slice(0,2).flat().map(item=>single(item.code,year));
    return {
      total:parts.reduce((sum,p)=>sum+p.total,0),
      done:parts.reduce((sum,p)=>sum+p.done,0),
      matches:parts.some(p=>p.matches),
    };
  };
  return { user, signIn, marks, state, toggle, progress, filter, setFilter, reload: () => setRetry(n => n + 1) };
}

const Progress = createContext<ReturnType<typeof useAccountProgress> | null>(null);
export const useProgress = () => useContext(Progress)!;

export function ArchiveProgress(props: Account & { children: React.ReactNode }) {
  const progress = useAccountProgress(props);
  return <Progress.Provider value={progress}>{props.children}</Progress.Provider>;
}

export function Score({ code }: { code: string }) {
  const { progress, user, marks } = useProgress();
  const { total, done } = progress(code);
  const loaded = user && marks;
  const label = loaded ? 'Решено ' + done + ' из ' + total : 'Всего вариантов: ' + total;
  return <span className="oa-score" data-started={!!done} title={label} aria-label={label}>
    {loaded ? <>{done === total && <Check size={14}/>}{done} / {total}</> : total + ' вар.'}
  </span>;
}

export function Filters() {
  const { filter, setFilter, user, marks, state, reload } = useProgress();
  if (!user) return null;
  return <div className="oa-filters">
    <div role="group" aria-label="Варианты">
      {(['all','done','todo'] as const).map((value, i) => <button key={value} type="button"
        aria-pressed={filter === value} disabled={!marks || state === 'saving'} onClick={() => setFilter(value)}>
        {['Все','Решённые','Нерешённые'][i]}
      </button>)}
    </div>
    {state === 'loading' && <span role="status">Загружаем отметки…</span>}
    {(state === 'error' || state === 'failed') && <span role="alert" className="oa-sync-error">
      {state === 'error' ? 'Не удалось загрузить отметки.' : 'Не удалось подтвердить сохранение.'}
      {' '}<button type="button" onClick={reload}>Обновить</button>
    </span>}
  </div>;
}

export function EmptyResults() {
  const { filter, setFilter } = useProgress();
  return <div className="oa-empty" role="status">
    {filter === 'done' ? 'В этой подборке ещё нет решённых вариантов.' : 'Нерешённых вариантов в этой подборке нет.'}
    <button className="v2-btn" type="button" onClick={() => setFilter('all')}>Показать все</button>
  </div>;
}

export function useYears(code: string, years: number[]) {
  const { progress } = useProgress();
  const [choice, setYear] = useState(years[0]);
  const options = years.filter(y => progress(code, y).matches);
  const year = options.includes(choice) ? choice : options[0];
  const suffix = (y: number) => {
    const count = progress(code, y).done;
    return count ? '  ✓ ' + count : '';
  };
  return { year, setYear, options, suffix };
}

export function YearProgress({ code, year }: { code: string; year: number }) {
  const count = useProgress().progress(code, year).done;
  return count ? <span className="oa-done-count" role="status"><Check size={16}/>Решено за год · {count}</span> : null;
}
