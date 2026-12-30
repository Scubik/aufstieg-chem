import { PeopleList, TelegramLink, Metrics } from '../../screens/PeopleList';
import type { Profile } from '../../data/traffic';
import React, { useEffect, useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import { type AdminUserStatsRow } from '../../types/models';
import { fetchStudy, type StudyReport } from '../../data/traffic';
import { achievements, chainCounts, contests, type Catalog, type Papers } from './study';
import './achievements.css';

export type StudyProps = { user: User; catalog: Catalog };
type Props = StudyProps & { accounts: AdminUserStatsRow[]; refresh: number; profiles?:Map<string,Profile>; warning: string | null };

export function StudyAdmin({user,catalog,accounts,refresh,warning,profiles}:Props) {
  const [data,setData] = useState<StudyReport>();
  const [failed,setFailed] = useState(false);
  const [tab,setTab] = useState(0);
  const [badge,setBadge] = useState('');
  const [query,setQuery] = useState('');
  const [contest,setContest] = useState('');
  const [section,setSection] = useState('');
  const [year,setYear] = useState('');
  useEffect(()=>{
    const controller = new AbortController();
    setFailed(false);
    setData(undefined);
    fetchStudy(user,controller.signal).then(result=>{
      if (!controller.signal.aborted) setData(result);
    }).catch(()=>{if (!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[user,refresh]);

  const result = useMemo(()=>{
    if (!data) return;
    const people = new Map(accounts.map(a=>[a.uid,a]));
    const records = new Map((data.streaks || []).map(r=>[r.uid,r.best] as const));
    const snapshots = new Map(data.chains.map(a=>[a.uid,a]));
    const papers = new Map<string,Papers>();
    const archive = contests.map(c=>({...c,solved:0,users:0,guest:0,member:0,questions:0,answers:0}));
    const lookup = new Map(archive.map(c=>[c.code,c]));
    const years = new Set<string>();
    for (const row of data.views) {
      const [code,y,kind] = row.material.split(':');
      const c = lookup.get(code);
      if (!c) continue;
      years.add(y);
      if (year && year!==y) continue;
      c[row.audience]+=row.opens;
      if (kind==='q') c.questions+=row.opens;
      if (kind==='s') c.answers+=row.opens;
    }
    for (const row of data.rows) {
      const c = lookup.get(row.contest);
      if (!c) continue;
      if (!papers.has(row.uid)) papers.set(row.uid,new Map());
      const n = Math.min(row.solved,c.total);
      papers.get(row.uid)!.set(c.code,n);
      c.solved+=n;
      c.users++;
    }
    const ids = new Set([...people.keys(),...snapshots.keys(),...papers.keys(),...records.keys(),...Object.keys(data.labs||{})]);
    const users = [...ids].map(uid=>{
      const a=people.get(uid);
      const solved = papers.get(uid) || new Map<string,number>();
      const chains = a?.completedIds && a.inorganicCompletedIds ?
        chainCounts(catalog,a.completedIds,a.inorganicCompletedIds) : snapshots.get(uid);
      const stats = achievements(catalog,chains || {organic:0,inorganic:0},solved,records.get(uid)||0,data.labs?.[uid]);
      return {uid, name:a?.displayName || a?.email || uid, email:a?.email, chains, papers:solved,...stats};
    }).sort((a,b)=>b.earned-a.earned || b.solved-a.solved);
    const awards = achievements(catalog,{organic:0,inorganic:0},new Map()).badges.map((b,i)=>({
      ...b,count:users.filter(u=>u.badges[i].earned).length
    }));
    archive.sort((a,b)=>b.member+b.guest-a.member-a.guest || b.solved-a.solved);
    return {users,archive,awards,years:[...years].sort().reverse()};
  },[data,accounts,catalog,year]);
  if (failed) return <p role="alert">Отчёт недоступен. Проверьте права администратора и нажмите «Обновить».</p>;
  if (!result) return <p role="status">Загружаем отчёт…</p>;
  const {users,archive,awards,years} = result;
  const filtered = users.filter(u=>(!badge || u.badges.some(b=>b.earned && b.title===badge)) &&
    (!contest || u.papers.has(contest)) && [u.uid,u.name,u.email,profiles?.get(u.uid)?.telegram?'@'+profiles.get(u.uid)?.telegram:''].some(t=>t?.toLowerCase().includes(query.trim().toLowerCase())));
  const selected = archive.filter(c=>!section || c.section===section);
  const summary = [
    ['Решено вариантов',users.reduce((n,u)=>n+u.solved,0)],
    ['Решали в архиве',users.filter(u=>u.solved).length],
    ['Получено наград',users.reduce((n,u)=>n+u.earned,0)],
    ['С достижениями',users.filter(u=>u.earned).length],
  ];
  function showUsers(code='',title='') {
    setTab(2); setBadge(title); setContest(code); setQuery('');
  }
  return <section className="study-panel">
    <h2>Архив и достижения</h2>
    <div className="admin-kpi-grid">{summary.map(([label,value])=><div className="admin-kpi-card" key={label}>
      <div className="admin-kpi-val">{value}</div><div className="admin-kpi-lbl">{label}</div>
    </div>)}</div>
    <p className="directory-hint">Решения и награды рассчитаны по текущим отметкам аккаунтов. После снятия отметки показатели меняются.</p>
    {warning && <p role="alert">Часть данных о цепочках доступна только с последней синхронизации. Прочерк означает отсутствие данных.</p>}
    <div className="oa-tabs">{['Олимпиады','Достижения','По пользователям'].map((t,i)=>
      <button key={t} aria-pressed={tab===i} onClick={()=>i===2?showUsers():setTab(i)}>{t}</button>)}</div>
    {tab===0 && <>
      <div className="study-search">
        <select aria-label="Раздел архива" value={section} onChange={e=>setSection(e.target.value)}>
          <option value="">Все разделы</option>{[...new Set(contests.map(c=>c.section))].map(s=><option key={s}>{s}</option>)}
        </select>
        <select aria-label="Год варианта для просмотров" value={year} onChange={e=>setYear(e.target.value)}>
          <option value="">Все годы вариантов</option>{years.map(y=><option key={y}>{y}</option>)}
        </select>
      </div>
      <p className="directory-hint">Открытия материалов с момента запуска счётчика, включая повторные. В фильтре выбран год варианта. Решения и число решавших показаны за все годы.</p>
      <div className="study-scroll"><table><thead><tr>{['Подборка','Гости','Вошедшие','Задания','Решения и ответы','Отмечено','Решали'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{selected.map(c=><tr key={c.code}><td>{c.name}<small>{c.section}</small></td>
          <td>{c.guest}</td><td>{c.member}</td><td>{c.questions}</td><td>{c.answers}</td><td>{c.solved}</td>
          <td>{c.users?<button onClick={()=>showUsers(c.code)}>{c.users}</button>:0}</td></tr>)}</tbody>
      </table></div>
    </>}
    {tab===1 && <div className="study-scroll"><table><thead><tr><th>Награда</th><th>Получили</th></tr></thead>
      <tbody>{awards.sort((a,b)=>b.count-a.count).map(b=><tr key={b.title}><td>{b.title}<small>{b.description}</small></td>
        <td><button onClick={()=>showUsers('',b.title)}>{b.count}</button></td></tr>)}</tbody></table></div>}
    {tab===2 && <>
      <PeopleList id="study-people" title="Прогресс пользователей" rows={filtered} uid={u=>u.uid}
        resetKey={JSON.stringify([query,badge,contest])} controls={
      <div className="study-search">
        <input type="search" aria-label="Поиск пользователей" placeholder="Имя, почта или Telegram" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Награда" value={badge} onChange={e=>setBadge(e.target.value)}><option value="">Все награды</option>
          {awards.map(b=><option key={b.title}>{b.title}</option>)}</select>
        <select aria-label="Олимпиада" value={contest} onChange={e=>setContest(e.target.value)}><option value="">Все олимпиады</option>
          {contests.map(c=><option value={c.code} key={c.code}>{c.name}</option>)}</select>
      </div>
        }>
        {u=><>
          <div className="people-id"><strong>{u.name}</strong>{u.email!==u.name&&<small>{u.email}</small>}
            <TelegramLink name={profiles?.get(u.uid)?.telegram}/>
          </div>
          <Metrics values={[['Органика',u.chains?.organic??'—'],['Неорганика',u.chains?.inorganic??'—'],
            [contest?'В подборке':'Варианты',contest?u.papers.get(contest):u.solved],['Страны',u.countries]]}/>
          <div>{u.earned?<details className="people-more"><summary>Награды · {u.earned} / {awards.length}</summary>{u.badges.filter(b=>b.earned).map(b=><small key={b.title}>{b.title}</small>)}</details>:'Нет наград'}</div>
        </>}
      </PeopleList>
    </>}
  </section>;
}
