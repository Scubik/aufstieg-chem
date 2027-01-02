import { CustomSelect } from '../components/CustomSelect';
import React, { useEffect, useState } from 'react';
import { Bookmark, CalendarPlus, ChevronLeft, ChevronRight, ExternalLink, Search, X } from 'lucide-react';
import {events, levels, types, type Round} from './season';
import './calendar.css';

function stage(r:Round) {
  if(r.kind!==3) return ['Рег','Отб','Фин'][r.kind];
  return ({Ш:'ШЭ',М:'МЭ',Р:'РЭ',З:'ЗЭ'} as Record<string,string>)[r.label[0]] || 'ВсОШ';
}
const stamp = (d:Date)=>d.toISOString().slice(0,10);
const nowMSK = ()=>new Date(Date.now()+10800000).toISOString();
const shift = (iso:string,n:number)=>stamp(new Date(Date.parse(iso)+n*86400000));
const monthName = (date:string)=>new Date(date).toLocaleDateString('ru',{month:'long',year:'numeric',timeZone:'UTC'}).replace(' г.','');
const format = (date:string)=>new Date(date).toLocaleDateString('ru',{day:'numeric',month:'short',timeZone:'UTC'}).replace('.','');
const key='aufstieg-calendar-26';
const first='2026-09',last='2027-04';
const clampMonth = (m:string)=>m<first?first:m>last?last:m;
const normalize=(s:string)=>s.toLowerCase().replace(/ё/g,'е').trim();
const finish=(e:Round)=>e.end+'T'+(e.time || '23:59')+':59';
const dateText=(e:Round)=>format(e.start)+(e.end===e.start?'':' – '+format(e.end));
function saveEvent(e:Round) {
  const clean=(s:string)=>s.replace(/[-:]/g,'').slice(0,15);
  const moment=e.time?clean(new Date(e.start+'T'+e.time+':00+03:00').toISOString())+'Z':'';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Aufstieg//Chemistry//RU','BEGIN:VEVENT',
    'UID:'+e.key+'-2627@scubik.github.io','DTSTAMP:'+clean(new Date().toISOString())+'Z',
    ...(moment?['DTSTART:'+moment]:['DTSTART;VALUE=DATE:'+clean(e.start),'DTEND;VALUE=DATE:'+clean(shift(e.end,1))]),
    'SUMMARY:'+e.name+' · '+e.label,'URL:'+e.site,'DESCRIPTION:'+(e.note||'')+' '+e.source,'END:VEVENT','END:VCALENDAR',''];
  const body=lines.map(l=>l.replace(/,/g,'\\,').replace(/(.{32})(?=.)/gu,'$1\r\n ')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}));
  a.download='Aufstieg-'+e.key+'.ics';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

