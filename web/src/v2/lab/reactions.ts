import type {prepare,Qualitative,Variant} from './variants'
import {pair} from './chemistry'
import {sub} from './reagents'
function lookup(lab:Lab,a:string,b:string,active:boolean){
 const result=new Set<string>()
 for(const x of salts(a))for(const y of salts(b)){
  if(x===y)continue
  const obs=lab.observe(x,y)
  if(obs?.equation)result.add(obs.equation)
  if(obs?.excess?.equation&&obs.excess.equation!==obs.equation)result.add('Избыток реагента · '+obs.excess.equation)
  const exact=lab.sources.get(pair(x,y))||[]
  for(const eq of exact)result.add(pretty(eq.formula))
  if(obs?.equation||exact.length)continue
  for(const i of [x,...ions[x]||[]])for(const j of [y,...ions[y]||[]]){
   for(const line of ionic.get(pair(i,j))||[]){
    if(active||!/[↑↓]/.test(line))result.add(line)
   }
  }
 }
 return [...result]
}
function reagent(name:string){
 const key=name.replace(/[₀-₉]/g,d=>String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)))
 if(/Водный аммиак|Аммиак с раствором/.test(key))return 'NH3'
 if(/Пищевая сода/.test(key))return 'NaHCO3'
 if(/Стадия со щелочью|Стадия со щёлочью/.test(key))return 'NaOH'
 if(/Фильтрат|Подкисление|KMnO4 в H2SO4/.test(key))return ''
 return key.match(/[A-Z][A-Za-z0-9()[\]]+/)?.[0]||''
}
export function collect(lab:Lab,t:Variant|Qualitative,order:string[]){
 const rows:Row[]=[]
 const real='tests' in t
 const id=(i:number)=>'№ '+(i+1)+' · '+formula(order[i])
 function push(i:number,j:number,note:string,name:string,b:string,provided?:string[]){
  const active=!/изменений нет|без видимых изменений|осадка и пузырьков нет|подписанную проверку|не выявлена|отделено|не прошел|не прошёл/i.test(note)
  const lines=provided??lookup(lab,order[i],b,active)
  rows.push({name,note,lines,numbers:j<0?[i]:[i,j]})
 }
 if(!real||t.pairs)order.forEach((x,i)=>order.forEach((y,j)=>{
  if(i>=j)return
  const note=real?t.pairs![t.list.indexOf(x)][t.list.indexOf(y)]:lab.observe(x,y)?.title||''
  push(i,j,note,id(i)+' + '+id(j),y,real?t.pairLines?.[t.list.indexOf(x)][t.list.indexOf(y)]:undefined)
 }))
 if(real)for(const test of t.tests){
  const reactant=reagent(test.name)
  order.forEach((x,i)=>{
   const note=test.results[t.list.indexOf(x)]
   if(test.lines||reactant&&reactant!==x&&t.source!=='reg2014_28'&&!/водной вытяжкой|остатком/.test(test.name))push(i,-1,note,id(i)+' · '+test.name,reactant,test.lines?.[t.list.indexOf(x)])
  })
 }
 // Expert sets specify ionic equations for these conditions, including negative tests.
 if(real&&t.expert)return rows
 const used=new Set(rows.flatMap(r=>r.lines))
 for(const eq of lab.eqs){
  const line=pretty(eq.formula)
  if(used.has(line))continue
  const left=eq.formula.split('→')[0].split('+').map(x=>x.replace(/^\d+/,'')).filter(x=>x!=='H2O')
  const numbers=left.map(x=>order.findIndex(y=>salts(y).includes(x)))
  const match=left.length>=2&&numbers.every(i=>i>=0)&&new Set(numbers).size===numbers.length
  if(match&&(!real||t.pairs)){
   rows.push({name:numbers.map(id).join(' + '),note:'Возможная реакция в условиях задания.',lines:[line],numbers})
   used.add(line)
  }
 }
 if(real)for(const [name,...lines] of extras[t.source||'']||[]){
  rows.push({name,note:'',lines,numbers:[]})
 }
 return rows
}
type Lab=ReturnType<typeof prepare>
type Row={name:string;note:string;lines:string[];numbers:number[]}
export const formula=(s:string)=>/^[A-Za-z0-9()[\]·]+$/.test(s)?sub(s):s
const pretty=(s:string)=>s.split('→').map(side=>side.split('+').map(x=>x.match(/^\d*/)?.[0]+sub(x.replace(/^\d+/,''))).join(' + ')).join(' → ')
const aliases:Record<string,string>={'Уксусная кислота':'CH3COOH','Щавелевая кислота':'H2C2O4','Фенолфталеин':'ФФ','Водный аммиак':'NH3'}
const salts=(x:string)=>x.split(/\s+\+\s+/).map(y=>aliases[y]||y.split('·')[0])
const ions:Record<string,string[]>={}
for(const line of [
 'Pb Pb(NO3)2 Pb(CH3COO)2','Ca CaCl2 CaBr2 CaI2 Ca(NO3)2 Ca(OH)2','Ba BaBr2 BaCl2 Ba(NO3)2 Ba(OH)2',
 'Mn MnCl2 MnSO4','Mg MgCl2 MgSO4','Cu CuSO4 CuCl2','Zn ZnSO4 ZnCl2 Zn(NO3)2','Al AlCl3 Al(NO3)3 Al2(SO4)3','Fe FeSO4',
 'Cl NaCl KCl LiCl HCl BaCl2 MgCl2 CaCl2 CuCl2 FeCl3 MnCl2 ZnCl2 AlCl3 NH4Cl','Br NaBr KBr BaBr2 CaBr2 NH4Br','I KI CaI2 NaI',
 'SO4 MgSO4 ZnSO4 Na2SO4 K2SO4 MnSO4 CuSO4 FeSO4 Al2(SO4)3 H2SO4 (NH4)2SO4 [Zn(NH3)4]SO4 VOSO4',
 'CO3 Na2CO3 K2CO3 (NH4)2CO3','SO3 Na2SO3 K2SO3','OH NaOH KOH LiOH Ca(OH)2 Ba(OH)2','S Na2S K2S',
 'H HCl HNO3 H2SO4 KHSO4','NH4 NH4Cl NH4Br (NH4)2CO3 NH4NO3 (NH4)2SO4'
]){
 const [ion,...names]=line.split(' ')
 for(const name of names)(ions[name]??=[]).push(ion)
}
const ionic=new Map<string,string[]>()
function add(a:string,b:string,eq:string){
 const key=pair(a,b)
 ionic.set(key,[...ionic.get(key)||[],eq])
}
for(const [m,z] of [['Pb','Pb'],['Mn','Mn'],['Mg','Mg'],['Ba','Ba'],['Ca','Ca'],['Fe','Fe'],['Zn','Zn']]){
 if(['Pb','Mn','Mg','Ba','Ca','Fe'].includes(m))add(m,'CO3',z+'²⁺ + CO₃²⁻ → '+z+'CO₃↓')
 if(['Ca','Mn','Fe','Ba'].includes(m))add(m,'NaHCO3',z+'²⁺ + 2HCO₃⁻ → '+z+'CO₃↓ + CO₂↑ + H₂O')
 if(['Pb','Mg','Zn','Ba','Ca'].includes(m))add(m,'SO3',z+'²⁺ + SO₃²⁻ → '+z+'SO₃↓')
 if(['Pb','Ba','Ca'].includes(m))add(m,'SO4',z+'²⁺ + SO₄²⁻ → '+z+'SO₄↓')
}
for(const x of ['Cl','Br','I']){
 add('Pb',x,'Pb²⁺ + 2'+x+'⁻ → Pb'+x+'₂↓')
 add('AgNO3',x,'Ag⁺ + '+x+'⁻ → Ag'+x+'↓')
}
add('AgNO3','S','2Ag⁺ + S²⁻ → Ag₂S↓')
add('OH','ФФ','Переход индикатора · H₂Ind + 2OH⁻ ⇄ Ind²⁻ + 2H₂O')
add('Лимонная кислота','NaHCO3','C₆H₈O₇ + 3NaHCO₃ → Na₃C₆H₅O₇ + 3CO₂↑ + 3H₂O')
add('Ba²⁺','H2SO4','Ba²⁺ + SO₄²⁻ → BaSO₄↓')
add('Pb²⁺','NaCl','Pb²⁺ + 2Cl⁻ → PbCl₂↓')
for(const metal of ['Ca','Mg','Al','Mn','Fe','Zn','Pb','Cu']){
 for(const charge of metal==='Fe'?[2,3]:[metal==='Al'?3:2]){
  const ion=metal+(charge===3?'³⁺':'²⁺')
  const solid=metal+'(OH)'+sub(String(charge))+'↓'
  add(ion,'OH',ion+' + '+charge+'OH⁻ → '+solid)
  if(metal!=='Ca')add(ion,'NH3',ion+' + '+charge+'NH₃ + '+charge+'H₂O ⇄ '+solid+' + '+charge+'NH₄⁺')
 }
}
add('NH₄⁺','OH','NH₄⁺ + OH⁻ ⇄ NH₃ + H₂O')
add('Al³⁺','OH','Избыток · Al(OH)₃ + OH⁻ → [Al(OH)₄]⁻')
for(const m of ['Zn','Pb'])add(m+'²⁺','OH','Избыток · '+m+'(OH)₂ + 2OH⁻ → ['+m+'(OH)₄]²⁻')
add('Zn²⁺','NH3','Избыток · Zn(OH)₂ + 4NH₃ ⇄ [Zn(NH₃)₄]²⁺ + 2OH⁻')
const extras:Record<string,string[][]>={
 reg2020_61:[['Фенол и бромная вода','C₆H₅OH + 3Br₂ → C₆H₂Br₃OH↓ + 3HBr'],['Муравьиная кислота и бром','HCOOH + Br₂ → CO₂↑ + 2HBr'],['Иодоформная проба · ацетон','CH₃COCH₃ + 3I₂ + 4OH⁻ → CHI₃↓ + CH₃COO⁻ + 3I⁻ + 3H₂O']],
 mun2026_28:[['Действие воды','CaO + H₂O → Ca(OH)₂'],['Водная вытяжка · действие карбоната','Ca²⁺ + CO₃²⁻ → CaCO₃↓','2Cu²⁺ + 2CO₃²⁻ + H₂O → Cu₂(OH)₂CO₃↓ + CO₂↑','2Zn²⁺ + 2CO₃²⁻ + H₂O → Zn₂(OH)₂CO₃↓ + CO₂↑'],['Щелочная проба','NH₄⁺ + OH⁻ → NH₃↑ + H₂O','Cu²⁺ + 2OH⁻ → Cu(OH)₂↓','Zn²⁺ + 2OH⁻ → Zn(OH)₂↓']],
 final2012_15:[['Иодоформная проба · ацетон','CH₃COCH₃ + 3I₂ + 4OH⁻ → CHI₃↓ + CH₃COO⁻ + 3I⁻ + 3H₂O'],['Иодоформная проба · этанол','CH₃CH₂OH + 4I₂ + 6OH⁻ → CHI₃↓ + HCOO⁻ + 5I⁻ + 5H₂O']],
 final2016_39:[['Карбоновые кислоты · на одну группу COOH','RCOOH + HCO₃⁻ → RCOO⁻ + CO₂↑ + H₂O'],['Фумаровая кислота · присоединение брома','HOOCCH=CHCOOH + Br₂ → HOOCCHBrCHBrCOOH']],
 mun2024_73:[['Цинк и кислота','Zn + 2H⁺ → Zn²⁺ + H₂↑'],['Цинк и щёлочь','Zn + 2OH⁻ + 2H₂O → [Zn(OH)₄]²⁻ + H₂↑'],['Карбонат бария','BaCO₃ + 2H⁺ → Ba²⁺ + H₂O + CO₂↑']],
 mun2023_37:[['Кислота и карбонат кальция','CaCO₃ + 2H⁺ → Ca²⁺ + H₂O + CO₂↑'],['Железо и соляная кислота','Fe + 2H⁺ → Fe²⁺ + H₂↑']],
 mun2022_14:[['Фильтрат · пробы на сульфат и хлорид','Ba²⁺ + SO₄²⁻ → BaSO₄↓','Ag⁺ + Cl⁻ → AgCl↓']],
 final2014_27:[['Бромная вода · присоединение по двойной связи (схема)','RCH=CHR′ + Br₂ → RCHBr–CHBrR′'],['Восстановление перманганата до бурого осадка','MnO₄⁻ + 2H₂O + 3e⁻ → MnO₂↓ + 4OH⁻']],
 final2017_45:[['Проба на аминогруппу','ArNH₂ + H⁺ ⇄ ArNH₃⁺'],['Комплекс с фенолятом · первая стадия','Fe³⁺ + ArOH ⇄ [Fe(OAr)]²⁺ + H⁺'],['Гидроксамовая проба аспирина · образование гидроксамовой кислоты','CH₃COOAr + NH₂OH → CH₃CONHOH + ArOH']],
 final2022_69:[['Гидролиз сахарозы в кислой среде','C₁₂H₂₂O₁₁ + H₂O → C₆H₁₂O₆ (глюкоза) + C₆H₁₂O₆ (фруктоза)'],['Проба Фелинга · сокращённая схема','RCHO + 2Cu²⁺ + 5OH⁻ → RCOO⁻ + Cu₂O↓ + 3H₂O'],['Дегидратация фруктозы в пробе Селиванова','C₆H₁₂O₆ → C₆H₆O₃ + 3H₂O']],
 reg2014_28:[['Компоненты смеси · действие щёлочи','H⁺ + OH⁻ → H₂O','NH₄⁺ + OH⁻ → NH₃↑ + H₂O','Mg²⁺ + 2OH⁻ → Mg(OH)₂↓','Al³⁺ + 3OH⁻ → Al(OH)₃↓','Zn²⁺ + 2OH⁻ → Zn(OH)₂↓'],['Избыток щёлочи','Al(OH)₃ + OH⁻ → [Al(OH)₄]⁻','Zn(OH)₂ + 2OH⁻ → [Zn(OH)₄]²⁻'],['Действие аммиака после подкисления','Al³⁺ + 3NH₃ + 3H₂O → Al(OH)₃↓ + 3NH₄⁺','Zn²⁺ + 4NH₃ ⇄ [Zn(NH₃)₄]²⁺']],
 mun2023_25:[['Растворение соли · диссоциация','NaHCO₃ → Na⁺ + HCO₃⁻']],
 mun2023_27:[['Растворение соли · диссоциация','NaCl → Na⁺ + Cl⁻']],
 mun2020_35:[['Каталитическое разложение','2H₂O₂ → 2H₂O + O₂↑']],
 mun2018_1:[['Серебряное зеркало · схема для альдегидной группы','RCHO + 2[Ag(NH₃)₂]⁺ + 3OH⁻ → RCOO⁻ + 2Ag↓ + 4NH₃ + 2H₂O']],
 mun2018_27:[['Гидролиз','NH₄⁺ + H₂O ⇄ NH₃ + H₃O⁺','CO₃²⁻ + H₂O ⇄ HCO₃⁻ + OH⁻']]
}
add('AgNO3','OH','2Ag⁺ + 2OH⁻ → Ag₂O↓ + H₂O')
add('AgNO3','NH3','2Ag⁺ + 2NH₃ + H₂O ⇄ Ag₂O↓ + 2NH₄⁺')
add('AgNO3','NH3','Избыток аммиака · Ag₂O + 4NH₃ + H₂O ⇄ 2[Ag(NH₃)₂]⁺ + 2OH⁻')
add('AgNO3','Na2SiO3','2Ag⁺ + SiO₃²⁻ → Ag₂SiO₃↓')
add('NH4','OH','NH₄⁺ + OH⁻ ⇄ NH₃ + H₂O')
add('NH4','CO3','NH₄⁺ + CO₃²⁻ ⇄ NH₃ + HCO₃⁻')
add('NH4','NaHCO3','Нагревание · NH₄⁺ + HCO₃⁻ → NH₃↑ + CO₂↑ + H₂O')
add('NH4','KNO2','Нагревание · NH₄⁺ + NO₂⁻ → N₂↑ + 2H₂O')
add('KHSO4','KNO2','3NO₂⁻ + 2HSO₄⁻ → 2NO↑ + NO₃⁻ + 2SO₄²⁻ + H₂O')
add('H','S','2H⁺ + S²⁻ → H₂S↑')
add('H','OH','H⁺ + OH⁻ → H₂O')
add('H','CO3','2H⁺ + CO₃²⁻ → CO₂↑ + H₂O')
add('H2C2O4','CO3','H₂C₂O₄ + CO₃²⁻ → C₂O₄²⁻ + CO₂↑ + H₂O')
add('H','NH3','NH₃ + H⁺ → NH₄⁺')
add('OH','CH3COOH','CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O')
add('CO3','ФФ','CO₃²⁻ + H₂O ⇄ HCO₃⁻ + OH⁻')
add('Zn','CO3','2Zn²⁺ + 2CO₃²⁻ + H₂O → Zn₂(OH)₂CO₃↓ + CO₂↑')
add('Cu','CO3','2Cu²⁺ + 2CO₃²⁻ + H₂O → Cu₂(OH)₂CO₃↓ + CO₂↑')
add('Al','CO3','2Al³⁺ + 3CO₃²⁻ + 3H₂O → 2Al(OH)₃↓ + 3CO₂↑')
add('Al','NaHCO3','Al³⁺ + 3HCO₃⁻ → Al(OH)₃↓ + 3CO₂↑')
add('Al','SO3','2Al³⁺ + 3SO₃²⁻ + 3H₂O → 2Al(OH)₃↓ + 3SO₂↑')
add('Al','S','2Al³⁺ + 3S²⁻ + 6H₂O → 2Al(OH)₃↓ + 3H₂S↑')
add('Al','Na3PO4','Al³⁺ + PO₄³⁻ → AlPO₄↓')
add('Mg','S','Mg²⁺ + 2S²⁻ + 2H₂O ⇄ Mg(OH)₂↓ + 2HS⁻')
add('Mn','NH3','Mn²⁺ + 2NH₃ + 2H₂O ⇄ Mn(OH)₂↓ + 2NH₄⁺')
add('FeCl3','SO3','2Fe³⁺ + SO₃²⁻ + H₂O → 2Fe²⁺ + SO₄²⁻ + 2H⁺')
add('Pb','KBrO3','Pb²⁺ + 2BrO₃⁻ ⇄ Pb(BrO₃)₂↓')
add('Ca','OH','Ca²⁺ + 2OH⁻ ⇄ Ca(OH)₂↓')
add('LiOH','CO3','2Li⁺ + CO₃²⁻ ⇄ Li₂CO₃↓')
add('Zn','K2CrO4','Zn²⁺ + CrO₄²⁻ → ZnCrO₄↓')
add('Cu','K2CrO4','Cu²⁺ + CrO₄²⁻ → CuCrO₄↓')
for(const m of ['Al','Fe'])add(m==='Al'?m:'FeCl3','K2CrO4','2'+m+'³⁺ + 6CrO₄²⁻ + 3H₂O ⇄ 2'+m+'(OH)₃↓ + 3Cr₂O₇²⁻')
add('[Zn(NH3)4]SO4','S','[Zn(NH₃)₄]²⁺ + S²⁻ → ZnS↓ + 4NH₃')
add('[Zn(NH3)4]SO4','NaHCO3','Возможное равновесие · 2[Zn(NH₃)₄]²⁺ + 4HCO₃⁻ ⇄ Zn₂(OH)₂CO₃↓ + 8NH₃ + 3CO₂ + H₂O')

