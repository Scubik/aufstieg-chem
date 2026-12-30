import {PeopleList, Metrics, TelegramLink} from './PeopleList';
import {resolveCities} from '../data/cities';
import {AccountStatus,useUserSort,ProfileDates,stamp,type Directory} from './AdminDirectory';
import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { incrementUserStat } from '../data/cloudSync';
import { auth } from '../firebase';
import {choice,type HistoryData,startReporting,type TrafficRow} from '../data/traffic';
import {fetchNetwork,type Cursor,type NetworkPage,fetchHistory,fetchReport,isGuest,rawId,type Audience} from '../data/reportAudience';
import type { AdminUserStatsRow } from '../types/models';
import '../styles/traffic.css';

export function useTraffic(user: User | null, ready: boolean) {
  const enabled = choice() === 'yes';
  useEffect(() => {
    if (ready) return startReporting(user);
  }, [user, ready, enabled]);
  useEffect(() => {
    if (!user || !enabled) return;
    const key = 'aufstieg_session_' + user.uid;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { return; }
    void incrementUserStat(user.uid, 'sessionsCount');
  }, [user, enabled]);
}

export function AgreementFooter() {
  return <footer className="agreement-footer">
    <a href="./agreement.html" target="_blank" rel="noopener">Пользовательское соглашение</a>
  </footer>;
}

export const time = (s: number) => s >= 3600 ? Math.floor(s/3600) + ' ч ' + Math.floor(s%3600/60) + ' мин'
  : s >= 60 ? Math.floor(s/60) + ' мин ' + s%60 + ' с' : s + ' с';

function rank(rows: TrafficRow[], type: 'chains' | 'elements') {
  const counts = new Map<string, number>();
  for (const row of rows) for (const [label, value] of Object.entries(row[type])) {
    if (Number.isSafeInteger(value) && value > 0 && value <= 100000 && label.length < 150)
      counts.set(label, (counts.get(label) || 0) + value);
  }
  return [...counts].sort((a,b) => b[1] - a[1]).slice(0, 5);
}

function timeline(days: number, now: number) {
  const d = new Date(now);
  d.setMinutes(0, 0, 0);
  if (days === 1) return Array.from({length: 24}, (_,i) => d.getTime() - (23-i)*3600000);
  d.setHours(0);
  return Array.from({length: days}, (_,i) => {
    const start = new Date(d);
    start.setDate(d.getDate() - days + i + 1);
    return start.getTime();
  });
}

export function summarize(rows: TrafficRow[], ticks: number[], now: number) {
  const visitors = new Map<string, { city?:string|null;source?:string|null;country?:string|null;visits: Set<string>; seconds: number; opened: number; solved: number; pdf: number; seen: number; converted: boolean }>();
  const buckets = ticks.map(() => new Set<string>());
  let organic = 0, inorganic = 0, pdf = 0, solved = 0, seconds = 0;
  for (const row of rows) {
    if (row.seen < ticks[0]) continue;
    const person = visitors.get(row.uid) ?? { visits: new Set<string>(), seconds: 0, opened: 0, solved: 0, pdf: 0, seen: 0, converted: false };
    person.visits.add(row.visit);
    person.seconds += row.seconds;
    person.opened += row.organic + row.inorganic;
    person.solved += row.solved;
    person.pdf += row.pdf;
    if(row.seen>=person.seen){
      person.seen=row.seen;
      person.source=row.source;
      person.country=row.country;
      person.city=row.city;
    }
    person.converted ||= row.converted;
    visitors.set(row.uid, person);
    organic += row.organic; inorganic += row.inorganic; pdf += row.pdf; solved += row.solved; seconds += row.seconds;
    let index = ticks.length-1;
    while (index > 0 && ticks[index] > row.seen) index--;
    buckets[index].add(row.uid);
  }
  const people = [...visitors].sort((a,b) => b[1].seen - a[1].seen);
  return { people, organic, inorganic, pdf, solved, seconds,
    online: people.filter(([,v]) => now - v.seen < 120000).length,
    converted: people.filter(([,v]) => v.converted).length,
    visits: people.reduce((n,[,v]) => n + v.visits.size, 0),
    bars: buckets.map(s => s.size), chains: rank(rows,'chains'), elements: rank(rows,'elements') };
}

