import React, { useEffect, useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { useProgress } from './archiveProgress';
import { variantUrls, type Group, type Doc } from './archivePapers';

async function paperKey(url: string, year: number) {
  if (!url) return '';
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  return year + ':' + Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}


export type Material = Doc & { task: string; id?: string; done: boolean };

export function useGroups(code: string, year: number, groups: Group[]) {
  const { user, marks, filter } = useProgress();
  const solved = marks?.get(code);
  const signature = JSON.stringify([year, variantUrls(groups)]);
  const [keys, setKeys] = useState<{ signature: string; ids?: Map<string,string> }>();
  useEffect(() => {
    let active = true;
    if (user && year) {
      const urls: string[] = JSON.parse(signature)[1];
      Promise.all(urls.map(async url => [url, await paperKey(url, year)] as const))
        .then(entries => { if (active) setKeys({ signature, ids: new Map(entries) }); })
        .catch(() => { if (active) setKeys({ signature }); });
    }
    return () => { active = false; };
  }, [signature, year, user]);
  const ready = keys?.signature === signature;
  const ids = ready ? keys.ids : undefined;
  const visible = groups.map(({ docs, urls, grade, region }) => {
    const papers = docs.map((doc, i): Material => {
      const task = urls[i];
      const id = ids?.get(task);
      return { ...doc, task, id, done: !!id && !!solved?.has(id) };
    }).filter(d => filter === 'all' || (d.id && d.done === (filter === 'done')));
    return { grade, region, papers };
  }).filter(g => g.papers.length);
  return { visible, pending: filter !== 'all' && !ready, failed: ready && !ids };
}

export function Mark({ code, current }: { code: string; current: Material }) {
  const { user, signIn, state, toggle } = useProgress();
  const { id, task, done } = current;
  if (!task) return null;
  if (!user) return <button className="oa-mark" type="button" onClick={signIn}>Войти, чтобы отметить</button>;
  return <button className="oa-mark" type="button" aria-pressed={done} disabled={!id || state !== 'ready'}
    title={done ? 'Снять отметку' : 'Отметить этот вариант решённым'} onClick={() => id && toggle(code, id)}>
    {done ? <Check size={16}/> : <Circle size={15}/>}
    {state === 'saving' ? 'Сохранение…' : done ? 'Решено' : 'Отметить решённым'}
  </button>;
}
