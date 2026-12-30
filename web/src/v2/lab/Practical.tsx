import ReactionReview from './ReactionReview'
import React,{useEffect,useRef,useState} from 'react'
import {ArrowLeft,Lightbulb,RotateCcw} from 'lucide-react'
import {describeResult,ResultSign,SignLegend} from './Signs'
import {shuffle,useLab,type Practical,type Qualitative,type Titration,type Entry} from './variants'
import {stages,sub} from './reagents'
import {Tube} from './Visual'
import {Burette,answer,fmt} from './Titrator'
import {caption} from './Paper'
import {setup,solution,ExercisePanel} from './Exercise'

export type Trial={
 order:string[];answers:string[];log:number[][];solved:boolean;revealed:boolean;volume:number;readings:number[];retry?:number;value:string
}
export function freshTrial(t:Practical,previous?:string[]):Trial{
 const order='list' in t?shuffle(t.list):[]
 if(order.length>1&&order.every((x,i)=>previous?.[i]===x))order.push(order.shift()!)
 const initial='options' in t||'equations' in t?setup(t):{order,answers:order.map(()=>'')}
 return {...initial,log:[],solved:false,revealed:false,volume:0,readings:[],value:''}
}
export type Change=(p:Partial<Trial>)=>void
export type RunProps={r:Trial;change:Change}
const formula=(s:string)=>s.split(' + ').map(part=>/^[A-Za-z0-9()[\]·]+$/.test(part)?sub(part):part).join(' + ')
function shade(desc:string){
 const s=desc.toLowerCase().replace(/ё/g,'е')
 return /голуб|син/.test(s)?'#55aee3':/бур|корич/.test(s)?'#a36339':/фиолет/.test(s)?'#9471ce':/зелен/.test(s)?'#64be98':/роз|малин/.test(s)?'#f2a4c6':/красн/.test(s)?'#cf5656':/оранж/.test(s)?'#e58432':/желт/.test(s)?'#f4d15b':/бел/.test(s)?'#fff':'#dceef8'
}
function Samples({t,r,change,reset}:{t:Qualitative;reset:()=>void}&RunProps){
 const [first,select]=useState<number>()
 const {order,log}=r
 const [mixing,setMixing]=useState(!!t.pairs&&(!log.length||log[0][1]>=0))
 const output=useRef<HTMLDivElement>(null)
 const index=order.map(x=>t.list.indexOf(x))
 const describe=(i:number)=>t.colors?.[index[i]]||'Бесцветный раствор'
 const title=([i,j]:number[])=>'№ '+(i+1)+' + '+(j<0?t.tests[-j-1].name:'№ '+(j+1))
 const result=([i,j]:number[])=>describeResult(j<0?t.tests[-j-1].results[index[i]]:t.pairs![index[i]][index[j]],order[i],j<0?t.tests[-j-1].name:undefined)
 function test(i:number,j:number){
  const [a,b]=j>=0&&i>j?[j,i]:[i,j]
  change({log:[[a,b],...log.filter(([x,y])=>x!==a||y!==b)]})
  setMixing(j>=0)
  select(undefined)
  requestAnimationFrame(()=>output.current?.scrollIntoView({block:'nearest'}))
 }
 const n=order.length
 const count=log.filter(([,j])=>mixing===(j>=0)).length
 function cell(i:number,j:number){
  if(i===j)return <i key={i} aria-hidden>—</i>
  const [a,b]=j>=0&&i>j?[j,i]:[i,j]
  const at=log.findIndex(([x,y])=>a===x&&b===y)
  const label=title([i,j])+(at>=0?' · '+result([a,b]):'')
  return <button key={i} title={label} aria-label={label} data-active={at===0&&first===undefined}
   data-tried={at>=0} onClick={()=>test(i,j)}>{at>=0?<ResultSign text={result([a,b])}/>:'+'}</button>
 }
 return <div className="lab-stack">
  <section className="lab-panel">
   <h3>Пробы</h3>
   <p>{t.pairs?'Выберите две пробирки или нажмите на пересечение их номеров в таблице.':'Выберите образец и способ проверки в таблице.'} Для каждого опыта берётся свежая порция.</p>
   <div className="lab-rack">{order.map((_,i)=><button key={i} aria-pressed={i===first} title={describe(i)}
    onClick={()=>first===i?select(undefined):first===undefined||!t.pairs?select(i):test(first,i)}>
    <Tube fill={shade(describe(i))}/><b>№ {i+1}</b></button>)}</div>
   {first!==undefined&&<><strong>№ {first+1} · {describe(first)}</strong>
    {t.tests.length>0&&<div className="lab-actions">{t.tests.map((a,j)=><button key={j} onClick={()=>test(first,-1-j)}>{a.name}</button>)}</div>}</>}
   <div className="lab-between">
    {t.pairs&&t.tests.length?<div className="lab-actions">
     <button aria-pressed={mixing} onClick={()=>{select(undefined);setMixing(true)}}>Смешивание</button>
     <button aria-pressed={!mixing} onClick={()=>{select(undefined);setMixing(false)}}>Проверки</button>
    </div>:<h3>{mixing?'Таблица смешивания':'Таблица проверок'}</h3>}
    <span>{count} / {mixing?n*(n-1)/2:t.tests.length*n}</span>
   </div>
   <div className="lab-matrix-scroll">
    <div className="lab-grid lab-matrix" style={{gridTemplateColumns:(mixing?'22px':'minmax(100px,1.8fr)')+' repeat('+n+',minmax(0,1fr))',minWidth:(mixing?22:100)+n*30}}>
     <i>{mixing?'№':'Проверка'}</i>{order.map((_,i)=><b key={i}>{i+1}</b>)}
     {mixing?order.map((_,j)=><React.Fragment key={j}><b>{j+1}</b>{order.map((_,i)=>cell(i,j))}</React.Fragment>):
      t.tests.map((a,j)=><React.Fragment key={j}><span>{a.name}</span>{order.map((_,i)=>cell(i,-1-j))}</React.Fragment>)}
    </div>
   </div>
   <SignLegend/>
   <div ref={output} className="lab-observation" role="status">
    {first===undefined&&log.length&&mixing===(log[0][1]>=0)?<div className="lab-result"><div><b>{title(log[0])}</b><div>{result(log[0])}</div></div></div>:
     <small>Выберите ячейку, чтобы увидеть результат опыта.</small>}
   </div>
  </section>
  <section className="lab-panel"><div className="lab-between"><h3>Журнал наблюдений · {log.length}</h3>
   <button className="lab-plain" onClick={reset}><RotateCcw size={15}/>Сбросить всё</button></div>
   {!log.length&&<p>Здесь появятся результаты проб.</p>}
   <div className="lab-log">{log.map(([i,j])=><button style={{gridTemplateColumns:'minmax(90px,32%) 1fr'}} key={i+':'+j} onClick={()=>test(i,j)}><b>{title([i,j])}</b><span>{result([i,j])}</span></button>)}</div>
  </section>
 </div>
}
function Identification({t,r,change,checked}:{t:Qualitative;checked:boolean}&RunProps){
 return <><p>Каждый ответ используется один раз.</p>{r.order.map((id,i)=><label key={i}>№ {i+1}
  <select value={r.revealed?id:r.answers[i]} disabled={r.solved||r.revealed} data-ok={r.solved||checked&&r.answers[i]===id?'yes':checked&&!r.revealed?'no':''}
   onChange={e=>{const answers=r.answers.slice(),j=answers.indexOf(e.target.value);if(j>=0&&e.target.value)answers[j]=answers[i];answers[i]=e.target.value;change({answers})}}>
   <option value="">Выберите вещество</option>{t.list.map(x=><option key={x} value={x}>{formula(x)}</option>)}
  </select></label>)}</>
}
function Calculation({t,r,change}:{t:Titration}&RunProps){
 return <>
  <p>{t.question} ({t.unit})</p>
  <input className="lab-field" type="text" inputMode="decimal" aria-label={t.question} value={r.revealed?fmt(answer(t,t.volume),7):r.value}
   disabled={r.solved||r.revealed} onChange={e=>change({value:e.target.value})} placeholder="Ответ числом"/>
  <small>Допуск ±0,5 %. Используйте средний объём и не менее трёх значащих цифр.</small>
 </>
}
export function Confirm({reset,cancel,accept}:{reset:boolean;cancel:()=>void;accept:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog className="lab-panel" ref={ref} onCancel={cancel} aria-label={reset?'Повторить вариант':'Показать решение'}>
  <h3>{reset?'Начать заново?':'Открыть решение?'}</h3>
  <p>{reset?'Ответы и журнал этой попытки будут сброшены. Полученные достижения сохранятся.':'Появятся правильные ответы. Попытка не будет засчитана.'}</p>
  <div className="lab-actions"><button onClick={cancel}>Отмена</button><button className="lab-primary" onClick={accept}>{reset?'Начать заново':'Открыть'}</button></div>
 </dialog>
}
export function Station({t,r,save,back,notebook,backLabel}:{t:Practical;r:Trial;save:(r:Trial)=>void;back:()=>void;notebook:(d:Entry[])=>void;backLabel:string}){
 const {paperOf}=useLab()
 const files=t.source?paperOf.get(t.source):undefined
 const [checked,check]=useState(false),[hint,help]=useState(false),[confirm,ask]=useState<'new'|'reveal'>()
 const [attempt,setAttempt]=useState(0)
 const change:Change=p=>{check(false);save({...r,...p})}
 const done=r.solved||r.revealed
 const value=Number(r.value.trim().replace(',','.'))
 const exercise='options' in t||'equations' in t
 const allowed=exercise?solution(t,r).ready:'list' in t?r.answers.every(Boolean):r.retry===undefined&&r.readings.length===2&&!!r.value.trim()&&Number.isFinite(value)
 function verify(){
  if(exercise)return solution(t,r).valid
  if('list' in t)return r.order.every((x,i)=>r.answers[i]===x)
  const expected=answer(t,t.volume)
  return r.readings.length===2&&r.readings.every(v=>v===t.volume)&&Math.abs(value-expected)<=Math.abs(expected)*0.005+1e-12
 }
 return <>
  <div className="lab-between"><button className="lab-plain" onClick={back}><ArrowLeft size={16}/>{backLabel}</button>
   <button className="lab-plain" onClick={()=>ask('new')}><RotateCcw size={15}/>Заново</button></div>
  <span className="lab-over">{stages[t.stage]} этап · {files?caption(files[0]):'Авторский вариант'}{t.expert&&' · Повышенная сложность'}</span>
  <h2>{t.title}</h2>
  {t.source==='mun2024_75'&&<small>В архиве указан 11 класс, в файле задания — 10 класс. Вопрос составлен по общему фрагменту задания и критериев.</small>}
  <section className="lab-panel"><div>{t.prompt}</div>
   {'list' in t?<div className="lab-formulas">{t.list.map(x=><span key={x}>{formula(x)}</span>)}</div>:'volume' in t?<small>Тренировочная модель. Расход титранта и условия подобраны для виртуального опыта.</small>:<small>Короткое задание по материалам работы.</small>}
   <div className="lab-between">{t.hint&&<button className="lab-plain" onClick={()=>help(!hint)}><Lightbulb size={16}/>{hint?'Скрыть подсказку':'Подсказка'}</button>}
   {files&&<button className="lab-plain" onClick={()=>notebook(files)}>Оригинал и тетрадь →</button>}</div>
   {hint&&<p className="lab-hint">{t.hint}</p>}
  </section>
  <div className="lab-work">
   {exercise?<ExercisePanel t={t} r={r} change={change}/>:'list' in t?<Samples key={attempt} t={t} r={r} change={change} reset={()=>ask('new')}/>:<Burette t={t} r={r} change={change}/>}
   <section className="lab-panel lab-answer">
    <h3>{r.revealed?'Ключ к варианту':'Ваш ответ'}</h3>
    {exercise?null:'list' in t?<Identification t={t} r={r} change={change} checked={checked}/>:<Calculation t={t} r={r} change={change}/>}
    {done?<><strong className="lab-hint" role="status">{r.solved?'Вариант решён!':'Открыт ключ. Попытка не засчитана.'}</strong>
      {'volume' in t&&<div>V = {fmt(t.volume)} мл · {fmt(answer(t,t.volume),7)} {t.unit}</div>}
      <p>{t.explain}</p><button className="lab-primary" onClick={back}>{backLabel}</button></>:
     <>{checked&&<div role="status">{exercise?'Ответ неверный. Попробуйте ещё раз.':'list' in t?'Проверьте выделенные ответы.':
       r.readings.some(v=>v!==t.volume)?r.readings.map((v,i)=><p key={i}>Проба {i+1} · {v<t.volume?'титранта недостаточно':v>t.volume?'избыток титранта':'объём верный'}</p>):
       'Оба объёма верны. Проверьте единицы и коэффициенты реакции.'}</div>}
      <button className="lab-primary" disabled={!allowed} onClick={()=>verify()?change({solved:true}):check(true)}>Проверить</button>
      <button className="lab-plain" onClick={()=>ask('reveal')}>Показать решение</button></>}
   </section>
  </div>
  {done&&'list' in t&&<ReactionReview task={t} order={r.order}/>}
  {confirm&&<Confirm reset={confirm==='new'} cancel={()=>ask(undefined)} accept={()=>{
   if(confirm==='reveal')change({revealed:true})
   else{save(freshTrial(t,r.order));check(false);help(false);setAttempt(attempt+1)}
   ask(undefined)
  }}/>}
 </>
}

