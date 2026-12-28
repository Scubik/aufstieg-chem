import React,{useId,useState} from 'react'
import {color} from './reagents'
import type {Observation} from './chemistry'
export function Tube({fill,solid,gas,level=34}:{fill:string;solid?:string;gas?:boolean;level?:number}){
 const uid='tube'+useId().replace(/:/g,'')
 const y=83-level
 return <svg viewBox="0 0 42 90" aria-hidden="true" className="lab-tube">
  <defs>
   <linearGradient id={uid} x2="1" y2="0">
    <stop stopColor="#6487a7" stopOpacity=".26"/><stop offset=".25" stopColor="#fff" stopOpacity=".45"/><stop offset=".6" stopColor="#fff" stopOpacity=".03"/><stop offset="1" stopColor="#496b86" stopOpacity=".24"/>
   </linearGradient>
  </defs>
  <path d="M7 6H35V70a14 14 0 0 1-28 0Z" fill="#abe1ff" fillOpacity=".08" stroke="#88a6bf" strokeWidth="1.5"/>
  <path d={`M9 ${y}h24V70a12 12 0 0 1-24 0Z`} fill={fill}/>
  <ellipse cx="21" cy={y} rx="12" ry="2" fill={fill} stroke="#475f82" strokeOpacity=".3"/>
  {solid&&<g fill={solid} stroke="#536985" strokeOpacity=".18" strokeWidth=".55">
   <path d="M9 67q4 -3 9 0t8 0t7 0v3a12 12 0 0 1-24 0Z"/>
   {Array.from({length:29},(_,i)=><circle key={i} cx={11+(i*7%21)+(i%3)*1.5} cy={64-((i*11)%Math.max(1,level-22))} r={1+i%4*.35}/>)}
  </g>}
  {gas&&[13,23,17,28,21,14].map((x,i)=><circle key={i} cx={x} cy={y+4+i*5} r={1.2+i%3*.65} fill="#fff" stroke="#87a6ba" strokeWidth=".6"/>)}
  <path d="M7 6H35V70a14 14 0 0 1-28 0Z" fill={'url(#'+uid+')'}/>
  <path d="M11 12V66" stroke="white" opacity=".8" strokeWidth="1.6" strokeLinecap="round"/>
  <rect x="4" y="2" width="34" height="5" rx="2.5" stroke="#88a6bf" fill="#e1edf6"/>
 </svg>
}

export function Result({test,caption,fill,open=false,assist,record}:{test:Observation;caption:string;fill:string;open?:boolean;assist?:()=>void;record?:()=>void}){
 const [more,setMore]=useState(false)
 const [show,setShow]=useState(open)
 const result=more&&test.excess?test.excess:test
 return <div className="lab-result" aria-live="polite">
  <Tube level={47} fill={result.liquid||fill} solid={result.solid} gas={result.gas}/>
  <div><span className="lab-over">{caption}</span>
   <h3>{result.title}</h3><p>{result.note}</p>
   <div className="lab-actions">
    {test.excess&&<button onClick={()=>{setMore(!more);if(!more)record?.()}}>{more?'Начальная проба':'Избыток основания'}</button>}
    {!open&&<button onClick={()=>{setShow(!show);if(!show)assist?.()}}>{show?'Скрыть разбор':'Показать разбор'}</button>}
   </div>
   {(show||open)&&<div className="lab-explain"><b>{result.product}</b>{result.equation&&<div>{result.equation}</div>}</div>}
  </div>
 </div>
}
export function solutionFill(a:string,b:string){
 const first=color(a),second=color(b)
 return first[0]==='Бесцветный'?second[1]:second[0]==='Бесцветный'||first===second?first[1]:'#a8bbae'
}