const olympiads=[...new Map(events.map(e=>[String(e.id),e.name])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'ru'));
export function OlympiadCalendar({isAdmin = false}: {isAdmin?: boolean}){
  const [contest,setContest]=useState('');
  const [now,setNow]=useState(nowMSK);
  const today=now.slice(0,10);
  const [month,setMonth]=useState(clampMonth(today.slice(0,7)));
  const [day,setDay]=useState('');
  const [peek,setPeek]=useState('');
  const [mode,setMode]=useState(now.slice(0,10)>events[events.length-1].end?1:0);
  const [level,setLevel]=useState('');
  const [grade,setGrade]=useState('');
  const [kind,setKind]=useState('');
  const [query,setQuery]=useState('');
  const [saved,setSaved]=useState<string[]>(()=>{
    try { const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a:[]; } catch{return [];}
  });
  const [volatile,setVolatile]=useState(false);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(nowMSK()),30000);
    return ()=>clearInterval(timer);
  },[]);
  const toggle=(id:string)=>{
    const next=saved.includes(id)?saved.filter(k=>k!==id):[...saved,id];
    setSaved(next);
    try {localStorage.setItem(key,JSON.stringify(next));} catch {setVolatile(true);}
  };
  const filter=events.filter(e=>(!contest||String(e.id)===contest)&&(!level||e.level===+level)&&(!grade||e.grade<=+grade)&&
    (!kind||e.kind===+kind)&&normalize(e.name+' '+e.label+' '+(e.note||'')).includes(normalize(query))&&
    (mode!==2||saved.includes(e.key)));
  const onDay=(d:string)=>filter.filter(e=>e.start<=d&&e.end>=d);
  const preview=peek.startsWith(month)?peek:day;
  const details=preview?onDay(preview):[];
  const list=day?onDay(day):filter.filter(e=>mode!==0||finish(e)>=now);
  const months=[...new Set(list.map(e=>e.start.slice(0,7)))];
  const start=month+'-01';
  const next=shift(start,32).slice(0,7);
  const totalDays=+shift(next+'-01',-1).slice(-2);
  const choose=(date:string)=>{setDay(day===date?'':date);};
  const move=(m:string)=>{setMonth(m);setDay('');};
  const pick=(id:string)=>{
    setContest(id);
    setDay('');
    if (!id) {setMode(0);setMonth(clampMonth(today.slice(0,7)));return;}
    setQuery('');setKind('');setGrade('');setLevel('');setMode(1);
    const matches=events.filter(e=>String(e.id)===id);
    setMonth((matches.find(e=>finish(e)>=now)||matches[0]).start.slice(0,7));
  };
  const reset=()=>{setContest('');setQuery('');setLevel('');setGrade('');setKind('');setMode(1);setDay('');};
  const upcoming=filter.find(e=>finish(e)>=now);
  return <div className="v2-scroll"><div className="v2-container oc">
    <div className="oc-title"><h1 className="v2-page-title">Календарь олимпиад</h1><span>2026 / 27</span></div>
    <div className="oc-toolbar">
      <CustomSelect
        className="oc-contest"
        ariaLabel="Олимпиада"
        value={contest}
        onChange={(val) => pick(val)}
        options={[
          { value: '', label: 'Все олимпиады' },
          ...olympiads.map(([id, name]) => ({ value: String(id), label: String(name) })),
        ]}
      />
      <label><Search size={17}/><input aria-label="Поиск олимпиад" type="search" placeholder="Найти олимпиаду" value={query} onChange={e=>{setQuery(e.target.value);setDay('');}}/></label>
      <CustomSelect
        ariaLabel="Класс"
        value={grade}
        onChange={(val) => { setGrade(val); setDay(''); }}
        options={[
          { value: '', label: 'Все классы' },
          ...[5,6,7,8,9,10,11].map((n) => ({ value: String(n), label: `${n} класс` })),
        ]}
      />
      <CustomSelect
        ariaLabel="Уровень"
        value={level}
        onChange={(val) => { setLevel(val); setDay(''); }}
        options={[
          { value: '', label: 'Все уровни' },
          ...levels.map((t, i) => ({ value: String(i), label: t })),
        ]}
      />
      <CustomSelect
        ariaLabel="Этап"
        value={kind}
        onChange={(val) => { setKind(val); setDay(''); }}
        options={[
          { value: '', label: 'Все этапы' },
          ...types.map((t, i) => ({ value: String(i), label: t })),
        ]}
      />
    </div>
    <div className="oc-layout">
      <aside>
        <div className="oc-month">
          <div className="oc-nav">
            <button disabled={month===first} aria-label="Предыдущий месяц" onClick={()=>move(shift(start,-1).slice(0,7))}><ChevronLeft size={17}/></button>
            <b>{monthName(start)}</b>
            <button disabled={month===last} aria-label="Следующий месяц" onClick={()=>move(next)}><ChevronRight size={17}/></button>
          </div>
          {contest && <div className="oc-months">{[...new Set(filter.map(e=>e.start.slice(0,7)))].map(m=>
            <button key={m} aria-pressed={month===m} onClick={()=>move(m)}>{monthName(m+'-01')}</button>)}</div>}
          <div className="oc-grid">
            {['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=><span key={d}>{d}</span>)}
            {Array.from({length:totalDays},(_,i)=>{
              const d=shift(start,i), rows=onDay(d).sort((a,b)=>Number(b.start===d||b.end===d)-Number(a.start===d||a.end===d));
              const first=rows[0];
              return <button key={d} disabled={!rows.length} style={i?undefined:{gridColumn:(new Date(start).getUTCDay()+6)%7+1}}
                aria-label={format(d)+' · '+rows.map(r=>r.name+' — '+r.label).join(', ')} aria-pressed={day===d} aria-current={d===today?'date':undefined}
                onMouseEnter={()=>setPeek(d)} onMouseLeave={()=>setPeek('')}
                onFocus={()=>setPeek(d)} onBlur={()=>setPeek('')}
                onClick={()=>{setPeek('');choose(d);}}>{i+1}
                {first && <span aria-hidden="true"><b data-type={first.kind}>{stage(first)}</b>{rows.length>1 && <small>+{rows.length-1}</small>}</span>}
              </button>;
            })}
          </div>
          {details.length>0 && <div className="oc-peek">
            <strong>{format(preview)}</strong>
            {details.map(r=><div key={r.key}><b data-type={r.kind}>{stage(r)}</b>{r.name} · {r.label}</div>)}
          </div>}
          <div className="oc-legend">{types.map((t,i)=><span key={t}><i data-type={i}/>{['Рег','Отб','Фин','Этапы'][i]} · {t}</span>)}</div>
          <button className="oc-today" onClick={()=>{move(clampMonth((filter.find(e=>finish(e)>=now)?.start||today).slice(0,7)));setMode(0);}}>К ближайшим событиям</button>
        </div>
        <p>Время московское. Перед поездкой проверьте расписание у организатора.</p>
        {isAdmin && <p><a href="https://github.com/Scubik/aufstieg-chem/actions/workflows/calendar-review.yml"
          target="_blank" rel="noopener noreferrer" style={{color:'var(--v2-accent-text)'}}>
          Отчёты сверки дат <ExternalLink size={13} aria-hidden="true"/>
        </a></p>}
      </aside>
      <main>
        <div className="oc-tabs">{['Ближайшие','Весь сезон','Избранное'].map((t,i)=><button key={t} aria-pressed={mode===i&&(!day||i===2)}
          onClick={()=>{setMode(i);setDay('');}}>{i===2&&<Bookmark size={14}/>}{t}{i===2&&saved.length>0?' · '+saved.length:''}</button>)}</div>
        {contest && <button className="oc-date" onClick={()=>pick('')} aria-label="Сбросить выбор олимпиады">{olympiads.find(([id])=>id===contest)?.[1]} · {list.length} <X size={15}/></button>}
        {mode===2 && <p>{volatile?'Закладки доступны до закрытия страницы.':'Избранное хранится в этом браузере.'}</p>}
        {day && <button className="oc-date" onClick={()=>setDay('')}>{format(day)} · {day.slice(0,4)} <X size={15}/></button>}
        {!list.length && <div className="oc-empty">{mode===2&&!saved.length?'Нажмите на закладку у события, чтобы сохранить его здесь.':'Подходящих событий нет.'}
          <button onClick={reset}>Показать весь сезон</button></div>}
        {months.map(m=><section key={m}>
          <h2>{monthName(m+'-01')} <small>{list.filter(e=>e.start.startsWith(m)).length}</small></h2>
          {list.filter(e=>e.start.startsWith(m)).map(e=>{
            const past=finish(e)<now;
            const days=Math.round((Date.parse(e.start)-Date.parse(today))/86400000);
            const starred=saved.includes(e.key);
            return <article key={e.key} data-next={!day&&mode===0&&e===upcoming} data-type={e.kind}>
              <div className="oc-stamp"><b>{+e.start.slice(-2)}</b><span>{new Date(e.start).toLocaleDateString('ru',{weekday:'short',timeZone:'UTC'})}</span></div>
              <div className="oc-body">
                <div className="oc-tags"><strong>{types[e.kind]}</strong>{e.level!==0&&<span>{levels[e.level]}</span>}<span>{e.grade}–11 кл.</span></div>
                <h3>{contest?e.label:e.name}</h3>
                {!contest && <div className="oc-label">{e.label}</div>}
                <div className="oc-when">{dateText(e)}{e.time?' · '+e.time+' мск':''}
                  {!past && days<=7 && <b>{days<0?'Идёт сейчас':days===0?'Сегодня':days===1?'Завтра':'Через '+days+' дн.'}</b>}
                </div>
                {e.note && <p>{e.note}</p>}
              </div>
              <button className="oc-star" aria-label={(starred?'Убрать из избранного · ':'В избранное · ')+e.name} aria-pressed={starred} onClick={()=>toggle(e.key)}><Bookmark size={18} fill={starred?'currentColor':'none'}/></button>
              <footer>
                <a target="_blank" rel="noopener noreferrer" href={e.site}>Сайт олимпиады <ExternalLink size={13}/></a>
                {!past&&<button title="Скачать событие в формате .ics" onClick={()=>saveEvent(e)}><CalendarPlus size={15}/>В календарь</button>}
              </footer>
            </article>;
          })}
        </section>)}
      </main>
    </div>
  </div></div>;
}