const series = {
  reach: 'Охват', visits: 'Визиты', seconds: 'Время активности', organic: 'Синтезы',
  inorganic: 'Цепочки', openings: 'Всего открытий', solved: 'Решено', pdf: 'Экспорт PDF',
};
type Metric = keyof typeof series;
const months = ['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'];
const periodName = (key: string) => key.length === 4 ? key : months[Number(key.slice(5))-1]+' '+key.slice(0,4);
const show = (metric: Metric, value: number) => metric==='seconds' ? time(value) : value.toLocaleString('ru');

type PlaceSelection={name:string;visits:TrafficRow[];period:string};
type OpenPlace=(selection:PlaceSelection)=>void;
function ArchiveChart({data,all,audience,open}:{data:HistoryData;all:boolean;audience:Audience;open:OpenPlace}) {
  const [metric,setMetric]=useState<Metric>('reach');
  const [selected,setSelected]=useState('');
  const [monthly,setMonthly]=useState(false);
  const [focus,setFocus]=useState('');
  const chart=React.useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=chart.current;
    const target=el?.querySelectorAll('button:not(:disabled)');
    if (!el || !target?.length) return;
    const last=target[target.length-1];
    el.scrollLeft+=last.getBoundingClientRect().right-el.getBoundingClientRect().right;
  },[selected,all,monthly,data.current]);
  const index=new Map(data.rows.map(row=>[row.period,{...row,openings:row.organic+row.inorganic}]));
  const first=data.rows.find(row=>row.period.length===7)?.period;
  if (!first) return <p>Пока нет данных за этот период.</p>;
  const lastYear=Number(data.current.slice(0,4));
  const years=Array.from({length:lastYear-Number(first.slice(0,4))+1},(_,i)=>String(lastYear-i));
  const year=selected || years[0];
  const byMonth=!all || monthly;
  const total=index.get(all?'all':year);
  const periods=(all?[...years].reverse():[year]).flatMap(y=>byMonth?
    months.map((_,i)=>y+'-'+String(i+1).padStart(2,'0')):[y])
    .filter(p=>!all || !monthly || (p>=first && p<=data.current));
  const points=periods.map(period=>{
    const missing=byMonth && (period<first || period>data.current);
    return {period, value:missing?null:index.get(period)?.[metric]??0};
  });
  const peak=points.reduce((a,b)=>(b.value??-1)>(a.value??-1)?b:a);
  const active=points.find(p=>p.period===focus && p.value!==null)??peak;

  return <>
    <div className="traffic-row">
      {all?<div className="traffic-toggle">{['По годам','По месяцам'].map((l,i)=>
        <button key={l} aria-pressed={monthly===!!i} onClick={()=>{setMonthly(!!i);setFocus('')}}>{l}</button>)}</div>:
        <label>Год <select value={year} onChange={e=>{setSelected(e.target.value);setFocus('')}}>{years.map(y=><option key={y}>{y}</option>)}</select></label>}
      <p>Начало учёта · {periodName(first)} · МСК · Текущий период ещё идёт</p>
    </div>
    <div className="traffic-metrics archive-metrics">{(Object.keys(series) as Metric[]).map(k=>
      <button key={k} aria-pressed={metric===k} onClick={()=>{setMetric(k);setFocus('')}}>
        <span>{series[k]}</span><b>{show(k,total?.[k]??0)}</b>
      </button>)}</div>
    <div className="traffic-panel archive-panel">
      <div className="traffic-row"><h3>{series[metric]} {byMonth?'по месяцам':'по годам'}</h3>
        {!!peak.value && <strong>Пик · {periodName(peak.period)} · {show(metric,peak.value)}</strong>}
      </div>
      <p aria-live="polite">{periodName(active.period)} · {show(metric,active.value??0)}</p>
      <div ref={chart} className="archive-chart">{points.map(({period,value})=>{
        const title=periodName(period);
        const label=value===null?'Нет данных':show(metric,value);
        return <button key={period} disabled={value===null} title={title+' · '+label}
          aria-label={title+' · '+label} aria-pressed={active.period===period}
          onClick={()=>setFocus(period)} onFocus={()=>setFocus(period)} onPointerEnter={e=>e.pointerType==='mouse' && value!==null && setFocus(period)}>
          <small>{value===null?'—':metric==='seconds'||value>9999?'':label}</small>
          <i style={{height: (value?Math.max(4,value*145/(peak.value||1)):2)+'px'}}/>
          <span>{byMonth&&!all?title.slice(0,3):title}</span>
        </button>
      })}</div>
      <p>Выберите показатель и столбец для просмотра значения. Охват учитывает {audience==='all'?'каждый гостевой браузер и каждый аккаунт':audience==='guest'?'каждый браузер':'каждый аккаунт'} один раз за период. Прочерк означает, что данных нет. <a href="https://db-ip.com/" target="_blank" rel="noreferrer">IP Geolocation by DB-IP</a></p>
    </div>
    <ArchivePlaces open={open} key={all?'all':year} data={data} audience={audience} year={all?'':year}/>
  </>;
}


