import ReactionReview from './ReactionReview'
import React,{useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,ChevronRight,FlaskConical,Lightbulb,RotateCcw} from 'lucide-react'
import {color,display,labels,stages} from './reagents'
import {pairs,useLab,shuffle,type Variant,type Practical,type Entry} from './variants'
import {Tube,Result,solutionFill} from './Visual'
import Reference,{Original} from './Reference'
import './lab.css'
import './tour.css'
import {ResultSign,SignLegend} from './Signs'
import {Catalog} from './Catalog'
import {LabStats} from './LabStats'
import {Paper} from './Paper'
import {Confirm,Station,freshTrial,type Trial} from './Practical'

const modes=['Варианты','Статистика','Свободная практика','Вещества','Уравнения','Архив туров']
type Run={order:string[]; answers:string[]; tests:number[][]; solved:boolean; revealed:boolean; assisted:boolean; extra?:string[]}
type Book=Record<string,Run>
function fresh(t:Variant,previous?:string[]):Run{
 let order=shuffle(t.list)
 if(order.every((x,i)=>x===(previous??t.list)[i])) order.push(order.shift()!)
 return {order,answers:order.map(()=>''),tests:[],solved:false,revealed:false,assisted:false}
}
function restore(key:string,variants:Variant[]):Book{
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'{}')
  const book:Book={}
  for(const t of variants){
   const r:Run=saved[t.id]
   if(r && [...r.order].sort().join() === [...t.list].sort().join() && r.answers.length===r.order.length &&
     r.tests.every(([a,b])=>a!==b&&r.order[a]&&r.order[b]))book[t.id]=r
  }
  return book
 }catch{return {}}
}
export default function Experiment({owner,solvedIds}:{owner:string;solvedIds:string[]}){
 const {variants,practicals}=useLab()
 const key='aufstieg.lab.1.'+owner
 const [book,setBook]=useState(()=>restore(key,variants))
 const [local,setLocal]=useState(true)
 const [mode,setMode]=useState(0)
 const [task,setTask]=useState<Variant|Practical>()
 const [files,notebook]=useState<Entry[]>()
 const trialsKey='aufstieg.practicals.1.'+owner
 const [trials,store]=useState<Record<string,Trial>>(()=>{
  try{
   const saved=JSON.parse(localStorage.getItem(trialsKey)||'{}')
   return Object.fromEntries(practicals.filter(t=>{
    const v=saved[t.id]
    return v&&Array.isArray(v.readings)&&Array.isArray(v.order)&&(!('list' in t)||[...v.order].sort().join() === [...t.list].sort().join())
   }).map(t=>[t.id,saved[t.id]]))
  }catch{return {}}
 })
 const scroll=useRef<HTMLDivElement>(null)
 const position=useRef(0)
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(book))}catch{setLocal(false)}},[book,key])
 useEffect(()=>{try{localStorage.setItem(trialsKey,JSON.stringify(trials))}catch{setLocal(false)}},[trials,trialsKey])
 useEffect(()=>{scroll.current?.scrollTo(0,task||files?0:position.current)},[task,files,mode])
 function openPaper(d:Entry[]){
  position.current=scroll.current?.scrollTop||0
  notebook(d)
 }
 const backLabel=mode===1?'К статистике':'К вариантам'
 function credit(id:string,r:Run|Trial){
  if(!r.solved||r.revealed||book[id]?.solved||trials[id]?.solved)return
  window.dispatchEvent(new CustomEvent('aufstieg-lab',{detail:{owner,id}}))
 }
 function update(t:Variant,r:Run){
  setBook(old=>({...old,[t.id]:r}))
  credit(t.id,r)
 }
 function start(t:Variant|Practical){
  if(!files)position.current=scroll.current?.scrollTop||0
  notebook(undefined)
  if('prompt' in t){
   if(!trials[t.id])store(old=>({...old,[t.id]:freshTrial(t)}))
  }else if(!book[t.id])update(t,fresh(t))
  setTask(t)
 }
 const attempt=(id:string)=>trials[id]||book[id]
 const status=(id:string)=>attempt(id)?.solved?'Решено':attempt(id)?.revealed?'Разбор':attempt(id)?'Продолжить':''
 return <div ref={scroll} className="v2-scroll"><div className="v2-container lab">
  {!task&&!files&&<nav className="lab-tabs" aria-label="Экспериментальный тур">{modes.map((m,i)=><button key={m} aria-pressed={i===mode} onClick={()=>{position.current=0;setMode(i)}}>{m}</button>)}</nav>}
  <Catalog owner={owner} hidden={!!task||!!files||!!mode} local={local} status={status} start={start}
   completed={id=>!!attempt(id)?.solved||solvedIds.includes(id)}
   paper={openPaper}/>
  {mode===1&&<LabStats hidden={!!task||!!files} paper={openPaper} start={start}/>}
  {files?<Paper files={files} owner={owner} start={start} fromTask={!!task} backLabel={backLabel} back={()=>notebook(undefined)}/>:
   task?'prompt' in task?<Station key={task.id} t={task} r={trials[task.id]} notebook={notebook} backLabel={backLabel} back={()=>setTask(undefined)}
    save={r=>{store(old=>({...old,[task.id]:r}));credit(task.id,r)}}/>:
    <Bench t={task} run={book[task.id]} save={r=>update(task,r)} back={()=>setTask(undefined)}/>:
   mode>1?<Reference key={mode} mode={mode-1}/>:null}
 </div></div>
}

