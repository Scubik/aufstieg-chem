import React,{useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,FlaskConical,Lightbulb,RotateCcw,TestTubes} from 'lucide-react'
import {color,display,labels,stages,type Stage} from './reagents'
import {pairs,useLab,shuffle,type Variant} from './variants'
import {Tube,Result,solutionFill} from './Visual'
import Reference,{Original} from './Reference'
import './lab.css'

const modes=['Варианты','Свободная практика','Вещества','Уравнения','Архив туров']
const levelNames=Object.keys(stages) as Stage[]
const fmt=(n:number)=>n+' '+(n===1?'раствор':n<5?'раствора':'растворов')
type Run={order:string[]; answers:string[]; tests:number[][]; solved:boolean; revealed:boolean; assisted:boolean; extra?:string[]}
type Book=Record<string,Run>
function fresh(t:Variant):Run{
 let order=shuffle(t.list)
 if(order.every((x,i)=>x===t.list[i])) order.push(order.shift()!)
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
 const {variants}=useLab()
 const key='aufstieg.lab.1.'+owner
 const [book,setBook]=useState(()=>restore(key,variants))
 const [local,setLocal]=useState(true)
 const [mode,setMode]=useState(0)
 const [stage,setStage]=useState<Stage>('mun')
 const [task,setTask]=useState<Variant>()
 const scroll=useRef<HTMLDivElement>(null)
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(book))}catch{setLocal(false)}},[book,key])
 useEffect(()=>{scroll.current?.scrollTo(0,0)},[task,mode,stage])
 function update(t:Variant,r:Run){
  setBook(old=>({...old,[t.id]:r}))
  if(!r.solved||r.revealed||book[t.id]?.solved)return
  window.dispatchEvent(new CustomEvent('aufstieg-lab',{detail:{owner,id:t.id}}))
 }
 const tasks=variants.filter(t=>t.stage===stage)
 const completed=variants.filter(t=>book[t.id]?.solved||solvedIds.includes(t.id)).length
 return <div ref={scroll} className="v2-scroll"><div className="v2-container lab">
  {task?<Bench t={task} run={book[task.id]} save={r=>update(task,r)} back={()=>setTask(undefined)}/>:
   <>
    <nav className="lab-tabs" aria-label="Экспериментальный тур">{modes.map((m,i)=><button key={m} aria-pressed={i===mode} onClick={()=>setMode(i)}>{m}</button>)}</nav>
    {mode===0?<>
     <header className="lab-intro">
      <div><span className="lab-over"><TestTubes size={16}/>Качественный анализ</span>
      <h2>Что в пробирках?</h2>
      <p>Смешивайте виртуальные пробы, сравнивайте наблюдения и определите каждый раствор.</p></div>
      <div className="lab-art" aria-hidden>{['#49b3eb','#f1be42','#dbeef6','#66baaa','#8a78d9'].map((h,i)=><Tube key={h} fill={h} level={[39,25,48,32,41][i]} solid={i===2?'#ffffff':undefined}/>)}</div>
     </header>
     <div className="lab-levels">{levelNames.map(s=>{
      const list=variants.filter(t=>t.stage===s)
      return <button key={s} onClick={()=>setStage(s)} aria-pressed={s===stage}><span>{stages[s]}</span><small>{list.filter(t=>book[t.id]?.solved||solvedIds.includes(t.id)).length} / {list.length}</small></button>
     })}</div>
     <div className="lab-between"><h3>Тренировочные варианты</h3><span>Решено {completed} из {variants.length}</span></div>
     <div className="lab-stack">{tasks.map((t,i)=>{
      const r=book[t.id], completedBefore=solvedIds.includes(t.id)
      return <button key={t.id} className="lab-choice" onClick={()=>{if(!r)update(t,fresh(t));setTask(t)}}>
       <span className={'lab-number'+((r?.solved||completedBefore)?' done':'')}>{(r?.solved||completedBefore)?<Check size={20}/>:String(i+1).padStart(2,'0')}</span>
       <span><strong>{t.title}</strong><small>{fmt(t.list.length)} · {t.year?'По мотивам ВсОШ '+t.year:'Авторский вариант'}{t.stage==='mun'&&t.year?' · Липецкая область':''}</small></span>
       <span className="lab-go">{r?.solved?'Решено':r?.revealed?'Разбор':r?'Продолжить':completedBefore?'Повторить':'Начать'}<ChevronRight size={17}/></span>
      </button>
     })}</div>
     <p className="lab-foot">Задания адаптированы для виртуального опыта. Нумерация пробирок случайная. {local?'Ответы и журнал сохраняются в этом браузере.':'Сохранение в этом браузере недоступно.'}</p>
    </>:<Reference key={mode} mode={mode}/>}
   </>}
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
     <div className="lab-between"><h3>Журнал наблюдений</h3><span>{tests.length} / {max}</span></div>
     <div className="lab-grid" style={{gridTemplateColumns:'22px repeat('+order.length+',minmax(0,1fr))'}}>
      <i/>{order.map((_,i)=><b key={i}>{i+1}</b>)}
      {order.map((a,i)=><React.Fragment key={a}><b>{i+1}</b>{order.map((b,j)=>{
        if(j<=i)return <i key={j}>{i===j?'—':''}</i>
        const done=tried(i,j),r=observe(a,b)!
        const title='№ '+(i+1)+' + № '+(j+1)+(done?' · '+r.title:'')
        return <button key={j} title={title} aria-label={title} data-active={first===undefined&&focus?.[0]===i&&focus[1]===j} onClick={()=>mix(i,j)}>
         {!done?'+':<>{r.solid&&<i style={{background:r.solid}}/>}{r.gas?'↑':r.liquid?<i style={{background:r.liquid}}/>:!r.solid?'–':''}</>}
        </button>
       })}</React.Fragment>)}
     </div>
     <small>+ провести опыт · ● цвет осадка или раствора · ↑ газ · – без видимых изменений</small>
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
  <p className="lab-foot">Модель разбавленных водных растворов. Для кислот и карбонатов принята достаточная порция кислоты. Концентрации и порядок смешивания могут менять результат. Только для виртуальных опытов.</p>
  {confirm&&<Confirm reset={confirm==='new'} cancel={()=>ask(undefined)} accept={()=>{
    if(confirm==='reveal')update({revealed:true})
    else{save(fresh(t));select(undefined);setFocus(undefined);check(false);setHint(false)}
    ask(undefined)
   }}/>}
 </>
}
function Confirm({reset,cancel,accept}:{reset:boolean;cancel:()=>void;accept:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog className="lab-panel" ref={ref} onCancel={cancel} aria-label={reset?'Повторить вариант':'Показать решение'}>
  <h3>{reset?'Перемешать пробирки?':'Открыть решение?'}</h3>
  <p>{reset?'Текущие ответы, журнал и отметка этого варианта будут сброшены.':'Появятся все правильные ответы. Попытка не будет засчитана.'}</p>
  <div className="lab-actions"><button onClick={cancel}>Отмена</button><button className="lab-primary" onClick={accept}>{reset?'Начать заново':'Открыть'}</button></div>
 </dialog>
}