const countryNames = typeof Intl.DisplayNames === 'function'
  ? new Intl.DisplayNames(['ru'],{type:'region'}) : undefined;
function locationName(code?:string|null){
  return code ? countryNames?.of(code) || code : '—';
}

function ArchivePlaces({data,audience,year,open}:{open:OpenPlace;data:HistoryData;audience:Audience;year:string}){
  const [rows,setRows]=useState<TrafficRow[]>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    const user=auth?.currentUser;
    if(!user)return;
    const controller=new AbortController();
    const since=year?Date.parse(year+'-01-01T00:00:00+03:00'):0;
    const end=year?Date.parse((Number(year)+1)+'-01-01T00:00:00+03:00'):Infinity;
    fetchReport(user,audience,since,controller.signal)
      .then(records=>resolveCities(records.filter(r=>(audience==='all'||r.audience===audience) && r.seen>=since && r.seen<end),controller.signal))
      .then(result=>{if(!controller.signal.aborted){setRows(result);setError(false)}})
      .catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>controller.abort();
  },[data,audience,year]);
  if(error)return <p>Не удалось загрузить географию визитов.</p>;
  return rows?<Places rows={rows} open={open} period={year||"Всё время"}/>:<p>Загружаем географию визитов…</p>;
}

function groupPlaces(rows:TrafficRow[]){
  const visits=new Map<string,TrafficRow>();
  for(const row of rows){
    const key=JSON.stringify([row.uid,row.visit]);
    const old=visits.get(key);
    const known=!!(row.city||row.country);
    if(!old || (known && (!old.city&&!old.country || row.seen>=old.seen))) visits.set(key,row);
  }
  const countries=new Map<string,TrafficRow[]>(),cities=new Map<string,TrafficRow[]>();
  for(const row of visits.values()){
    const {country,city}=row;
    const region=country?locationName(country):'';
    const place=city?.trim()?[city.trim(),region].filter(Boolean).join(', '):'';
    if(!countries.has(region))countries.set(region,[]);
    if(!cities.has(place))cities.set(place,[]);
    countries.get(region)!.push(row);
    cities.get(place)!.push(row);
  }
  return {countries,cities,total:visits.size};
}

function PlaceRanking({title,counts,total,select}:{title:string;counts:Map<string,TrafficRow[]>;total:number;select:(name:string,visits:TrafficRow[])=>void}){
  const [expanded,setExpanded]=useState(false);
  const items=[...counts].filter(([name])=>name).sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b,'ru'));
  const unknown=counts.get('')?.length||0;
  const percent=(n:number)=>n*100/total<0.1?'<0,1%':(n*100/total).toLocaleString('ru',{maximumFractionDigits:1})+'%';
  return <section className="traffic-panel place-ranking" aria-label={title}>
    <div className="traffic-row"><h3>{title} · {items.length}</h3><span>Визиты · доля</span></div>
    <ol>{items.slice(0,expanded?items.length:5).map(([name,visits])=>
      <li key={name}><button type="button" className="place-link" aria-haspopup="dialog" onClick={()=>select(name,visits)}>
        <span><span>{name}</span><b>{visits.length.toLocaleString('ru')} <small>{percent(visits.length)}</small></b></span>
        <span className="place-track" aria-hidden="true"><i style={{width:100*visits.length/total+'%'}}/></span>
      </button></li>)}</ol>
    {items.length>5&&<button type="button" className="admin-note" aria-expanded={expanded}
      onClick={()=>setExpanded(!expanded)}>{expanded?'Свернуть':'Показать все ('+items.length+')'}</button>}
    {unknown>0&&<div className="place-unknown"><span>Не определено</span><b>{unknown.toLocaleString('ru')} <small>{percent(unknown)}</small></b></div>}
  </section>;
}