function Bench({t,run,save,back}:{t:Variant;run:Run;save:(r:Run)=>void;back:()=>void}){
 const {observe}=useLab()
 const {order,answers,tests,solved,revealed}=run
 const finished=solved||revealed
 const [first,select]=useState<number>()
 const [focus,setFocus]=useState<number[]|undefined>(tests[tests.length-1])
 const [checked,check]=useState(false)
 const [hint,setHint]=useState(false)
 const [confirm,ask]=useState<'new'|'reveal'>()
 const update=(patch:Partial<Run>)=>save({...run,...patch})
 const result=focus&&observe(order[focus[0]],order[focus[1]])
 const panel=useRef<HTMLElement>(null)
 const tried=(a:number,b:number)=>tests.some(([i,j])=>i===a&&j===b)
 const mark=()=>{if(!finished&&!run.assisted)update({assisted:true})}
 function mix(i:number,j:number){
   const a=Math.min(i,j),b=Math.max(i,j)
   select(undefined);setFocus([a,b])
   if(!tried(a,b))update({tests:[...tests,[a,b]]})
   requestAnimationFrame(()=>panel.current?.querySelector('.lab-result')?.scrollIntoView({block:'nearest'}))
 }
 const correct=answers.filter((s,i)=>s===order[i]).length
 const max=pairs(order).length
 return <>
  <div className="lab-between"><button className="lab-plain" onClick={back}><ArrowLeft size={16}/>К вариантам</button>
    <button className="lab-plain" onClick={()=>ask('new')}><RotateCcw size={15}/>Заново</button></div>
  <span className="lab-over">{stages[t.stage]} этап · {t.year?'По мотивам ВсОШ '+t.year:'Авторский вариант'}</span>
  <h2>{t.title}</h2>
  <div className="lab-formulas">{t.list.map(x=><span key={x} title={labels[x]}>{display(x)}</span>)}</div>
  <div className="lab-work">
   <div className="lab-stack">
    <section className="lab-panel" ref={panel}>
     <div className="lab-between"><h3>Пробирки</h3><button className="lab-plain" onClick={()=>{setHint(!hint);mark()}}><Lightbulb size={16}/>{hint?'Скрыть':'Подсказка'}</button></div>
     {hint&&<p className="lab-hint">{t.hint}</p>}
     <p>{first===undefined?'Выберите две пробирки для смешивания.':'Выбрана № '+(first+1)+'. Выберите вторую пробирку.'} Для каждой пары берётся свежая порция.</p>
     <div className="lab-rack">{order.map((x,i)=>
      <button key={i} aria-pressed={first===i} aria-label={'Пробирка '+(i+1)+', '+color(x)[0]+' раствор'} title={color(x)[0]+' раствор'}
        onClick={()=>first===undefined||first===i?select(first===i?undefined:i):mix(first,i)}>
       <Tube fill={color(x)[1]}/><b>№ {i+1}</b>
      </button>)}</div>
     {first===undefined&&focus&&result?<Result key={focus.join()} test={result} caption={'Наблюдение · № '+(focus[0]+1)+' + № '+(focus[1]+1)}
       fill={solutionFill(order[focus[0]],order[focus[1]])} assist={mark} open={finished}
       record={()=>{if(!run.extra?.includes(focus.join()))update({extra:[...run.extra||[],focus.join()]})}}/>:
       <div className="lab-empty"><FlaskConical size={21}/>{first===undefined?'Здесь появится результат опыта':'№ '+(first+1)+' · '+color(order[first])[0]+' раствор'}</div>}
    </section>
    <section className="lab-panel">
     <div className="lab-between"><h3>Журнал наблюдений · {tests.length} / {max}</h3>
      <button className="lab-plain" onClick={()=>ask('new')}><RotateCcw size={15}/>Сбросить всё</button></div>
     <div className="lab-grid" style={{gridTemplateColumns:'22px repeat('+order.length+',minmax(0,1fr))'}}>
      <i/>{order.map((_,i)=><b key={i}>{i+1}</b>)}
      {order.map((a,i)=><React.Fragment key={a}><b>{i+1}</b>{order.map((b,j)=>{
        if(j===i)return <i key={j}>—</i>
        const done=tried(Math.min(i,j),Math.max(i,j)),r=observe(a,b)!
        const title='№ '+(i+1)+' + № '+(j+1)+(done?' · '+r.title:'')
        return <button key={j} title={title} aria-label={title} data-active={first===undefined&&focus?.[0]===Math.min(i,j)&&focus[1]===Math.max(i,j)} onClick={()=>mix(i,j)}>
         {!done?'+':<ResultSign text={r.title} obs={r}/>}
        </button>
       })}</React.Fragment>)}
     </div>
     <SignLegend/>
     {tests.length>0&&<div className="lab-log">{tests.slice().reverse().map(([i,j])=>{
       const entry=observe(order[i],order[j])!
       return <button key={i+'-'+j} onClick={()=>mix(i,j)}><b>{i+1} + {j+1}</b><span>{entry.title}
       {run.extra?.includes([i,j].join())&&<small>Избыток основания · {entry.excess?.title}</small>}</span><ChevronRight size={14}/></button>
     })}</div>}
    </section>
   </div>
   <section className="lab-panel lab-answer">
    <h3>{revealed?'Ключ к варианту':'Ваш ответ'}</h3>
    <p>Каждый раствор встречается один раз.</p>
    {order.map((id,i)=><label key={i}>№ {i+1}
     <select aria-label={'Ответ '+(i+1)} disabled={finished} value={revealed?id:answers[i]} data-ok={solved||checked&&answers[i]===id?'yes':checked&&!finished?'no':''}
      onChange={e=>{const next=answers.slice(),dup=next.indexOf(e.target.value);if(dup>=0&&e.target.value)next[dup]=next[i];next[i]=e.target.value;check(false);update({answers:next})}}>
      <option value="">Выберите раствор</option>{t.list.map(x=><option key={x} value={x}>{display(x)}{answers.includes(x)&&answers[i]!==x&&!revealed?' · занято':''}</option>)}
     </select>
    </label>)}
    {finished?<div role="status" className="lab-hint">{solved?'Вариант решён'+(run.assisted?' с подсказками':'')+'!':'Открыт ключ. Вариант не засчитан.'} Проведено проб: {tests.length}.</div>:
     <>{checked&&<p role="status">Верно {correct} из {order.length}. Проверьте выделенные ответы.</p>}
      <button className="lab-primary" disabled={answers.some(x=>!x)} onClick={()=>{check(true);if(correct===order.length)update({solved:true})}}>Проверить <ArrowRight size={16}/></button>
      <button className="lab-plain" onClick={()=>ask('reveal')}>Показать решение</button></>}
    {finished&&<><p>{t.hint}</p>{t.source&&<Original id={t.source}/>}<button className="lab-primary" onClick={back}>К вариантам <ArrowRight size={16}/></button></>}
   </section>
  </div>
  {finished&&<ReactionReview task={t} order={order}/>}
  <p className="lab-foot">Модель разбавленных водных растворов. Для кислот и карбонатов принята достаточная порция кислоты. Концентрации и порядок смешивания могут менять результат. Только для виртуальных опытов.</p>
  {confirm&&<Confirm reset={confirm==='new'} cancel={()=>ask(undefined)} accept={()=>{
    if(confirm==='reveal')update({revealed:true})
    else{save(fresh(t,run.order));select(undefined);setFocus(undefined);check(false);setHint(false)}
    ask(undefined)
   }}/>}
 </>
}
