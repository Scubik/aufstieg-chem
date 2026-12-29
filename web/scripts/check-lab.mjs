// Run with Node 24. A relabeling preserving every visible test would make the puzzle ambiguous.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pairs,prepare} from '../src/v2/lab/variants.ts'
import {labels,color,register} from '../src/v2/lab/reagents.ts'
// Supply the private Worker dataset locally. Never ship this file with the frontend.
const data=JSON.parse(readFileSync(process.argv[2],'utf8'))
const {variants,observe}=prepare(data)
const refs=new Set(data.docs.map(d=>d.key))
assert.equal(refs.size,data.docs.length)
assert.equal(register[83],'ИКБ')
for(const d of data.docs){
 assert(['tasks.olimpiada.ru','file.chemistry-olympiad.com'].includes(new URL(d.url).hostname))
 for(const id of d.hits)assert(labels[id],id)
}
function atoms(side){
 const result={}
 for(const part of side.split('+')){
  const [,coefficient,formula]=part.match(/^(\d*)(.+)$/)
  let rest=formula
  const stack=[{}]
  while(rest){
   const [,symbol,n]=rest.match(/^([A-Z][a-z]?|[()\[\]])(\d*)/)
   rest=rest.slice(symbol.length+n.length)
   if(symbol==='('||symbol==='['){stack.push({});continue}
   const items=symbol===')'||symbol===']'?stack.pop():{[symbol]:1}
   const frame=stack[stack.length-1]
   for(const [key,value] of Object.entries(items))frame[key]=(frame[key]||0)+value*Number(n||1)
  }
  assert.equal(stack.length,1)
  for(const [key,value] of Object.entries(stack[0]))result[key]=(result[key]||0)+value*Number(coefficient||1)
 }
 return result
}
for(const item of data.eqs){
 assert(item.refs.length&&item.refs.every(r=>refs.has(r)))
 const [a,b]=item.formula.split('→')
 assert.deepEqual(atoms(a),atoms(b),item.formula)
 for(const reagent of a.split('+'))assert(labels[reagent.replace(/^\d+/,'')],reagent)
}
const seen=new Set()
for(const test of variants){
 const {id,list,source}=test
 assert(!seen.has(id));seen.add(id)
 if(source)assert(refs.has(source))
 assert.equal(list.length,new Set(list).size)
 for(const [a,b] of pairs(list)){
   assert(labels[a]&&labels[b])
   assert(observe(a,b),a+' + '+b)
   assert.equal(observe(a,b),observe(b,a))
 }
 const outcome=(a,b)=>{const r=observe(a,b);return r.title+' '+(r.excess?.title||'')}
 function count(seq){
   if(seq.length===list.length)return 1
   const x=list[seq.length]
   return list.filter(a=>color(a)[0]===color(x)[0]&&!seq.includes(a)&&seq.every((b,i)=>outcome(a,b)===outcome(x,list[i]))).reduce((n,a)=>n+count([...seq,a]),0)
 }
 assert.equal(count([]),1,'Неоднозначный вариант '+id)
 console.log(id,pairs(list).length)
}
console.log('OK',variants.length,Object.keys(data.observations).length,data.docs.length,data.eqs.length)

