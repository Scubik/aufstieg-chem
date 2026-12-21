import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { collection, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { incrementUserStat } from '../data/cloudSync';
import { db } from '../firebase';
import { choice, choose, reportingReady, startReporting, watchChoice, type Audience, type TrafficRow } from '../data/traffic';
import type { AdminUserStatsRow } from '../types/models';
import '../styles/traffic.css';

export function useTraffic(user: User | null, ready: boolean) {
  const consent = useSyncExternalStore(watchChoice, choice);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (ready) void reportingReady().then(setAvailable);
  }, [ready]);
  useEffect(() => {
    if (ready && available) return startReporting(user);
  }, [user, ready, consent, available]);
  useEffect(() => {
    if (!user || !db || consent !== 'yes') return;
    const key = 'aufstieg_session_' + user.uid;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { return; }
    void incrementUserStat(user.uid, 'sessionsCount');
  }, [user, consent]);
  return available || Boolean(user);
}

export function TrafficConsent({ settings = false }: { settings?: boolean }) {
  const consent = useSyncExternalStore(watchChoice, choice);
  const [edit, setEdit] = useState(false);
  if (settings && !consent) return null;
  if (!settings && consent) return null;
  if (consent && !edit) return settings ? <button className="traffic-preference" onClick={() => setEdit(true)}>
    Аналитика · {consent === 'yes' ? 'включена' : 'выключена'} · Изменить
  </button> : null;
  return <section className="traffic-consent" aria-label="Необязательная аналитика">
    <strong>Поможете улучшить сайт?</strong>
    <p>С вашего разрешения в Firebase будут сохраняться посещения, время активности, открытые цепочки и элементы, отметки о решении и экспорт PDF. У гостей — случайный идентификатор браузера и факт регистрации, у вошедших — связь с аккаунтом.</p>
    <p>Выбор можно изменить в настройках. Отказ не влияет на доступ и синхронизацию прогресса.</p>
    <div><button onClick={() => { choose('no'); setEdit(false); }}>Отказаться</button>
    <button onClick={() => { choose('yes'); setEdit(false); }}>Разрешить</button></div>
  </section>;
}

const time = (s: number) => s >= 3600 ? Math.floor(s/3600) + ' ч ' + Math.floor(s%3600/60) + ' мин'
  : s >= 60 ? Math.floor(s/60) + ' мин ' + s%60 + ' с' : s + ' с';

function readCounts(value: unknown): Record<string, number> {
  try {
    const map = JSON.parse(String(value));
    if (map && typeof map === 'object' && !Array.isArray(map)) return map;
  } catch { /* ignore malformed data */ }
  return {};
}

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
  const visitors = new Map<string, { visits: Set<string>; seconds: number; opened: number; solved: number; pdf: number; seen: number; converted: boolean }>();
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
    person.seen = Math.max(person.seen, row.seen);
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

