import {reactions, pair, type Observation} from './chemistry.ts'
import {labels, type Stage} from './reagents.ts'

export interface Variant { id:string; stage:Stage; title:string; list:string[]; hint:string; source?:string; year?:string }
function task(id:string,title:string,list:string,hint:string,source?:string):Variant{
  return {id,title,stage:id.split('-')[0] as Stage,list:list.split(' '),hint,source,year:source?.split('_')[0].slice(-4)}
}
export const variants=[
 task('mun-1','Карбонат и кислота','CaCl2 Na2CO3 HCl NaCl','Найдите пробирку, которая с одной пробой даёт газ, а с другой — белый осадок.'),
 task('mun-2','Три галогенида','AgNO3 NaCl NaBr KI KNO3','Один раствор даёт три осадка. Сравните их оттенки на светлом фоне.'),
 task('mun-3','Две окрашенные соли','Na2SO4 CuSO4 FeCl3 AgNO3 NaCl Ba(NO3)2','Начните с двух окрашенных растворов. Сравните, какие из бесцветных проб дают с ними осадки.','mun2024_24'),
 task('reg-1','Карбонат или сульфат','Na2CO3 HCl BaCl2 Na2SO4 NaOH ФФ','Две соли дают белый осадок с одним реактивом. Только одна из этих солей выделяет газ с кислотой.','reg2024_89'),
 task('reg-2','Амфотерные гидроксиды','NaOH NH3 AlCl3 ZnSO4 MgSO4 BaCl2','Проверьте поведение белых осадков в избытке обоих оснований. Сравните, какие из них растворяются.','reg2025_95'),
 task('reg-3','Кислые соли','KHSO4 NaHCO3 BaCl2 Na2SO4 NaNO3','Одна из солей даёт с другой одновременно муть и газ. Обратите внимание на разницу между двумя газовыми пробами.','reg2026_101'),
 task('reg-4','Окисление и восстановление','FeCl3 KI CuSO4 NaOH NaCl BaCl2','Найдите раствор, который образует бурую окраску с обоими окрашенными растворами. У одного из них есть и второй признак.'),
 task('final-1','Три голубых раствора','CuCl2 CuSO4 VOSO4 BaCl2 NaOH FeCl3 AlCl3','Для каждого голубого раствора сравните цвет осадка со щёлочью и результат пробы на сульфат.','final2024_83'),
 task('final-2','Конкурирующие превращения','Na2CO3 H2SO4 NaOH BaCl2 AlCl3 Na2SO4 NaCl','Найдите сочетание, при котором одновременно образуются хлопья и пузырьки. Сравните действие кислоты и щёлочи на остальные пробы.','final2025_89'),
 task('final-3','Серебро и хромат','AgNO3 NaCl NaBr KI K2CrO4 Ba(NO3)2 Na2SO4 KNO3','Сравните, какие осадки с жёлтым раствором образуют два бесцветных нитрата. Затем исследуйте оставшиеся соли.','final2026_95'),
 task('final-4','Цветные комплексы','ZnCl2 NaOH K4[Fe(CN)6] FeCl3 CuCl2 VOSO4 NaCl AlCl3','Сравните желтоватые пробы между собой, а затем с голубыми. Для двух белых гидроксидов понадобится ещё одна проба.','final2024_83')
]
// Explicit negative controls, restricted to these dilute solutions. A new task
// must declare any additional negative pair. An absent record is never a negative.
const unchanged:Observation={title:'Без видимых изменений',note:'Не видно осадка, пузырьков или новой окраски. Исходная окраска может стать светлее из-за разбавления.',product:'Нет диагностического признака',equation:''}
export const controls=new Map<string,Observation>()
const blanks=`CaCl2 HCl NaCl
Na2CO3 NaCl Na2SO4 NaOH
HCl NaCl Na2SO4 ФФ
AgNO3 KNO3 Ba(NO3)2
NaBr NaCl
KI NaCl NaBr KNO3 NaOH Na2SO4
KNO3 NaCl NaBr Na2SO4
CuSO4 Na2SO4 FeCl3 NaCl VOSO4
FeCl3 Na2SO4 NaCl VOSO4 ZnCl2
Na2SO4 NaCl NaOH ФФ NaHCO3 NaNO3 NaBr
Ba(NO3)2 FeCl3 NaCl NaBr KI KNO3
BaCl2 HCl NaOH ФФ NH3 NaNO3 FeCl3 KI NaCl CuCl2
NH3 NaOH
AlCl3 ZnSO4 MgSO4 BaCl2 CuCl2 CuSO4 VOSO4 FeCl3 H2SO4 Na2SO4 NaCl ZnCl2 K4[Fe(CN)6]
MgSO4 ZnSO4
KHSO4 Na2SO4 NaNO3
NaHCO3 NaNO3
NaCl NaOH ZnCl2 VOSO4
CuCl2 CuSO4 VOSO4 FeCl3 ZnCl2 NaCl
H2SO4 Na2SO4 NaCl
K2CrO4 NaCl NaBr KI Na2SO4 KNO3
VOSO4 ZnCl2
K4[Fe(CN)6] NaOH NaCl`
for(const row of blanks.split('\n')){
 const [a,...rest]=row.split(' ')
 for(const b of rest)controls.set(pair(a,b),unchanged)
}
export function observe(a:string,b:string){return reactions.get(pair(a,b))||controls.get(pair(a,b))}
export function pairs(list:string[]){return list.flatMap((a,i)=>list.slice(i+1).map(b=>[a,b]))}
export function shuffle(list:string[]){
 const a=list.slice()
 for(let n=a.length-1;n>0;n--){const i=Math.floor(Math.random()*(n+1));[a[i],a[n]]=[a[n],a[i]]}
 return a
}