function Places({rows,open,period}:{rows:TrafficRow[];open:OpenPlace;period:string}){
  const select=(name:string,visits:TrafficRow[])=>open({name,visits,period});
  const {countries,cities,total}=useMemo(()=>groupPlaces(rows),[rows]);
  return <section className="traffic-places" aria-label="География визитов">
    <h3>География визитов</h3>
    {!total?<p>За этот период визитов нет.</p>:<>
      <p>Всего визитов за период · {total.toLocaleString('ru')}. Каждый визит учитывается один раз по последнему известному месту подключения. Город определяется приблизительно. Нажмите на страну или город, чтобы увидеть посетителей.</p>
      <div className="traffic-top">
        <PlaceRanking select={select} title="Страны" counts={countries} total={total}/>
        <PlaceRanking select={select} title="Города" counts={cities} total={total}/>
      </div>
    </>}
  </section>;
}

function PlaceVisitors({selection,audience,label,email,close}:{
  selection:PlaceSelection;audience:Audience;label:(uid:string)=>string;email:(uid:string)=>string;close:()=>void
}){
  const dialog=React.useRef<HTMLDialogElement>(null);
  const [query,setQuery]=useState('');
  useEffect(()=>{
    const el=dialog.current;
    el?.showModal();
    return ()=>el?.close();
  },[]);
  const people=useMemo(()=>{
    const grouped=new Map<string,{count:number;last:number;cities:Set<string>}>();
    for(const {uid,seen,city} of selection.visits){
      const person=grouped.get(uid)??{count:0,last:0,cities:new Set<string>()};
      person.count++;
      person.last=Math.max(person.last,seen);
      if(city?.trim())person.cities.add(city.trim());
      grouped.set(uid,person);
    }
    return [...grouped].sort((a,b)=>b[1].last-a[1].last);
  },[selection]);
  const filtered=people.filter(([uid])=>(label(uid)+' '+email(uid)).toLowerCase().includes(query.trim().toLowerCase()));
  return <dialog className="note-dialog place-visitors" ref={dialog} onCancel={close} aria-labelledby="place-heading">
    <div className="traffic-row"><h2 id="place-heading">{selection.name}</h2><button type="button" onClick={close}>Закрыть</button></div>
    <p>{selection.period} · {audience==='all'?'Все посетители':audience==='guest'?'Гости':'Зарегистрированные'} · {people.length} · Визиты · {selection.visits.length}</p>
    <input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Поиск по посетителям"
      placeholder={audience==='all'?'Гость, имя или почта':audience==='guest'?'Номер гостя':'Имя или почта'}/>
    <ul>{filtered.map(([uid,v])=>{
      const name=label(uid),mail=email(uid);
      return <li key={uid}>
        <div><b>{name}</b>{mail&&mail!==name&&<div>{mail}</div>}
          {v.cities.size>0&&<div>{[...v.cities].join(', ')}</div>}</div>
        <div><b>Визиты · {v.count}</b><div>Последний · {stamp(v.last)} МСК</div></div>
      </li>;
    })}</ul>
    {!filtered.length&&<p>Никого не найдено</p>}
  </dialog>;
}