export function TrafficReport({ accounts, audience }: { accounts: AdminUserStatsRow[]; audience: Audience }) {
  const [days, setDays] = useState(7);
  const [now, setNow] = useState(Date.now);
  const [records, setRecords] = useState<TrafficRow[]>([]);
  const [status, setStatus] = useState<'loading'|'ready'|'error'|'blocked'>('loading');
  const [search, setSearch] = useState('');
  const [retry, setRetry] = useState(0);
  const ticks = useMemo(() => timeline(days,now), [days,now]);
  const start = ticks[0];
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!db) { setStatus('error'); return; }
    setStatus('loading');
    return onSnapshot(query(collection(db,'visits'), where('seen','>=',Timestamp.fromMillis(start))), snapshot => {
      setRecords(snapshot.docs.map(d => {
        const data = d.data();
        return { ...data, chains: readCounts(data.chains), elements: readCounts(data.elements), seen: data.seen?.toMillis() || 0, converted: data.converted === true } as TrafficRow;
      }));
      setStatus('ready');
    }, error => setStatus(error.code === 'permission-denied' ? 'blocked' : 'error'));
  }, [start,retry]);
  const stats = useMemo(() => summarize(records.filter(r => r.audience === audience && r.seen >= start),ticks,now), [records,audience,ticks,now,start]);
  const guests = audience === 'guest';
  const names = new Map(accounts.map(a => [a.uid, a]));
  const label = (uid: string) => (guests ? 'Гость #' : names.get(uid)?.displayName || names.get(uid)?.email || 'Аккаунт #') + (guests || !names.get(uid) ? uid.slice(0,8) : '');
  const list = stats.people.filter(([uid]) => (label(uid) + ' ' + (names.get(uid)?.email || '')).toLowerCase().includes(search.trim().toLowerCase()));
  const max = Math.max(1,...stats.bars);
  const metrics = [['Посетители',stats.people.length],['Визиты',stats.visits],['Онлайн · 2 мин',stats.online],['Время активности',time(stats.seconds)],['Открыто синтезов',stats.organic],['Открыто цепочек',stats.inorganic],['Отмечено решёнными',stats.solved],['Экспорт PDF',stats.pdf]];
  return <section className="traffic">
    <div className="traffic-row"><h2>{guests ? 'Активность гостей' : 'Активность аккаунтов'}</h2>
      <div className="traffic-toggle">{[1,7,30].map((n,i)=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{['24 часа','7 дней','30 дней'][i]}</button>)}</div>
    </div>
    {status==='loading' ? <p>Загрузка отчёта…</p> : status!=='ready' ? <p role="alert">{status==='blocked' ? 'Новые отчёты пока недоступны. Требуется доступ к коллекции visits в Firestore.' : 'Не удалось получить данные. Проверьте подключение.'} <button onClick={()=>setRetry(x=>x+1)}>Повторить</button></p> : <>
      <p>Только с согласия на аналитику. Визит начинается в новой вкладке или после 30 минут бездействия. Онлайн — активность за последние две минуты.</p>
      <div className="traffic-metrics">{metrics.map(([title,value])=><div key={title}><span>{title}</span><b>{value}</b></div>)}</div>
      {guests && <p className="traffic-conversion">Гости, создавшие аккаунт в той же вкладке ·  <strong>{stats.converted} из {stats.people.length} · {stats.people.length ? (100*stats.converted/stats.people.length).toLocaleString('ru',{maximumFractionDigits:1})+'%' : '—'}</strong></p>}
      <div className="traffic-panel"><h3>Уникальные посетители {days===1?'по часам':'по дням'}</h3>
        <div className="traffic-chart">{ticks.map((t,i)=>{
          const date = new Date(t);
          const title = days===1 ? date.getHours()+':00' : date.toLocaleDateString('ru',{day:'2-digit',month:'2-digit'});
          return <div key={t} title={title+' · '+stats.bars[i]}><small>{stats.bars[i]||''}</small><i style={{height: (2+stats.bars[i]*78/max)+'px'}}/><span>{days===7 || i% (days===1?4:5)===0 ? title : ''}</span></div>;
        })}</div>
      </div>
      <div className="traffic-top">{([['Синтезы и цепочки',stats.chains],['Элементы',stats.elements]] as const).map(([name,items])=>
        <div className="traffic-panel" key={name}><h3>{name} · топ-5</h3>{items.length===0 && <p>Пока нет открытий</p>}
          {items.map(([id,n])=><div className="traffic-row" key={id}><span>{id}</span><b>{n}</b></div>)}</div>)}</div>
      <div className="traffic-row"><h3>Посетители за период</h3><input type="search" value={search} aria-label="Найти посетителя" placeholder={guests?'Номер гостя':'Имя или почта'} onChange={e=>setSearch(e.target.value)}/></div>
      <div className="traffic-scroll"><table><thead><tr>{[guests?'Гость':'Аккаунт','Визиты','Время','Открыто','Решено','PDF','Последняя активность'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{list.map(([uid,v])=><tr key={uid}><td>{label(uid)}</td><td>{v.visits.size}</td><td>{time(v.seconds)}</td><td>{v.opened}</td><td>{v.solved}</td><td>{v.pdf}</td><td>{new Date(v.seen).toLocaleString('ru')}</td></tr>)}</tbody></table>
        {!list.length && <p>{search?'Никого не найдено':'За этот период данных пока нет.'}</p>}</div>
    </>}
  </section>;
}
