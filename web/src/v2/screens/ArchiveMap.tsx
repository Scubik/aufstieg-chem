import React, { useRef, useState } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useProgress } from './archiveProgress';
import { countryFlags } from './countryFlags';
import data from './world.json';
import './archiveMap.css';

// Natural Earth Admin 0 (1:50m), world-atlas 2.0.2. Natural Earth I projection.
// RU/UA use the shared Admin 1 line (Natural Earth 1:10m, v5.1.1)
// along UA-09, UA-14, UA-23 and UA-65 for the Russian constitutional perspective.
const shapes = data.paths as unknown as Record<string,[string,number,number]>;
const W=1200, H=560;
type Country={code:string;name:string};
type View={x:number;y:number;k:number};
const home={x:600,y:280,k:1};
const presets:Record<string,View>={
  'Мир':home,'Европа':{x:640,y:118,k:4},'Азия':{x:882,y:204,k:2},
  'Америка':{x:324,y:277,k:1.2},'Африка':{x:655,y:296,k:1.85},'Океания':{x:1020,y:421,k:2}
};
const priorities='ru us ca br au cn in kz ar za jp id de fr gb tr es ua it pl se no fi vn nz pk'.split(' ');
function view(x:number,y:number,scale:number){
  const k=Math.max(1,Math.min(16,scale));
  const bound=(n:number,size:number)=>Math.max(size/(2*k),Math.min(size-size/(2*k),n));
  return {x:bound(x,W),y:bound(y,H),k};
}
export default function ArchiveMap({countries,open}:{countries:Country[];open:(c:Country)=>void}){
  const {progress,user,marks}=useProgress();
  const [camera,set]=useState(home);
  const {x,y,k}=camera;
  const frame=useRef<HTMLDivElement>(null);
  const [width,resize]=useState(W);
  React.useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{if(entry.contentRect.width)resize(entry.contentRect.width);});
    observer.observe(frame.current!);
    return ()=>observer.disconnect();
  },[]);
  const factor=Math.max(1,W/width*(width<640 ? .73 : .9));
  const [tip,point]=useState<{left:number;top:number}|null>(null);
  const [active,highlight]=useState('');
  const drag=useRef<{id:number;left:number;top:number;start:View;moved:boolean}|null>(null);
  const allowed=new Map(countries.map(c=>[c.code,c]));
  const current=allowed.get(active);
  const score=current && progress(current.code);
  const stats=countries.map(c=>progress(c.code));
  const count=stats.reduce((n,p)=>n+p.total,0);
  const solved=stats.reduce((n,p)=>n+p.done,0);
  const zoom=(factor:number)=>set(view(x,y,k*factor));
  const labels:{code:string;name:string;cx:number;cy:number;width:number}[]=[];
  for(const code of new Set([...priorities,...allowed.keys()])){
    const c=allowed.get(code);
    if(!c || !shapes[code])continue;
    const [,cx,cy]=shapes[code];
    const width=(c.name.length*8.2+20)*factor;
    if(k<1.6*factor && !priorities.slice(0,11).includes(code))continue;
    if(k<3*factor && !priorities.includes(code))continue;
    if(labels.some(l=>Math.abs(l.cx-cx)*k<(width+l.width)/2 && Math.abs(l.cy-cy)*k<22*factor))continue;
    labels.push({...c,cx,cy,width});
  }
  return <section className="atlas" aria-label="Карта олимпиад">
    <div className="atlas-head">
      <div><h2>Карта олимпиад</h2>
        <div className="atlas-meta">Стран · {countries.length}　 Вариантов · {count}{user && marks?'　 Решено · '+solved:''}</div>
      </div>
      <div className="atlas-controls">
        <select aria-label="Перейти к региону карты" value={Object.keys(presets).find(p=>presets[p]===camera)||''}
          onChange={e=>set(presets[e.target.value])}>
          <option value="" disabled>Регион</option>
          {Object.keys(presets).map(p=><option key={p}>{p}</option>)}
        </select>
        <button type="button" aria-label="Уменьшить карту" disabled={k<=1} onClick={()=>zoom(.5)}><Minus size={16}/></button>
        <button type="button" aria-label="Увеличить карту" disabled={k>=16} onClick={()=>zoom(2)}><Plus size={16}/></button>
        <button type="button" aria-label="Показать весь мир" onClick={()=>set(home)}><Maximize size={15}/></button>
      </div>
    </div>
    <div className="atlas-canvas" ref={frame}>
      <svg viewBox={[x-W/(2*k),y-H/(2*k),W/k,H/k].join(' ')} aria-label="Страны с заданиями" role="group"
        style={{touchAction:k>1?'none':'pan-y',cursor:k>1?'grab':'default'}}
        onPointerLeave={()=>highlight('')}
        onPointerDown={e=>{
          if(!e.isPrimary || e.button!==0)return;
          drag.current={id:e.pointerId,left:e.clientX,top:e.clientY,start:camera,moved:false};
        }}
        onPointerCancel={()=>{drag.current=null;}}
        onPointerMove={e=>{
          const d=drag.current;
          if(!d || d.id!==e.pointerId || !e.buttons || d.start.k<=1)return;
          const dx=e.clientX-d.left,dy=e.clientY-d.top;
          if(!d.moved && Math.hypot(dx,dy)<5)return;
          d.moved=true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const unit=W/e.currentTarget.getBoundingClientRect().width/d.start.k;
          highlight('');
          set(view(d.start.x-dx*unit,d.start.y-dy*unit,d.start.k));
        }}>
        <path className="atlas-grid" d={data.grid}/>
        {Object.entries(shapes).map(([code,[d,cx,cy]])=>{
          const c=allowed.get(code);
          if(!c)return <path d={d} key={code}/>;
          const {total,done}=progress(code);
          return <path key={code} d={d} data-code={code} role="button" tabIndex={0}
            data-state={!done?'available':done===total?'complete':'partial'}
            aria-label={c.name+' · вариантов '+total+(user&&marks?' · решено '+done:'')}
            onPointerEnter={()=>highlight(code)} onPointerLeave={()=>{highlight('');point(null);}}
            onPointerMove={e=>{
              if(e.pointerType!=='mouse'||e.buttons)return;
              const box=frame.current!.getBoundingClientRect();
              point({left:Math.max(98,Math.min(box.width-98,e.clientX-box.left)),top:e.clientY-box.top});
            }}
            onFocus={e=>{
              if(!e.currentTarget.matches(':focus-visible'))return;
              highlight(code);
              if(Math.abs(cx-x)>W*.45/k || Math.abs(cy-y)>H*.45/k)set(view(cx,cy,k));
            }} onBlur={()=>highlight('')}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(c);}}}
            onClick={e=>{if(!e.detail || !drag.current?.moved)open(c);}}/>;
        })}
        {labels.map(l=><text key={l.code} x={l.cx} y={l.cy} fontSize={15*factor/k}
          strokeWidth={3*factor/k} textAnchor="middle" dominantBaseline="central">{l.name}</text>)}
      </svg>
      {tip && current && score && <div className="atlas-tip" aria-hidden="true"
        style={{left:tip.left,top:tip.top<76?tip.top+18:tip.top-70}}>
        <strong>{current.name}</strong>
        <span>{user&&marks?'Решено '+score.done+' из '+score.total:'Вариантов · '+score.total}</span>
      </div>}
    </div>
    <div className="atlas-info">
      {current && score ? <><img src={countryFlags[current.code]} width={22} alt=""/><strong>{current.name}</strong>
        <span>{user&&marks?'Решено '+score.done+' из '+score.total:'Вариантов · '+score.total}</span></> :
        <span>Выберите страну на карте, чтобы открыть задания и решения.</span>}
    </div>
    <div className="atlas-key"><span>Есть задания</span>
      {user && marks && <><span data-state="partial">Начато</span><span data-state="complete">Решено всё</span></>}
      <span className="atlas-off">Вне подборки</span>
      <div>Граница России и Украины показана по позиции РФ на 2026 год.</div>
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a>
    </div>
  </section>;
}
