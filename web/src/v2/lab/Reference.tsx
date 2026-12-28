import React,{useState} from 'react'
import {ExternalLink,ArrowRight} from 'lucide-react'
import {labels,register,normal,display,sub,stages,type Stage,requirements,commission} from './reagents'
import {observe} from './variants'
import {pair} from './chemistry'
import {Result,solutionFill} from './Visual'
import archive from './archive.json'

const {docs,eqs}=archive
type Entry=typeof docs[number]
const byKey=new Map(docs.map(d=>[d.key,d]))
const years=Array.from(new Set(docs.map(d=>d.year))).sort().reverse()
const season=(year:string)=>Number(year)-1+'/'+year.slice(-2)
const sources=new Map<string,typeof eqs>()
for(const eq of eqs){
 const reactants=eq.formula.split('→')[0].split('+').map(x=>x.replace(/^\d+/,''))
 if(reactants.length!==2)continue
 const k=pair(reactants[0],reactants[1])
 sources.set(k,[...sources.get(k)||[],eq])
}
const known=(a:string,b:string)=>observe(a,b)||sources.has(pair(a,b))
const playable=register.filter(a=>register.some(b=>known(a,b)))
const match=(id:string,q:string)=>normal(id+' '+labels[id]).includes(q)
const stageOf=(d:Entry)=>stages[d.stage as Stage]
const desc=(d:Entry)=>[season(d.year),stageOf(d),d.area,d.grades.join(', ')+' кл.',d.type].filter(Boolean).join(' · ')
const formula=(eq:string)=>eq.split('→').map(s=>s.split('+').map(x=>x.match(/^\d*/)?.[0]+sub(x.replace(/^\d+/,''))).join(' + ')).join(' → ')
function Source({d}:{d:Entry}){
 return <a className="lab-link" href={d.url} target="_blank" rel="noopener noreferrer">{desc(d)} <ExternalLink size={13}/></a>
}
export function Original({id}:{id:string}){return <Source d={byKey.get(id)!}/>}
function Practice(){
 const [a,choose]=useState('AgNO3')
 const [b,select]=useState('NaCl')
 const [test,show]=useState<string[]>()
 const partners=playable.filter(x=>known(a,x))
 const result=observe(a,b)
 const refs=sources.get(pair(a,b))
 return <section className="lab-panel">
  <h3>Смешать два реагента</h3>
  <p>Выберите первую пробу. Для пар с пометкой «Архив» доступны уравнения из заданий, но нет модели наблюдения. Отсутствие пары в списке не означает, что реакции нет.</p>
  <div className="lab-mix">
   {[playable,partners].map((options,i)=><label key={i}>{i?'Второй реагент':'Первый реагент'}
    <select value={i?b:a} onChange={e=>{
      const id=e.target.value
      show(undefined)
      if(i)select(id)
      else{choose(id);if(!known(id,b))select(playable.find(x=>known(id,x))!)}
     }}>{options.map(id=><option key={id} value={id}>{sub(id)} · {labels[id]}{i===1&&!observe(a,id)?' · Архив':''}</option>)}</select>
   </label>)}
   <button className="lab-primary" onClick={()=>show([a,b])}>{result?'Смешать':'Открыть уравнения'} <ArrowRight size={16}/></button>
  </div>
  {test?<>
   {result&&<Result key={a+b} caption={display(a)+' + '+display(b)} open test={result} fill={solutionFill(a,b)}/>}
   {refs&&<><h3>В материалах ВсОШ</h3><p>В исходных заданиях условия могут отличаться. Раскройте уравнение для просмотра источников.</p>
    <div className="lab-ref">{refs.map(e=><details key={e.formula}><summary><b>{formula(e.formula)}</b></summary>{e.refs.map(id=><Original key={id} id={id}/>)}</details>)}</div></>}
  </>:<div className="lab-empty">{result?'Результат появится после смешивания':'Для этой пары доступны только архивные данные'}</div>}
  <p className="lab-foot">Условная модель. Указаны основные признаки для выбранных условий. Некоторые уравнения даны в сокращённой ионной форме. Не повторяйте опыты самостоятельно.</p>
 </section>
}
export default function Reference({mode}:{mode:number}){
 const [query,search]=useState('')
 const [stage,filter]=useState('')
 const [year,date]=useState('')
 const [limit,more]=useState(24)
 const [official,only]=useState(false)
 if(mode===1)return <Practice/>
 const q=normal(query), terms=query.trim().split(/\s*\+\s*/).map(normal).filter(Boolean)
 const relevant=(d:Entry)=>(!stage||d.stage===stage)&&(!year||d.year===year)
 const filtered=docs.filter(relevant)
 const materials=register.filter((id,i)=>(!official||i<84)&&match(id,q)&&(!(stage||year)||filtered.some(d=>d.hits.includes(id))))
 const equations=eqs.map(e=>({...e,links:e.refs.map(k=>byKey.get(k)!).filter(relevant)})).filter(e=>e.links.length&&terms.every(term=>(terms.length>1?e.formula.split('→')[0]:e.formula).split(/[+→]/).some(s=>{
  const id=s.replace(/^\d+/,'')
  return normal(id)===term||normal(labels[id]||'').includes(term)||(terms.length===1&&normal(id).includes(term))
 })))
 const records=filtered.filter(d=>normal(desc(d)).includes(q)||terms.every(term=>d.hits.some(id=>match(id,term))))
 const size=mode===2?materials.length:mode===3?equations.length:records.length
 return <>
  <section className="lab-panel">
   <h3>{mode===2?'Перечень веществ и индикаторов':mode===3?'Реакции из материалов ВсОШ':'Практические туры ВсОШ'}</h3>
   {mode===2?<p>№ 1–84 соответствуют <a href={requirements} target="_blank" rel="noreferrer">требованиям РЭ 2026/27, с. 34–35</a>. Далее идут дополнительные вещества и продукты реакций. Фильтры ищут упоминания в заданиях и решениях. Перечень будущего финала заранее не публикуют.</p>:
   mode===3?<p>Уравнения из доступных текстов с проверкой баланса атомов. Условия и ход опыта смотрите в оригинале. Для поиска пары введите две формулы через «+».</p>:
   <p>Индекс открытых заданий, решений и критериев. Упоминания извлечены автоматически, включая продукты реакций. Для проверки используйте PDF. <a href={commission} target="_blank" rel="noreferrer">Материалы ЦПМК</a></p>}
   <div className="lab-filters">
    <input type="search" aria-label="Поиск" placeholder={mode===4?'Область, класс, вещество…':mode===3?'Например, AgNO3 + NaCl':'Название или формула…'} value={query} onChange={e=>{search(e.target.value);more(24)}}/>
    <select aria-label="Этап" value={stage} onChange={e=>{filter(e.target.value);more(24)}}>
     <option value="">Все этапы</option>{Object.entries(stages).map(([v,n])=><option key={v} value={v}>{n}</option>)}
    </select>
    <select aria-label="Учебный год" value={year} onChange={e=>{date(e.target.value);more(24)}}>
     <option value="">Все сезоны</option>{years.map(y=><option key={y} value={y}>{season(y)}</option>)}
    </select>
   </div>
   <div className="lab-between">
    {mode===2&&<label><input type="checkbox" checked={official} onChange={e=>only(e.target.checked)}/> Только перечень РЭ</label>}
    <span>Найдено {size}</span>
    <button className="lab-plain" onClick={()=>{search('');date('');filter('');only(false);more(24)}}>Сбросить</button>
   </div>
  </section>
  <div className="lab-ref">
   {mode===2?materials.slice(0,limit).map(id=>{
    const refs=filtered.filter(d=>d.hits.includes(id)),i=register.indexOf(id)
    return <details key={id}><summary><span className="lab-tag">{i<84?'№ '+(i+1):'Доп.'}</span><b>{sub(id)}</b> {labels[id]} <small>{refs.length} PDF</small></summary>
     {i<84&&<a href={requirements} target="_blank" rel="noreferrer">Перечень регионального этапа · № {i+1}</a>}
     {refs.length===0&&<p>В распознанных материалах упоминаний нет.</p>}
     {refs.map(d=><Source key={d.key} d={d}/>)}</details>
   }):mode===3?equations.slice(0,limit).map(e=><details key={e.formula}><summary><b>{formula(e.formula)}</b> <small>{e.links.length} PDF</small></summary>
     {e.links.map(d=><Source key={d.key} d={d}/>)}</details>):
   records.slice(0,limit).map(d=><article key={d.key}><Source d={d}/>
    {d.limited&&<small>Текст частично не распознан</small>}
    {d.hits.length>0&&<p>{d.hits.map(display).join(' · ')}</p>}</article>)}
  </div>
  {!size?<p>Совпадений нет. Попробуйте другую формулу или снимите фильтры.</p>:size>limit&&<button className="lab-more" onClick={()=>more(limit+40)}>Показать ещё</button>}
 </>
}

