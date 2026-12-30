import React, { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Send } from 'lucide-react'
import { AccountStatus, type useUserSort } from './AdminDirectory'
import '../styles/people.css'

export function TelegramLink({name}:{name?:string}) {
  if(!name)return null
  return <a className="people-tg" target="_blank" rel="noopener noreferrer" href={'https://t.me/'+name}
    title="Ник указан пользователем, владение не проверено"><Send size={14} aria-hidden />@{name}</a>
}

type Props<T> = {
  id:string; title:string; rows:T[]; uid:(item:T)=>string
  resetKey:string; controls:React.ReactNode; sort?:ReturnType<typeof useUserSort>
  empty?:string; children:(item:T)=>React.ReactNode
}
export function PeopleList<T>({id,title,rows,uid,resetKey,controls,sort,empty,children}:Props<T>) {
  const [size,resize]=useState(10)
  const [page,go]=useState(0)
  const [expanded,expand]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const anchor=useRef<HTMLElement>(null)
  const button=useRef<HTMLButtonElement>(null)
  const key=sort?.orderKey
  useEffect(()=>{go(0)},[resetKey,key,size])
  useEffect(()=>{
    if(!expanded)return
    const box=dialog.current!
    box.showModal()
    button.current?.focus({preventScroll:true})
    return ()=>box.close()
  },[expanded])

  const filtered=sort?rows.filter(row=>sort.matches(uid(row))):rows
  const pages=Math.max(1,Math.ceil(filtered.length/size))
  const current=Math.min(page,pages-1)
  const first=current*size
  const subset=filtered.slice(first,first+size)
  const active=new Set(subset.map(uid))
  const count=filtered.length
  function move(next:number){
    go(next)
    if(expanded)dialog.current?.scrollTo(0,0)
    else anchor.current?.scrollIntoView({block:'start'})
  }
  function toggle(){
    if(expanded)requestAnimationFrame(()=>button.current?.focus({preventScroll:true}))
    expand(!expanded)
  }
  function pager(bottom=false){
    return <div className="people-pager">
      <span aria-live={bottom?'off':'polite'}>{count ? (first+1)+'–'+(first+subset.length)+' из '+count : 'Найдено 0'}</span>
      {!bottom&&<select value={size} aria-label="Строк на странице" onChange={e=>resize(Number(e.target.value))}>
        {[10,25,50,100].map(n=><option key={n} value={n}>По {n}</option>)}
      </select>}
      {pages>1&&<div>
        <button type="button" disabled={!current} aria-label="Предыдущая страница" onClick={()=>move(current-1)}><ChevronLeft size={17}/></button>
        <select aria-label="Номер страницы" value={current} onChange={e=>move(Number(e.target.value))}>
          {Array.from({length:pages},(_,i)=><option key={i} value={i}>{i+1} / {pages}</option>)}
        </select>
        <button type="button" disabled={current===pages-1} aria-label="Следующая страница" onClick={()=>move(current+1)}><ChevronRight size={17}/></button>
      </div>}
    </div>
  }
  const body=<>
    <div className="people-head">
      <div className="people-title">
        <h3>{title}</h3>
        <button className="people-expand" ref={button} type="button" onClick={toggle}>
          {expanded?<><Minimize2 size={16}/>Свернуть</>:<><Maximize2 size={16}/>На весь экран</>}
        </button>
      </div>
      <div className="people-controls">{controls}{sort?.controls}</div>
      {sort?.summary(rows.map(uid))}
      {pager()}
    </div>
    {!count&&<p className="people-empty">{empty||'Совпадений нет. Измените поиск или фильтры.'}</p>}
    {subset.map(row=><article key={uid(row)} className="people-row">{children(row)}</article>)}
    {pages>1&&pager(true)}
  </>
  return <section className="people-list" ref={anchor} id={id} aria-label={title}>
    {/* When filtering by plan, resolve off-page memberships as well. */}
    {sort?.rank&&<div hidden>{rows.map(uid).filter(k=>!active.has(k)).map(k=>
      <AccountStatus key={k} uid={k} rank={sort.rank} identity={k}/>)}</div>}
    {expanded?<dialog className="people-full" ref={dialog} aria-label={title}
      onCancel={e=>{e.preventDefault();toggle()}}>{body}</dialog>:body}
  </section>
}

export function Metrics({values}:{values:[string,React.ReactNode][]}){
  return <dl className="people-metrics">{values.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