function NetworkHistory({audience,label,uid,close}:{audience:Audience;label:(uid:string)=>string;uid?:string;close:()=>void}){
  const dialog=React.useRef<HTMLDialogElement>(null);
  const [pages,setPages]=useState<Cursor[]>([[0,0]]);
  const offset=pages[pages.length-1];
  const [retry,setRetry]=useState(0);
  const [page,setPage]=useState<NetworkPage>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    dialog.current?.showModal();
    return ()=>dialog.current?.close();
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);setPage(undefined);
    const user=auth?.currentUser;
    if(!user){setError(true);return}
    fetchNetwork(user,audience,uid,offset,controller.signal)
      .then(async result=>{
        if(controller.signal.aborted)return;
        setPage(result);
        const rows=await resolveCities(result.rows,controller.signal);
        if(!controller.signal.aborted)setPage({...result,rows});
      })
      .catch(()=>{if(!controller.signal.aborted)setError(true)});
    return ()=>controller.abort();
  },[audience,uid,offset,retry]);
  return <dialog className="note-dialog guest-network" ref={dialog} onCancel={close} aria-labelledby="guest-ip-heading">
    <div className="traffic-row">
      <h2 id="guest-ip-heading">История IP · {uid?label(uid):audience==='all'?'Все посетители':audience==='guest'?'Все гости':'Все аккаунты'}</h2>
      <button onClick={close}>Закрыть</button>
    </div>
    <p>За всё время с начала сбора IP. Время московское. Город и страна определяются по IP приблизительно. При использовании VPN может отображаться город сервера. Прочерк означает, что данных нет.</p>
    {error?<p role="alert">Не удалось загрузить историю. <button onClick={()=>setRetry(n=>n+1)}>Повторить</button></p>:
      !page?<p>Загрузка…</p>:!page.rows.length?<p>Адресов пока нет.</p>:
      <div className="traffic-scroll"><table>
        <thead><tr>{!uid&&<th>{audience==='all'?'Посетитель':audience==='guest'?'Гость':'Аккаунт'}</th>}<th>IP-адрес</th><th>Страна</th><th>Город</th><th>Источник</th><th>Первый запрос</th><th>Последний запрос</th></tr></thead>
        <tbody>{page.rows.map((r,i)=><tr key={i}>
          {!uid&&<td>{label(r.uid)}</td>}<td><code>{r.ip||'—'}</code></td>
          <td>{locationName(r.country)}</td><td>{r.city||'—'}</td><td>{r.source||'—'}</td>
          <td>{stamp(r.firstSeen)}</td><td>{stamp(r.lastSeen)}</td>
        </tr>)}</tbody>
      </table></div>}
    <div className="note-actions">
      {pages.length>1&&<button onClick={()=>setPages(p=>p.slice(0,-1))}>Назад</button>}
      {!!page?.next&&<button onClick={()=>setPages(p=>[...p,page.next!])}>Далее</button>}
    </div>
  </dialog>;
}


