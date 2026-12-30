import React,{useState} from 'react'
import {BookOpen,ChevronDown} from 'lucide-react'
import {useLab,type Qualitative,type Variant} from './variants'
import {collect,formula} from './reactions'
import './review.css'

export default function ReactionReview({task,order}:{task:Variant|Qualitative;order:string[]}){
 const lab=useLab()
 const [open,toggle]=useState(false)
 const [number,select]=useState('')
 const [all,show]=useState(false)
 const rows=collect(lab,task,order)
 const list=rows.filter(r=>!number||r.numbers.includes(Number(number)-1))
 const shown=list.filter(r=>all||r.lines.length)
 return <section className="lab-panel lab-review">
  <button className="lab-plain" aria-expanded={open} onClick={()=>toggle(!open)}>
   <BookOpen size={19}/>Уравнения реакций<ChevronDown size={18}/></button>
  {open&&<>
   <p>Номера соответствуют вашей попытке. Показаны и непроверенные сочетания. Для одной пары возможны разные продукты в зависимости от избытка реагента, нагревания и среды.</p>
   <div className="lab-between">
    <select aria-label="Фильтр по пробирке" value={number} onChange={e=>select(e.target.value)}>
     <option value="">Все пробирки</option>
     {order.map((x,i)=><option key={i} value={i+1}>№ {i+1} · {formula(x)}</option>)}
    </select>
    <label><input type="checkbox" checked={all} onChange={e=>show(e.target.checked)}/> Включить пробы без уравнения</label>
   </div>
   {!shown.length&&<p>Для этой пробы нет отдельного уравнения. Включите пробы без уравнения, чтобы увидеть наблюдения.</p>}
   {shown.map(({name,note,lines},i)=><article key={i}>
    <strong>{name}</strong>
    {lines.map(line=><div key={line}>{line}</div>)}
    {note&&<small>{note}</small>}
   </article>)}
  </>}
 </section>
}
