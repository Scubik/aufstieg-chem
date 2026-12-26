import React,{useEffect,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,GripVertical} from 'lucide-react';
import type {Announcement} from '../data/announcement';

type Props={
  items:Announcement[];
  busy:boolean;
  choose:(item:Announcement,remove?:boolean)=>void;
  move:(from:number,to:number)=>void;
};

export function AnnouncementList({items,busy,choose,move}:Props){
  const list=useRef<HTMLUListElement>(null);
  const stop=useRef<((commit:boolean)=>void)|null>(null);
  const [dragging,setDragging]=useState(false);
  useEffect(()=>()=>stop.current?.(false),[]);
  function start(e:React.PointerEvent<HTMLButtonElement>,from:number){
    const box=list.current;
    if(!box||busy||stop.current||!e.isPrimary||e.button!==0)return;
    const handle=e.currentTarget;
    const id=e.pointerId;
    handle.setPointerCapture(id);
    const rows=Array.from(box.children) as HTMLElement[];
    const row=rows[from];
    const startY=e.clientY;
    const scroll=box.scrollTop;
    const top=row.offsetTop, bottom=top+row.offsetHeight;
    let y=startY,to=from,frame=0;
    function draw(){
      if(!box)return;
      const rect=box.getBoundingClientRect();
      const speed=y<rect.top+36?-1:y>rect.bottom-36?1:0;
      if(speed&&Math.abs(y-startY)>4)box.scrollTop+=speed*9;
      const delta=Math.min(box.scrollHeight-row.offsetTop-row.offsetHeight,
        Math.max(-row.offsetTop,y-startY+box.scrollTop-scroll));
      to=from;
      rows.forEach((other,i)=>{
        if(i===from)return;
        const middle=other.offsetTop+other.offsetHeight/2;
        if(i<from&&top+delta<middle)to=Math.min(to,i);
        if(i>from&&bottom+delta>middle)to=Math.max(to,i);
      });
      rows.forEach((other,i)=>{
        const shift=i===from?delta:i>=to&&i<from?row.offsetHeight:i<=to&&i>from?-row.offsetHeight:0;
        other.style.transform='translateY('+shift+'px)';
      });
    }
    function tick(){draw();frame=requestAnimationFrame(tick)}
    function update(event:PointerEvent){if(event.pointerId===id)y=event.clientY}
    function finish(event:PointerEvent){
      if(event.pointerId!==id)return;
      update(event);draw();stop.current?.(event.type==='pointerup');
    }
    function cancel(){stop.current?.(false)}
    function escape(event:KeyboardEvent){
      if(event.key==='Escape'){event.preventDefault();cancel()}
    }
    stop.current=commit=>{
      stop.current=null;
      cancelAnimationFrame(frame);
      handle.removeEventListener('pointermove',update);
      handle.removeEventListener('pointerup',finish);
      handle.removeEventListener('lostpointercapture',cancel);
      window.removeEventListener('blur',cancel);
      window.removeEventListener('keydown',escape);
      if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
      rows.forEach(el=>el.style.removeProperty('transform'));
      row.classList.remove('news-moving');
      setDragging(false);
      if(commit&&to!==from)move(from,to);
    };
    handle.addEventListener('pointermove',update);
    handle.addEventListener('pointerup',finish);
    handle.addEventListener('lostpointercapture',cancel);
    window.addEventListener('blur',cancel);
    window.addEventListener('keydown',escape);
    row.classList.add('news-moving');
    setDragging(true);
    tick();
  }
  return <ul ref={list} className={'news-list'+(dragging?' news-dragging':'')} aria-busy={busy}>
    {items.map((item,i)=><li key={item.id}>
      {items.length>1&&<div className="order-controls">
        <button type="button" className="news-grip" title="Перетащить" aria-label={'Перетащить «'+item.title+'»'}
          disabled={busy} onPointerDown={e=>start(e,i)}
          onKeyDown={e=>{
            if(e.key==='ArrowUp'||e.key==='ArrowDown'){
              e.preventDefault();move(i,i+(e.key==='ArrowUp'?-1:1));
            }
          }}><GripVertical size={21}/></button>
        <button type="button" disabled={busy||dragging||i===0} title="Выше" aria-label={'Выше «'+item.title+'»'}
          onClick={()=>move(i,i-1)}><ArrowUp size={16}/></button>
        <button type="button" disabled={busy||dragging||i===items.length-1} title="Ниже" aria-label={'Ниже «'+item.title+'»'}
          onClick={()=>move(i,i+1)}><ArrowDown size={16}/></button>
      </div>}
      <div className="news-content">
        <strong>{item.title}</strong><p>{item.body.length>160?item.body.slice(0,160)+'…':item.body}</p>
        <div className="note-actions">
          <button type="button" disabled={busy||dragging} onClick={()=>choose(item)}>Редактировать</button>
          <button type="button" disabled={busy||dragging} className="news-delete" onClick={()=>choose(item,true)}>Удалить</button>
        </div>
      </div>
    </li>)}
  </ul>;
}