export function TrafficReport({ directory, accounts, audience, reload, days, setDays }: { directory:Directory; reload:number; days:number; setDays:(n:number)=>void; accounts: AdminUserStatsRow[]; audience: Audience }) {

  const [now, setNow] = useState(Date.now);
  const [records, setRecords] = useState<TrafficRow[]>([]);
  const [status, setStatus] = useState<'loading'|'ready'|'error'|'blocked'>('loading');
  const [place,setPlace]=useState<PlaceSelection>();
  const [network,setNetwork]=useState<string|null>(null);
  const [search, setSearch] = useState('');
  const [retry, setRetry] = useState(0);
  const [history,setHistory]=useState<HistoryData>();
  const archive=days>30;
  const ticks = useMemo(() => timeline(days>30?1:days,now), [days,now]);
  const start = archive ? 0 : ticks[0];
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const user = auth?.currentUser;
    if (!user) { setStatus('blocked'); return; }
    const controller = new AbortController();
    let running = false;
    async function refresh() {
      if (!user || running || controller.signal.aborted) return;
      running = true;
      try {
        if (archive) {
          const result = await fetchHistory(user,audience,controller.signal);
          if (!controller.signal.aborted) setHistory(result);
        } else {
          const data = await fetchReport(user, audience, start, controller.signal);
          if (!controller.signal.aborted) {
            setRecords(data);
            setStatus('ready');
            const enriched=await resolveCities(data,controller.signal);
            if(!controller.signal.aborted)setRecords(enriched);
          }
        }
        if (!controller.signal.aborted) {
          setStatus('ready');
        }
      } catch (error) {
        if (!controller.signal.aborted) setStatus(error instanceof Error && error.message === 'blocked' ? 'blocked' : 'error');
      } finally { running = false; }
    }
    if (!archive) setStatus('loading');
    void refresh();
    const id = window.setInterval(() => { if (!document.hidden) void refresh(); }, archive?120000:30000);
    return () => { controller.abort(); clearInterval(id); };
  }, [start,retry,audience,archive,reload]);
  const periodRows=useMemo(()=>archive?[]:records.filter(r=>(audience==='all'||r.audience===audience)&&r.seen>=start),[archive,records,audience,start]);
  const stats = useMemo(() => summarize(periodRows,ticks,now), [periodRows,ticks,now]);
  const guests = audience === 'guest';
  const combined = audience === 'all';
  const guestCount=stats.people.filter(([uid])=>isGuest(audience,uid)).length;
  const names = new Map(accounts.map(a => [a.uid, a]));
  const label = (uid: string) => isGuest(audience,uid) ? 'Гость #'+rawId(uid).slice(0,8) :
    names.get(uid)?.displayName || directory.profiles?.get(uid)?.name || names.get(uid)?.email || directory.profiles?.get(uid)?.email || 'Аккаунт #'+uid.slice(0,8);
  const sort=useUserSort(guests||combined);
  const fields=([uid,v]:typeof stats.people[number])=>({
    uid,recent:v.seen,duration:v.seconds,first:directory.profiles?.get(uid)?.firstSeen,
    registered:directory.profiles?.get(uid)?.registered||names.get(uid)?.createdAtMs||null
  });
  const list = stats.people.filter(([uid,v]) => (label(uid) + ' ' + (v.city||'') + ' ' + (v.source||'') + ' ' + locationName(v.country) + ' ' + (names.get(uid)?.email || directory.profiles?.get(uid)?.email || '') + (directory.profiles?.get(uid)?.telegram?' @'+directory.profiles.get(uid)?.telegram:'') + ' ' + (directory.profiles?.get(uid)?.note||'')).toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>sort.compare(fields(a),fields(b)));
  const max = Math.max(1,...stats.bars);
  const metrics = [['Посетители',stats.people.length],['Визиты',stats.visits],['Онлайн · 2 мин',stats.online],['Время активности',time(stats.seconds)],['Открыто синтезов',stats.organic],['Открыто цепочек',stats.inorganic],['Отмечено решёнными',stats.solved],['Экспорт PDF',stats.pdf]];
  return <section className="traffic">
    <div className="traffic-row"><h2>{combined?'Общая статистика':guests ? 'Активность гостей' : 'Активность аккаунтов'}</h2>
      <div className="traffic-toggle">{[1,7,30,365,999].map((n,i)=><button key={n} aria-pressed={days===n} onClick={()=>{if((n>30)!==archive)setStatus('loading');setDays(n)}}>{['24 часа','7 дней','30 дней','Год','Всё время'][i]}</button>)}</div>
    </div>
    {combined&&<p className="traffic-total-note">Гостевые браузеры и аккаунты считаются отдельно. Один человек может попасть в обе группы, если он заходил до и после входа в аккаунт.</p>}
    <div className="traffic-row guest-origin">
      <p>Страна, примерный город и источник последнего визита за период. История IP доступна за всё время с начала сбора. <a href="https://db-ip.com/" target="_blank" rel="noreferrer">IP Geolocation by DB-IP</a></p>
      <button type="button" className="admin-note" onClick={()=>setNetwork('')}>{combined?'История IP всех посетителей':guests?'История IP всех гостей':'История IP всех аккаунтов'}</button>
    </div>
    {place&&<PlaceVisitors selection={place} audience={audience} label={label}
      email={uid=>isGuest(audience,uid)?'':names.get(uid)?.email||directory.profiles?.get(uid)?.email||''} close={()=>setPlace(undefined)}/>}
    {network!==null&&<NetworkHistory audience={audience} label={label} uid={network||undefined} close={()=>setNetwork(null)}/>}
    {status==='loading' ? <p>Загрузка отчёта…</p> : status!=='ready' ? <p role="alert">{status==='blocked' ? 'Войдите под подтверждённым аккаунтом администратора, чтобы открыть отчёт.' : 'Не удалось получить данные. Проверьте подключение.'} <button onClick={()=>setRetry(x=>x+1)}>Повторить</button></p> : archive ? history && <ArchiveChart open={setPlace} data={history} all={days===999} audience={audience}/> : <>
      <div className="people-jumps"><button type="button" onClick={()=>document.getElementById('visitor-list')?.scrollIntoView()}>К посетителям за период · {stats.people.length}</button></div>
      <p>Обновление каждые 30 секунд. Визит начинается в новой вкладке или после 30 минут бездействия. Онлайн — активность за последние две минуты.</p>
      <div className="traffic-metrics">{metrics.map(([title,value])=><div key={title}><span>{title}</span><b>{value}</b></div>)}</div>
      {combined&&<p className="traffic-total-note"><strong>Гостевые браузеры · {guestCount}</strong>　<strong>Аккаунты · {stats.people.length-guestCount}</strong></p>}
      {(guests||combined) && <p className="traffic-conversion">Гости, создавшие аккаунт в той же вкладке ·  <strong>{stats.converted} из {guestCount} · {guestCount ? (100*stats.converted/guestCount).toLocaleString('ru',{maximumFractionDigits:1})+'%' : '—'}</strong></p>}
      <div className="traffic-panel"><h3>{combined?'Охват':'Уникальные посетители'} {days===1?'по часам':'по дням'}</h3>
        <div className="traffic-chart">{ticks.map((t,i)=>{
          const date = new Date(t);
          const title = days===1 ? date.getHours()+':00' : date.toLocaleDateString('ru',{day:'2-digit',month:'2-digit'});
          return <div key={t} title={title+' · '+stats.bars[i]}><small>{stats.bars[i]||''}</small><i style={{height: (2+stats.bars[i]*78/max)+'px'}}/><span>{days===7 || i% (days===1?4:5)===0 ? title : ''}</span></div>;
        })}</div>
      </div>
      <Places rows={periodRows} open={setPlace} period={days===1?"24 часа":days===7?"7 дней":"30 дней"}/>
      <div className="traffic-top">{([['Синтезы и цепочки',stats.chains],['Элементы',stats.elements]] as const).map(([name,items])=>
        <div className="traffic-panel" key={name}><h3>{name} · топ-5</h3>{items.length===0 && <p>Пока нет открытий</p>}
          {items.map(([id,n])=><div className="traffic-row" key={id}><span>{id}</span><b>{n}</b></div>)}</div>)}</div>
      <PeopleList id="visitor-list" title="Посетители за период" rows={list} uid={row=>row[0]}
        resetKey={search+':'+days} sort={sort}
        empty={!stats.people.length?'За этот период данных пока нет.':undefined}
        controls={<input type="search" value={search} aria-label="Найти посетителя"
          placeholder={guests?'Гость, город или сайт':'Имя, почта, Telegram или город'} onChange={e=>setSearch(e.target.value)}/>}>
        {([uid,v])=>{
          const guest=isGuest(audience,uid)
          const profile=directory.profiles?.get(uid)
          const email=names.get(uid)?.email||profile?.email
          return <>
            <div className="people-id">
              <strong>{label(uid)}</strong>
              {!guest&&<>
                {email!==label(uid)&&<small>{email}</small>}
                <TelegramLink name={profile?.telegram}/>
                <div><AccountStatus uid={uid} rank={sort.rank} identity={email||uid}/></div>
              </>}
              <ProfileDates guest={guest} profile={profile} created={names.get(uid)?.createdAtMs}/>
            </div>
            <div className="people-data">
              <Metrics values={[['Визиты',v.visits.size],['Время',time(v.seconds)],['Открыто',v.opened],['Решено',v.solved],['PDF',v.pdf]]}/>
              <small>Последняя активность · {stamp(v.seen)}</small>
              <div>{[v.city,v.country && locationName(v.country)].filter(Boolean).join(', ')||'—'} · {v.source||'—'}</div>
            </div>
            <div className="people-actions">
              <button type="button" className="admin-note" onClick={()=>setNetwork(uid)}>История IP</button>
              {directory.note(uid,label(uid))}
            </div>
          </>
        }}
      </PeopleList>
    </>}
  </section>;
}
