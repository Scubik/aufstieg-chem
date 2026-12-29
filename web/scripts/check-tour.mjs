// Run with Node 24, passing the private lab.json path as the first argument.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {prepare} from '../src/v2/lab/variants.ts'
const data=prepare(JSON.parse(readFileSync(process.argv[2],'utf8')))
const {practicals,variants,volumes,byKey}=data
const ids=new Set(variants.map(v=>v.id))
const covered=new Set()
for(const t of practicals){
 const {id,source,stage}=t
 assert(!ids.has(id)&&id.startsWith(stage+'-'),id)
 ids.add(id)
 if(source){
  assert.equal(byKey.get(source)?.stage,stage,id)
  covered.add(source)
 }
 assert(t.prompt&&t.explain&&t.title,id)
 if(t.list){
  const n=t.list.length
  assert.equal(new Set(t.list).size,n,id)
  if(t.colors)assert.equal(t.colors.length,n,id)
  for(const a of t.tests)assert(a.results.length===n&&a.results.every(Boolean),id)
  if(t.pairs){
   assert.equal(t.pairs.length,n,id)
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)assert(t.pairs[i][j]&&t.pairs[i][j]===t.pairs[j][i],id)
  }
  // No non-trivial permutation may preserve all the observations.
  function matches(seq){
   if(seq.length===n)return 1
   const i=seq.length
   let count=0
   for(let j=0;j<n&&count<2;j++){
    if(seq.includes(j)||t.colors?.[i]!==t.colors?.[j]||t.tests.some(a=>a.results[i]!==a.results[j])||t.pairs&&seq.some((v,k)=>t.pairs[i][k]!==t.pairs[j][v]))continue
    count+=matches(seq.concat(j))
   }
   return count
  }
  assert.equal(matches([]),1,id)
 }else if(t.options){
  assert.equal(new Set(t.options).size,3,id)
 }else if(t.equations){
  for(const formula of t.equations)assert(data.eqs.some(e=>e.formula===formula&&e.refs.some(key=>data.paperOf.get(source).some(f=>f.key===key))),id)
 }else{
  assert(t.volume>0&&t.volume<=25&&Math.abs(Math.round(t.volume*20)-t.volume*20)<1e-6,id)
  assert((t.inverse?t.factor/t.volume:t.factor*t.volume)+(t.offset||0)>0,id)
  assert(t.indicator&&t.before&&t.after&&t.startColor&&t.endColor&&t.question&&t.unit,id)
 }
}
for(const files of volumes)assert(files.some(d=>covered.has(d.key)),files[0].key)
console.log('Verified',volumes.length,'archive groups and',ids.size,'exercises')
