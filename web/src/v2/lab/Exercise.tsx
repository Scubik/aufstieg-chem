import React from 'react'
import {shuffle,type Exercise} from './variants'
import type {RunProps,Trial} from './Practical'
import {sub} from './reagents'
const parse=(s:string)=>s.split(/[+→]/).map(x=>({formula:x.replace(/^\d+/,''),n:Number(x.match(/^\d+/)?.[0]||1)}))
const bank=['NaCl','NaOH','CaCO3','HCl','H2SO4','SO2','CuO','Na2SO4','KNO3','H2O2','NH3','CO2','H2','O2','CuSO4','BaSO4','AgCl','Fe(OH)3','Na2CO3']
export function setup(t:Exercise){
 if('options' in t)return {order:shuffle(t.options),answers:[] as string[]}
 const answers:string[]=[],order:string[]=[]
 for(const eq of t.equations){
  const parts=parse(eq),i=eq.split('→')[0].split('+').length
  answers.push('',...parts.map(()=>''))
  const others=shuffle(bank.filter(x=>!parts.some(y=>y.formula===x)))
  order.push(...shuffle([parts[i].formula,...others.slice(0,4)]))
 }
 return {order,answers}
}
export function solution(t:Exercise,r:Trial){
 if('options' in t)return {valid:r.value===t.options[0],ready:!!r.value}
 let i=0,valid=true,ready=true
 for(const eq of t.equations){
  const parts=parse(eq),pivot=eq.split('→')[0].split('+').length
  if(!r.answers[i])ready=false
  if(r.answers[i++]!==parts[pivot].formula)valid=false
  for(const p of parts)if(Number(r.answers[i++]||1)!==p.n)valid=false
 }
 return {valid,ready}
}
export function ExercisePanel({t,r,change}:{t:Exercise}&RunProps){
 const done=r.revealed||r.solved
 if('options' in t)return <section className="lab-panel">
  <h3>Выберите один ответ</h3>
  {r.order.map((v,i)=><button className="lab-option" key={v} disabled={done} aria-pressed={done?t.options[0]===v:r.value===v} onClick={()=>change({value:v})}>
   <b>{'АБВ'[i]}</b><span>{v}</span></button>)}
 </section>
 function edit(i:number,v:string){const answers=r.answers.slice();answers[i]=v;change({answers})}
 let cursor=0
 return <div className="lab-stack">{t.equations.map((eq,k)=>{
  const parts=parse(eq),pivot=eq.split('→')[0].split('+').length
  const start=cursor
  cursor+=1+parts.length
  return <section className="lab-panel" key={eq}>
   <h3>Реакция {k+1}</h3>
   <div className="lab-equation">{parts.map((p,j)=><span key={j}>{j===pivot?'→':j?'+':''}
    <input disabled={done} aria-label={'Коэффициент '+(j+1)} inputMode="numeric" placeholder="1" value={done?p.n:r.answers[start+1+j]} maxLength={3}
     onChange={e=>edit(start+1+j,e.target.value.replace(/\D/g,''))}/>
    {j===pivot?<select disabled={done} aria-label={'Продукт реакции '+(k+1)} value={done?p.formula:r.answers[start]} onChange={e=>edit(start,e.target.value)}>
      <option value="">Продукт</option>{r.order.slice(5*k,5*k+5).map(f=><option key={f} value={f}>{sub(f)}</option>)}
     </select>:sub(p.formula)}
   </span>)}</div>
  </section>
 })}</div>
}

