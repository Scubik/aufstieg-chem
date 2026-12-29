import React,{useEffect,useState} from 'react'
import {ArrowLeft,Check,ExternalLink} from 'lucide-react'
import {useLab,type Entry,type Practical} from './variants'
import {sub,stages,type Stage} from './reagents'
export const season=(year:string)=>Number(year)-1+'/'+year.slice(-2)
export const caption=(d:Entry)=>['ВсОШ '+season(d.year),d.grades.length ? d.grades.join(', ')+' кл.' : '',d.area].filter(Boolean).join(' · ')
const fields=['Ход работы и наблюдения','Уравнения и расчёты','Ответ и выводы']
type Notes={notes:string[];complete:boolean}
export function readNotes(owner:string,d:Entry):Notes{
 try{const item=JSON.parse(localStorage.getItem('aufstieg.paperlab.'+owner+'.'+d.key)||'null')
 if(item?.notes?.length===3)return item}catch{}
 return {notes:['','',''],complete:false}
}
function Balance({formula}:{formula:string}){
 const parts=formula.split(/[+→]/)
 const coeff=parts.map(x=>Number(x.match(/^\d+/)?.[0]||1))
 const [input,edit]=useState(parts.map(()=>''))
 const [state,check]=useState('')
 const pivot=formula.split('→')[0].split('+').length
 return <div className="lab-stack">
  <div className="lab-equation">{parts.map((x,i)=><span key={i}>{i===pivot?'→':i?'+':''}
   <input aria-label={'Коэффициент '+(i+1)} inputMode="numeric" placeholder="1" value={input[i]} maxLength={3}
    onChange={e=>{check('');edit(input.map((v,k)=>k===i?e.target.value.replace(/\D/g,''):v))}}/>{sub(x.replace(/^\d+/,''))}</span>)}</div>
  <div className="lab-actions">
   <button onClick={()=>check(coeff.every((c,i)=>Number(input[i]||1)===c)?'Верно':'Сверьте число атомов слева и справа')}>Проверить</button>
   <button className="lab-plain" onClick={()=>{edit(coeff.map(String));check('Показаны коэффициенты')}}>Ответ</button>
   <span role="status">{state}</span>
  </div>
 </div>
}
export function Paper({files,owner,back,start,fromTask,backLabel}:{files:Entry[];owner:string;back:()=>void;start:(t:Practical)=>void;fromTask:boolean;backLabel:string}){
 const {eqs,practicals}=useLab()
 const d=files[0],hasQuestion=d.type.startsWith('Задания')
 const [doc,open]=useState(d)
 const [online,switchMode]=useState(navigator.pdfViewerEnabled===false)
 const [notes,set]=useState(()=>readNotes(owner,d))
 const [ok,saved]=useState(true)
 const [show,reveal]=useState(false)
 const links=practicals.filter(t=>files.some(f=>f.key===t.source))
 const equations=eqs.filter(e=>files.some(f=>e.refs.includes(f.key)))
 useEffect(()=>{try{localStorage.setItem('aufstieg.paperlab.'+owner+'.'+d.key,JSON.stringify(notes));saved(true)}catch{saved(false)}},[notes,owner,d])
 const src=online?'https://docs.google.com/gview?embedded=1&url='+encodeURIComponent(doc.url):doc.url+'#view=FitH'
 return <>
  <div className="lab-between">
   <button className="lab-plain" onClick={back}><ArrowLeft size={16}/>{fromTask?'К опыту':backLabel}</button>
   <span>{stages[d.stage as Stage]} этап</span>
  </div>
  <h2>{caption(d)}</h2>
  {d.key==='mun2024_75'&&<small>В каталоге и критериях указан 11 класс, на титульном листе задания — 10 класс. Наборы веществ различаются.</small>}
  {!fromTask&&links.map(t=><button key={t.id} className="lab-primary" onClick={()=>start(t)}>К опыту · {t.title} →</button>)}
  <div className="lab-work">
   <div className="lab-stack">
    <div className="lab-actions">
     {files.map(x=><button key={x.key} aria-pressed={x===doc} onClick={()=>{open(x);reveal(true)}}>{x.type}</button>)}
     <button className="lab-plain" onClick={()=>switchMode(!online)}>Другой просмотр</button>
     <a href={doc.url} target="_blank" rel="noopener noreferrer">PDF <ExternalLink size={14}/></a>
    </div>
    {!hasQuestion&&!show?<section className="lab-panel"><p>Для этой работы в архиве есть только решение. Оно может содержать ответы.</p><button onClick={()=>reveal(true)}>Открыть решение</button></section>:
    <iframe key={src} className="lab-sheet" title={caption(d)+' · '+doc.type} src={src} referrerPolicy="no-referrer"/>}
    <small>Если документ не открылся, выберите «Другой просмотр» или откройте PDF.</small>
   </div>
   <section className="lab-panel">
    <h3>Тетрадь</h3>
    <p>{files.length>1?'Запишите решение и сверьтесь с материалами жюри.':'Самостоятельный разбор по доступному документу.'}</p>
    {fields.map((name,i)=><label key={name}>{name}<textarea className="lab-field" rows={4} value={notes.notes[i]}
      onChange={e=>set({notes:notes.notes.map((v,k)=>k===i?e.target.value:v),complete:false})}/></label>)}
    <button disabled={!notes.notes.some(n=>n.trim())} aria-pressed={notes.complete} onClick={()=>set({...notes,complete:!notes.complete})}>
     {notes.complete?<><Check size={16}/>Разобрано</>:'Отметить разбор'}</button>
    <small>{ok?'Пометки хранятся в этом браузере. Самопроверка не влияет на серию занятий.':'Не удалось сохранить пометки.'}</small>
   </section>
  </div>
  {equations.length>0&&<details className="lab-panel">
   <summary>Практика по материалам работы · уравнения ({equations.length})</summary>
   <div className="lab-stack"><p>Расставьте минимальные целые коэффициенты. Пустое поле считается единицей. Условия реакций смотрите в оригинале.</p>
    {equations.map(e=><Balance key={e.formula} formula={e.formula}/>)}</div>
  </details>}
 </>
}

