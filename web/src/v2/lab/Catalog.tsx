import React,{useState} from 'react'
import {Check,ChevronRight,BookOpen,TestTubes,Droplet,NotebookPen} from 'lucide-react'
import {stages,requirements,type Stage} from './reagents'
import {useLab,type Variant,type Practical,type Entry} from './variants'
import {caption,season,readNotes} from './Paper'

type Training=Variant|Practical
type Filter='all'|'quality'|'titre'|'short'|'notes'
const options:Record<Filter,string>={all:'Все тренажёры',quality:'Качественный анализ',titre:'Титрование',short:'Короткие задания',notes:'Тетради'}
const kind=(t:Training)=>'list' in t?'quality':'volume' in t?'titre':'short'
const levels=Object.keys(stages) as Stage[]
const isReal=(t:Training)=>'prompt' in t&&!!t.source
const advanced=(t:Training)=>'expert' in t&&t.expert
const unique=(values:string[])=>[...new Set(values.filter(Boolean))]
type Props={
 owner:string;completed:(id:string)=>boolean;status:(id:string)=>string;start:(t:Training)=>void
 paper:(files:Entry[])=>void;local:boolean;hidden:boolean
}
export function Catalog({owner,completed,status,start,paper,local,hidden}:Props){
 const {variants,practicals,volumes,byKey}=useLab()
 const [real,choose]=useState(true),[stage,setStage]=useState<Stage>('reg')
 const [filter,method]=useState<Filter>('all'),[year,seasonOf]=useState(''),[grade,gradeOf]=useState(''),[area,region]=useState('')
 const [limit,more]=useState(24)
 const [expert,onlyExpert]=useState(false)
 const reset=()=>{seasonOf('');gradeOf('');region('');more(24)}
 if(hidden)return null
 const tasks:Training[]=[...practicals,...variants].filter(t=>isReal(t)===real)
 const isBook=filter==='notes'
 const selected=tasks.filter(t=>(real||!expert||advanced(t))&&(filter==='all'||kind(t)===filter))
 const sources=(t:Training)=>t.source?byKey.get(t.source):undefined
 const byStage=selected.filter(t=>t.stage===stage)
 const books=volumes.filter(([d])=>d.stage===stage)
 const docs=isBook?books.map(([d])=>d):byStage.map(sources).filter((d):d is Entry=>!!d)
 const matches=(d:Entry)=>!(year&&year!==d.year||area&&area!==d.area||grade&&!d.grades.includes(Number(grade)))
 const shown=byStage.filter(t=>!real||matches(sources(t)!))
 if(real)shown.sort((a,b)=>Number(sources(b)!.year)-Number(sources(a)!.year)||sources(a)!.grades[0]-sources(b)!.grades[0])
 const sheets=books.filter(([d])=>matches(d))
 const count=isBook?sheets.length:shown.length
 return <>
  <div className="lab-between">
   <h2>Тренировочные варианты</h2>
   <div className="lab-origin">{[true,false].map(flag=><button key={String(flag)} aria-pressed={flag===real} onClick={()=>{choose(flag);onlyExpert(false);if(isBook||filter==='short')method('all');reset()}}>{flag?'ВсОШ прошлых лет':'Авторские'}</button>)}</div>
  </div>
  {!real&&<div className="lab-between">
    <button aria-pressed={expert} onClick={()=>{
     if(!expert&&stage==='mun')setStage('reg')
     onlyExpert(!expert);reset()
    }}>Повышенная сложность · {tasks.filter(advanced).length}</button>
    <small>Для сложных вариантов использованы реактивы из <a href={requirements} target="_blank" rel="noreferrer">перечня РЭ 2026/27</a>.</small>
  </div>}
  <div className="lab-levels">{levels.map(s=>{
   const list=selected.filter(t=>t.stage===s)
   return <button key={s} disabled={!real&&expert&&!list.length} onClick={()=>{setStage(s);reset()}} aria-pressed={s===stage}><span>{stages[s]}</span><small>{isBook?volumes.filter(([d])=>d.stage===s).length:list.filter(t=>completed(t.id)).length+' / '+list.length}</small></button>
  })}</div>
  <div className="lab-actions lab-methods">{(Object.keys(options) as Filter[]).filter(f=>real||f!=='notes'&&f!=='short').map(f=><button key={f} onClick={()=>{method(f);reset()}} aria-pressed={filter===f}>
   {f==='quality'?<TestTubes size={16}/>:f==='titre'?<Droplet size={16}/>:f==='notes'?<NotebookPen size={16}/>:null}{options[f]}</button>)}</div>
  {real&&<div className="lab-selectors">
   <select aria-label="Сезон" value={year} onChange={e=>{seasonOf(e.target.value);more(24)}}><option value="">Все сезоны</option>
    {unique(docs.map(x=>x.year)).sort().reverse().map(y=><option key={y} value={y}>{season(y)}</option>)}</select>
   <select aria-label="Класс" value={grade} onChange={e=>{gradeOf(e.target.value);more(24)}}><option value="">Все классы</option>
    {unique(docs.flatMap(x=>x.grades.map(String))).sort((a,b)=>Number(a)-Number(b)).map(g=><option value={g} key={g}>{g} класс</option>)}</select>
   {stage==='mun'&&<select aria-label="Регион" value={area} onChange={e=>{region(e.target.value);more(24)}}><option value="">Все регионы</option>
    {unique(docs.map(x=>x.area)).sort().map(a=><option key={a}>{a}</option>)}</select>}
   {(year||grade||area)&&<button className="lab-plain" onClick={reset}>Сбросить</button>}
  </div>}
  <div className="lab-between">
   <h3>{isBook?'Работы для самопроверки':'Тренажёры'} · {count}</h3>
   {!isBook&&<span>Решено {shown.filter(t=>completed(t.id)).length} из {count}</span>}
  </div>
  {real&&<small>{isBook?'Оригиналы работ, поля для решения и материалы жюри, если они сохранились.':'Интерактивные адаптации отдельных заданий. Полные материалы и место для записей — в «Тетрадях».'}</small>}
  {!count&&<div className="lab-empty">Нет вариантов с такими параметрами.<button className="lab-plain" onClick={()=>{reset();method('all')}}>Сбросить фильтры</button></div>}
  <div className="lab-stack">
   {isBook?sheets.slice(0,limit).map(files=>{
    const d=files[0],notes=readNotes(owner,d)
    return <button key={d.key} className="lab-choice" onClick={()=>paper(files)}>
     <span className="lab-number">{notes.complete?<Check size={18}/>:<BookOpen size={18}/>}</span>
     <span><strong>{caption(d)}</strong><small>{files.map(f=>f.type).join(' · ')}</small></span>
     <span className="lab-go">{notes.complete?'Разобрано':notes.notes.some(Boolean)?'Продолжить':'Открыть'}<ChevronRight size={17}/></span>
    </button>
   }):shown.slice(0,limit).map(t=>{
    const done=completed(t.id),quality='list' in t
    return <button key={t.id} className="lab-choice" onClick={()=>start(t)}>
     <span className={'lab-number '+(done?'done':kind(t)==='titre'?'titre':'')}>{done?<Check size={20}/>:quality?<TestTubes size={20}/>:kind(t)==='titre'?<Droplet size={20}/>:<NotebookPen size={20}/>}</span>
     <span><strong>{t.title}</strong><small>{real?caption(sources(t)!):advanced(t)?'Повышенная сложность':'Авторский вариант'} · {quality?'Качественный анализ · '+t.list.length+([2,3,4].includes(t.list.length)?' пробы':' проб'):kind(t)==='titre'?options.titre:'Короткое задание'}</small></span>
     <span className="lab-go">{status(t.id)||(done?'Повторить':'Начать')}<ChevronRight size={17}/></span>
    </button>
   })}
  </div>
  {count>limit&&<button className="lab-more" onClick={()=>more(limit+24)}>Показать ещё · {count-limit}</button>}
  <p className="lab-foot">{local?'Попытки хранятся в этом браузере. Решённые тренажёры учитываются в серии занятий.':'Сохранение в этом браузере недоступно.'}</p>
 </>
}

