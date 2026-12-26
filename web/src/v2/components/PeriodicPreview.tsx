import React from 'react';
import {ArrowRight,Check} from 'lucide-react';
import type {InorganicChainMeta} from '../../types/models';
import {CHAIN_BY_Z} from './periodicChains';
import './periodicPreview.css';

// Rows follow the family colours in mendeleev/data/metadata.js.
const rows=[
  'H - - - - - - - - - - - - - - - - He',
  'Li Be - - - - - - - - - - B C N O F Ne',
  'Na Mg - - - - - - - - - - Al Si P S Cl Ar',
  'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
  'Cs Ba * Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
  'Fr Ra ** Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
  '- - La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu -',
  '- - Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr -'
];
const first=[1,3,11,19,37,55,87,57,89];
function family(symbol:string,x:number,y:number){
  if(y===7||symbol==='*')return '#daa7ce';
  if(y===8||symbol==='**')return '#e680a8';
  if(['H','C','N','O','P','S','Se'].includes(symbol))return '#79bde8';
  if(['B','Si','Ge','As','Sb','Te','Po'].includes(symbol))return '#74d1d8';
  if(x===0)return '#ec8b7a';
  if(x===1)return '#f2ac72';
  if(x===17)return '#a8a3d9';
  if(x===16)return '#c79cd9';
  return x<12?'#f8e17d':'#8cd08d';
}
const cells=rows.flatMap((row,y)=>{
  let z=first[y];
  return row.split(' ').map((symbol,x)=>{
    if(symbol==='-')return null;
    const marker=symbol.startsWith('*');
    const chain=marker?undefined:CHAIN_BY_Z.get(z);
    z+=marker?15:1;
    return {symbol,chain,style:{gridRow:y+1,gridColumn:x+1,background:family(symbol,x,y),
      animationDelay:(x*43+y*26)+'ms',marginTop:y===7?'0.24em':undefined}};
  });
});

type Props={items:InorganicChainMeta[];completed:Set<string>;onOpen:()=>void};
export function PeriodicPreview({items,completed,onOpen}:Props){
  const done=new Set(items.filter(item=>completed.has(item.id)).map(item=>item.id));
  const [visible,setVisible]=React.useState(false);
  const ref=React.useRef<HTMLButtonElement>(null);
  React.useEffect(()=>{
    if(!ref.current||!window.IntersectionObserver){setVisible(true);return}
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));
    observer.observe(ref.current);
    return ()=>observer.disconnect();
  },[]);
  return <button type="button" ref={ref} className="periodic-preview" onClick={onOpen}
    aria-label="Открыть таблицу Менделеева" aria-describedby="periodic-preview-info">
    <span className="pp-intro">
      <span className="pp-heading">Таблица Менделеева</span>
      <span className="pp-info" id="periodic-preview-info">Выберите элемент, изучите его свойства и откройте цепочку превращений.
        {done.size>0&&<span className="pp-progress"><Check size={16}/>Решено цепочек · {done.size} из {items.length}</span>}
      </span>
      <span className="v2-btn primary">Открыть таблицу <ArrowRight size={17}/></span>
    </span>
    <span className={'pp-grid'+(visible?' pp-visible':'')} aria-hidden="true">
      {cells.map(cell=>cell&&<span className="pp-cell" key={cell.symbol} style={cell.style}>
        {cell.symbol}
        {cell.chain&&done.has(cell.chain)&&<span className="pp-tick"><Check strokeWidth={4}/></span>}
      </span>)}
    </span>
  </button>;
}
