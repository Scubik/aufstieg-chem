import React, {useCallback,useEffect,useState} from 'react';
import {Check,Flame,Snowflake,Trophy} from 'lucide-react';
import type {User} from 'firebase/auth';
import './streak.css';

const DAY=86400000;
const date=()=>Math.floor((Date.now()+10800000)/DAY);
const storage='aufstieg-guest-practice-v1';
function localDays():number[] {
  try {
    const days=JSON.parse(localStorage.getItem(storage)||'[]');
    return Array.isArray(days)?days.filter(Number.isInteger):[];
  } catch {return [];}
}

export function measure(days:number[],today:number){
  const done=new Set(days.filter(d=>Number.isInteger(d)&&d<=today));
  const frozen=new Set<number>();
  let best=0,run=0,last=-Infinity;
  let freezeDay:number|null=null;
  for(const d of [...done].sort((a,b)=>a-b)){
    if(d===last+2 && freezeDay===null){
      freezeDay=last+1;
      frozen.add(freezeDay);
    }else if(d!==last+1){
      run=0;
      freezeDay=null;
    }
    // Count only completed days, including the first day after a protected gap.
    run++;
    best=Math.max(run,best);
    last=d;
  }
  // Keep the flame alive throughout the return day, even before today's activity.
  if(last===today-2 && freezeDay===null){
    freezeDay=today-1;
    frozen.add(freezeDay);
  }else if(last<today-1){
    run=0;
    freezeDay=null;
  }
  const monday=today-((today+3)%7);
  return {current:run,best,done,frozen,freezeDay,today,monday};
}
export function useStreak(user:User|null,ready:boolean){
  const uid=user?.uid || '';
  const [snapshot,setSnapshot]=useState<{uid:string;days:number[];labs?:string[]}>();
  const [error,setError]=useState('');
  const [today,setToday]=useState(date);
  const read=useCallback(async(chain=false, solvedId?:string)=>{
    if(!ready)return;
    const day=date(); setToday(day);
    if(!user){
      const days=localDays();
      if(chain && !days.includes(day)){
        days.push(day);
        try {localStorage.setItem(storage,JSON.stringify(days));}catch{setError('Запись недоступна в этом браузере.');}
      }
      setSnapshot({uid,days});
      return;
    }
    const cache='aufstieg-lab-credit.'+uid;
    let pending:{labs:string[];id?:string;day?:number}={labs:[]};
    try {
      pending=JSON.parse(localStorage.getItem(cache)||'null')||pending;
      const book=JSON.parse(localStorage.getItem('aufstieg.lab.1.'+uid)||'{}');
      const legacy=Object.keys(book).filter(id=>book[id]?.solved&&!book[id]?.revealed);
      pending.labs=[...new Set([...pending.labs,...legacy])];
    } catch { pending={labs:[]}; }
    if(solvedId)pending={labs:[...new Set([...pending.labs,solvedId])],id:solvedId,day};
    try {
      localStorage.setItem(cache,JSON.stringify(pending));
    } catch {}
    const labs=pending.labs.filter(id=>/^(mun|reg|final)-(?:[1-4]|expert-[qt]-[a-z]+|[qtes]-(?:basic|(?:mun|reg|final)\d{4}_\d+(?:-\d+)?))$/.test(id));
    const labToday=pending.day===day&&pending.id&&labs.includes(pending.id)?pending.id:undefined;
    try{
      const response=await fetch('https://aufstieg-visits.ribbedoleander256.chatgpt.site/progress',{
        method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',keepalive:chain||!!labToday,
        headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'text/plain;charset=UTF-8'},
        body:JSON.stringify({streak:true,chain,labs,labToday}),
      });
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!Array.isArray(data.days))throw Error();
      setSnapshot(old=>old?.uid===uid ? {uid,days:[...new Set<number>([...old.days,...data.days])],labs:[...new Set<string>([...old.labs||[],...data.labs||[]])]} : {uid,days:data.days,labs:data.labs});
      if(labToday&&data.days.includes(day)&&data.labs?.includes(labToday)){
        try{if(localStorage.getItem(cache)===JSON.stringify(pending))localStorage.setItem(cache,JSON.stringify({labs}))}catch{}
      }
      setError('');
    }catch{setError(chain?'Не удалось сохранить день занятия.':'Не удалось обновить серию.');}
  },[user,uid,ready]);
  useEffect(()=>{
    const refresh=(event?:Event)=>{if(event instanceof StorageEvent && event.key!==storage)return;setToday(date());if(!document.hidden)void read();};
    const solved=(event:Event)=>{
      const {owner,id}=(event as CustomEvent).detail;
      if(uid&&uid===owner)void read(false,id);
    };
    window.addEventListener('aufstieg-lab',solved);
    const timer=setInterval(()=>setToday(date()),30000);
    refresh();
    window.addEventListener('storage',refresh);
    window.addEventListener('aufstieg-paper',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener('aufstieg-lab',solved);
      window.removeEventListener('storage',refresh);
      window.removeEventListener('aufstieg-paper',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[read,uid]);
  return {...measure(snapshot?.uid===uid?snapshot.days:[],today),labs:snapshot?.uid===uid?snapshot.labs||[]:[],error,read,loaded:snapshot?.uid===uid,guest:!uid};
}
export type Streak = ReturnType<typeof useStreak>;
function duration(n:number){
  return n+' '+(n%100>=11&&n%100<=14?'дней':n%10===1?'день':[2,3,4].includes(n%10)?'дня':'дней');
}
function freezeLabel(s:Streak){
  if(s.freezeDay===null) return 'Доступна 1 заморозка';
  if(s.freezeDay===s.today-1) return 'Вчера сработала заморозка';
  return 'Заморозка использована '+new Date(s.freezeDay*DAY).toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
}
export function StreakBadge({value:s,open}:{value:Streak;open:()=>void}){
  const done=s.done.has(s.today);
  const label=s.loaded?'Серия занятий · '+duration(s.current)+(done?' · Сегодня засчитано':'')+' · '+freezeLabel(s):'Серия занятий';
  return <button type="button" className="practice-badge" onClick={open} data-done={done}
    aria-label={label+' · Открыть достижения'} title={label+' · Достижения'}>
    <Flame size={17} fill={done?'currentColor':'none'} aria-hidden="true"/>
    <span>{s.loaded?s.current:'—'}</span>
    {s.loaded && <span className="practice-ice" data-available={s.freezeDay===null} aria-hidden="true">
      <Snowflake size={13} strokeWidth={2.5}/>
    </span>}
  </button>;
}
export function StreakCard({value:s}:{value:Streak}){
  const complete=s.done.has(s.today);
  const goal=[3,7,30,90,365,730].find(n=>n>s.best);
  return <section className="practice" aria-label="Серия занятий">
    <div className="practice-row">
      <div className="practice-info">
        <span className="practice-flame"><Flame size={27} fill="currentColor"/></span>
        <div><strong>{!s.loaded?'Серия занятий':s.current?'Серия · '+duration(s.current):'Начните серию'}</strong>
          <div className="practice-best"><Trophy size={14}/>Рекорд · {s.loaded?duration(s.best):'—'}</div></div>
      </div>
      <div className="practice-week">
        {['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((name,i)=>{
          const day=s.monday+i,done=s.done.has(day),frozen=s.frozen.has(day);
          const title=name+(done?' · занятие засчитано':frozen?' · день защищён заморозкой':'');
          return <div key={name} data-done={done} data-frozen={frozen} aria-current={day===s.today?'date':undefined}
            aria-label={title} title={title}><small>{name}</small>
            <b>{done?<Check size={16}/>:frozen?<Snowflake size={18}/>:new Date(day*DAY).getUTCDate()}</b></div>;
        })}
      </div>
      <span className="practice-goal">{goal?'Следующая цель · '+duration(goal):'Все награды серии получены'}</span>
    </div>
    {s.loaded && <div className="practice-freeze" data-available={s.freezeDay===null}>
      <Snowflake size={18} aria-hidden="true"/>
      <div>
        <strong>{freezeLabel(s)}</strong>
        <span>{s.freezeDay===null
          ? 'Один пропуск за серию защищён автоматически. Пропущенный день не увеличит счётчик.'
          : s.freezeDay===s.today-1 && !complete
            ? 'Позанимайтесь сегодня до полуночи по Москве, чтобы сохранить серию.'
            : 'Следующий пропуск прервёт серию. В новой серии снова будет одна заморозка.'}</span>
      </div>
    </div>}
    <div className="practice-tip">
      {s.error?<>{s.error} <button onClick={()=>void s.read(s.error.includes('сохранить'))}>Повторить</button></>:
        !s.loaded?'Загружаем серию…':complete?'Сегодняшнее занятие засчитано. Продолжайте завтра!':
        s.freezeDay===s.today-1?null:
        'Отметьте решённую цепочку'+(s.guest?'':' или вариант олимпиады или экспериментального тура')+' до полуночи по Москве.'}
      {s.guest && <div>Гостевая серия хранится только в этом браузере.</div>}
    </div>
  </section>;
}
