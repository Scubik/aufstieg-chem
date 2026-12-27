import React, { useEffect, useState } from 'react';
import { Medal, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';
import { fetchAllUsersStats } from '../../data/cloudSync';
import { chainCounts, type Catalog } from './study';
import { postRanking } from '../../data/traffic';
import './ranking.css';

const keys = ['chains','variants','awards'] as const;
const labels = { chains:'Цепочки', variants:'Варианты олимпиад', awards:'Достижения' };
type Key = typeof keys[number];
type Positions = Partial<Record<Key,number>>;
type MyRank = {places:Positions; counts:Record<Key,number>};
type Row = Record<Key,number> & {uid:string; name?:string; email?:string; organic:number; inorganic:number; places:Positions};
type Props = {user:User; catalog?:Catalog; ready:boolean};

export function Ranking({user,catalog,ready}:Props) {
  const full = !!catalog;
  const [result,setResult] = useState<(MyRank & {rows?:Row[]})>();
  const [warning,setWarning] = useState(false);
  const [error,setError] = useState(false);
  const [reload,setReload] = useState(0);
  const [key,setKey] = useState<Key>('chains');
  const [query,setQuery] = useState('');
  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    setError(false);
    setWarning(false);
    async function read() {
      if (!catalog) {
        const res = await postRanking(user,{ranking:'mine'},signal);
        const data = await res.json();
        if (!signal.aborted) setResult(data);
        return;
      }
      const accounts = await fetchAllUsersStats().catch(()=>{
        if (!signal.aborted) setWarning(true);
        return [];
      });
      if (signal.aborted) return;
      const people = new Map(accounts.map(a=>[a.uid,a]));
      const legacy = accounts.flatMap(a=>{
        if (!a.completedIds || !a.inorganicCompletedIds || !/^[a-zA-Z0-9_-]{1,128}$/.test(a.uid)) return [];
        const totals=chainCounts(catalog,a.completedIds,a.inorganicCompletedIds);
        return totals.organic+totals.inorganic ? [{uid:a.uid,...totals}] : [];
      });
      while(legacy.length>250) {
        await postRanking(user,{ranking:'admin',legacy:legacy.splice(0,250),seedOnly:true},signal);
      }
      const res = await postRanking(user,{ranking:'admin',legacy},signal);
      const data: MyRank & {rows:Row[]} = await res.json();
      for (const row of data.rows) {
        const a = people.get(row.uid);
        row.name ||= a?.displayName;
        row.email ||= a?.email;
      }
      if (!signal.aborted) setResult(data);
    }
    const timer=window.setTimeout(()=>read().catch(()=>{if(!signal.aborted){setResult(undefined);setError(true);}}),ready?0:1600);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[user,catalog,reload,ready]);

  const q = query.trim().toLowerCase();
  const rows = (result?.rows || []).filter(r=>r[key]>0 && (!q || [r.name,r.email,r.uid].some(s=>s?.toLowerCase().includes(q))))
    .sort((a,b)=>b[key]-a[key] || (a.name || a.uid).localeCompare(b.name || b.uid,'ru'));
  const refresh = <button type="button" className="pos-refresh" aria-label="Обновить места" onClick={()=>setReload(n=>n+1)}>
    <RefreshCw size={15}/>Обновить</button>;
  const panel = <section className="pos-panel">
    <div className="pos-heading"><h2>Мои места</h2>{refresh}</div>
    {error ? <p role="alert">Не удалось загрузить места. Попробуйте обновить.</p> :
      !result ? <p role="status">Считаем места…</p> : <>
      <div className="pos-grid">{keys.map(k=><div key={k}>
        <span>{labels[k]}</span>
        <strong>{result.places[k] ? '№ '+result.places[k] : '—'}</strong>
        {!!result.places[k] && <small>из {result.counts[k]}</small>}
      </div>)}</div>
      <p>По сохранённым отметкам за всё время. При равном результате место общее. Прочерк означает, что пока нет результата.</p>
    </>}
  </section>;
  if (!full) return panel;
  return <div className="v2-scroll"><div className="v2-container pos-page">
    <h1 className="v2-page-title">Рейтинг пользователей</h1>
    {panel}
    {warning && <p role="alert">Не удалось сверить старые аккаунты. Показаны синхронизированные результаты.</p>}
    {result && <>
      <div className="pos-tools">
        <div className="oa-tabs" role="group" aria-label="Рейтинг по показателю">
          {keys.map(k=><button type="button" key={k} aria-pressed={k===key} onClick={()=>setKey(k)}>{labels[k]}</button>)}
        </div>
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Поиск участников" placeholder="Имя или почта"/>
      </div>
      <div className="pos-table">
        <div className="pos-line pos-caption"><span>Место</span><span>Участник</span><span>{labels[key]}</span></div>
        {rows.map(r=><div key={r.uid} className="pos-line" data-self={r.uid===user.uid}>
          <b data-place={r.places[key]}>{(r.places[key] || 0)<=3 && <Medal size={18}/>}{r.places[key]}</b>
          <div>{r.name || r.email || r.uid}{r.uid===user.uid && ' · Вы'}
            {r.name && r.email && <small>{r.email}</small>}
            {key==='chains' && <small>Органика {r.organic} · Неорганика {r.inorganic}</small>}
          </div><strong>{r[key]}</strong>
        </div>)}
        {!rows.length && <p>{q ? 'Участники не найдены.' : 'Пока нет результатов.'}</p>}
      </div>
    </>}
  </div></div>;
}
