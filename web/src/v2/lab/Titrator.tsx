import React from 'react'
import {Droplet,RotateCcw} from 'lucide-react'
import type {Titration} from './variants'
import type {RunProps} from './Practical'
export const answer=(t:Titration,v:number)=>(t.inverse?t.factor/v:t.factor*v)+(t.offset||0)
export const fmt=(n:number,sig?:number)=>sig?Number(n.toPrecision(sig)).toString().replace('.',','):n.toFixed(2).replace('.',',')
function Glassware({v,fill}:{v:number;fill:string}){
 const y=13+v*6
 return <svg className="lab-glass" viewBox="0 0 174 320" role="img" aria-label={'Из бюретки добавлено '+fmt(v)+' мл'}>
  <path d="M22 310H152M31 310V16M31 43H78" stroke="#8595a7" strokeWidth="5" strokeLinecap="round" fill="none"/>
  <path d="M75 5V168L83 178V197L87 209L91 197V178L99 168V5" stroke="#7394ac" strokeWidth="2" fill="#8fc8e81a"/>
  <path d={'M76 '+y+'q11 4 22 0V168L90 178V197L87 204L84 197V178L76 168Z'} fill="#6baede" opacity=".55"/>
  <path d={'M76 '+y+'q11 4 22 0'} stroke="#297ab4" fill="none"/>
  {Array.from({length:51},(_,i)=><g key={i}><path d={'M99 '+(13+i*3)+'h-'+(i%10===0?16:i%2===0?9:5)} stroke="currentColor" opacity=".7"/>
   {i%10===0&&<text x="106" y={17+i*3} fontSize="11" fill="currentColor">{i/2}</text>}</g>)}
  <text x="125" y="17" fontSize="11" fill="currentColor">мл</text>
  <rect x="63" y="180" width="48" height="8" rx="3" fill="#68859d"/><circle cx="87" cy="184" r="7" fill="#0c938a"/>
  <path d="M73 221H101M76 222V246L48 294Q43 305 56 305H118Q131 305 126 294L98 246V222" stroke="#7394ac" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" fill="#8fc8e81a"/>
  <path d="M65 269Q77 272 109 269L124 295Q128 303 117 303H57Q46 303 50 295Z" fill={fill}/>
  <path d="M59 294L77 262" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".65"/>
 </svg>
}
export function Burette({t,r,change}:{t:Titration}&RunProps){
 const {volume:v,readings,retry}=r
 const count=readings.length-(retry===undefined?0:1)
 const done=count>=2||r.revealed||r.solved
 const fill=v<t.volume?t.startColor:t.endColor
 const mean=count===2?(readings[0]+readings[1])/2:undefined
 function record(){
  const next=readings.slice()
  next[retry??next.length]=v
  change({readings:next,volume:next.length===2?v:0,retry:undefined})
 }
 return <section className="lab-panel">
  <div className="lab-between"><h3>Титрование</h3><span>{count} / 2 измерения</span></div>
  <div className="lab-instrument">
   <Glassware v={v} fill={fill}/>
   <div className="lab-stack">
    <div><small>В бюретке</small><strong>{t.titrant}</strong></div>
    <div><small>Индикатор</small><strong>{t.indicator}</strong></div>
    <div className="lab-reading" aria-live="polite">
     <strong>{fmt(v)} мл</strong>
     {t.expert&&<small>Цвет · {v<t.volume?t.before:t.after}</small>}
    </div>
    <small>Бюретка · 25 мл<br/>Одна капля · 0,05 мл</small>
   </div>
  </div>
  {!done&&<>
   <div className="lab-doses">{[5,1,0.1,0.05].map(d=><button key={d} disabled={Math.round(v*20)+d*20>500} onClick={()=>change({volume:Math.round((v+d)*20)/20})}>
    {d===.05&&<Droplet size={14}/>}+{String(d).replace('.',',')} мл</button>)}</div>
   <div className="lab-between">
    <button className="lab-plain" disabled={!v} onClick={()=>change({volume:0})}><RotateCcw size={14}/>Новая порция</button>
    {v>0&&v<25&&<button className="lab-plain" onClick={()=>change({volume:25})}>Вылить остаток · {fmt(25-v)} мл</button>}
    <button className="lab-primary" onClick={record}>Записать объём</button>
   </div>
  </>}
  <div className="lab-measures">{[readings[0],readings[1],mean].map((n,i)=>{
   const digits=i===2&&n!==undefined&&Math.round(n*40)%2?3:2
   return <div key={i}><small>{i===2?'Среднее':'Проба '+(i+1)}</small>
    <b>{n===undefined||i===retry?'—':n.toFixed(digits).replace('.',',')+' мл'}</b></div>
  })}</div>
  {!done&&<small>Сейчас измеряется проба {(retry??count)+1}.</small>}
  {count===2&&<small>Используйте среднее значение в расчёте.</small>}
  {count>0&&retry===undefined&&!r.revealed&&!r.solved&&<div className="lab-actions">
   {readings.map((_,i)=><button key={i} className="lab-plain" onClick={()=>change({volume:0,retry:i,value:''})}>
    <RotateCcw size={14}/>Повторить пробу {i+1}</button>)}
  </div>}
 </section>
}

