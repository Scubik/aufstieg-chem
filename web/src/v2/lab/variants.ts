import {createContext,useContext} from 'react'
import {pair,type Observation} from './chemistry.ts'
import {register,type Stage} from './reagents.ts'
export interface Variant { id:string; stage:Stage; title:string; list:string[]; hint:string; source?:string; year?:string }
export function pairs(list:string[]){return list.flatMap((a,i)=>list.slice(i+1).map(b=>[a,b]))}
export function shuffle(list:string[]){
 const a=list.slice()
 for(let n=a.length-1;n>0;n--){const i=Math.floor(Math.random()*(n+1));[a[i],a[n]]=[a[n],a[i]]}
 return a
}


export type Entry={key:string;stage:string;year:string;grades:number[];area:string;type:string;url:string;hits:string[];limited?:boolean}
type Base={id:string;stage:Stage;title:string;hint:string;prompt:string;explain:string;source?:string;expert?:boolean;reagents?:string[]}
export type Qualitative=Base&{list:string[];colors?:string[];tests:{name:string;results:string[];lines?:string[][]}[];pairs?:string[][];pairLines?:string[][][]}
export type Titration=Base&{titrant:string;indicator:string;before:string;after:string;startColor:string;endColor:string;volume:number;question:string;unit:string;factor:number;inverse?:boolean;offset?:number}
export type Exercise=Base&({options:string[]}|{equations:string[]})
export type Practical=Qualitative|Titration|Exercise
export type LabPayload={variants:Variant[];practicals?:Practical[];observations:Record<string,Observation>;docs:Entry[];eqs:{formula:string;refs:string[]}[]}
export function prepare({variants,observations,docs,eqs,practicals=[]}:LabPayload){
 const observe=(a:string,b:string):Observation|undefined=>observations[pair(a,b)]
 const byKey=new Map(docs.map(d=>[d.key,d]))
 const years=Array.from(new Set(docs.map(d=>d.year))).sort().reverse()
 const sources=new Map<string,typeof eqs>()
 for(const eq of eqs){
  const reactants=eq.formula.split('→')[0].split('+').map(x=>x.replace(/^\d+/,''))
  if(reactants.length!==2)continue
  const k=pair(reactants[0],reactants[1])
  sources.set(k,[...sources.get(k)||[],eq])
 }
 const known=(a:string,b:string)=>observe(a,b)||sources.has(pair(a,b))
 const playable=register.filter(a=>register.some(b=>known(a,b)))
 const papers=new Map<string,Entry[]>()
 for(const d of docs){
  const key=[d.stage,d.year,d.area,d.grades].join('/')
  papers.set(key,[...papers.get(key)||[],d])
 }
 const volumes=[...papers.values()].map(files=>files.sort((a,b)=>Number(b.type.startsWith('Задания'))-Number(a.type.startsWith('Задания'))))
 const paperOf=new Map(volumes.flatMap(files=>files.map(d=>[d.key,files] as const)))
 return {variants,practicals,volumes,paperOf,observe,docs,eqs,byKey,years,sources,known,playable}
}
export const LabContext=createContext<ReturnType<typeof prepare>|null>(null)
export const useLab=()=>useContext(LabContext)!
