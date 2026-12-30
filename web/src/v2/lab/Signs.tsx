import React from 'react'
import type {Observation} from './chemistry'

const signs={
 '↑':'газ','↓':'осадок','↓↑':'осадок и газ','◐':'окраска','–':'без видимых изменений',
 'р':'растворение','Δ':'нагрев','…':'подробности в журнале',
}
type Sign=keyof typeof signs

// These captions describe the observed phase only. Do not expose sample identities.
const observations:Record<string,string>={
 'Хуже растворяется на холоде, при охлаждении вновь выпадает осадок.':'В горячей воде растворяется лучше. При охлаждении выпадают белые кристаллы.',
 'Возникает студенистая масса.':'Возникает полупрозрачная белая студенистая масса.',
 'Постепенное окрашивание только при длительном нагревании.':'Только при длительном нагревании появляется красная окраска.',
 'Окраска меняется и бледнеет. Эффект зависит от количества добавленного раствора.':'Появляется красно-бурая окраска, затем она бледнеет. Интенсивность зависит от соотношения растворов.',
 'При нагревании газ меняет окраску влажного индикатора.':'При нагревании газ окрашивает влажную индикаторную бумагу в синий цвет.',
 'Влажная индикаторная бумага над пробой показывает щелочную среду.':'Влажная индикаторная бумага над пробой синеет.',
 'Остаются кристаллы.':'Остаются белые кристаллы.',
 'Выявлена.':'Появляется тёмно-синяя окраска.',
 'Есть.':'Образуется ярко-синий раствор.',
}
const paper:Record<string,string>={
 'Сильнокислая среда.':'красный','Кислая среда.':'оранжевый','Слабокислая среда.':'жёлтый',
 'Почти нейтральная среда.':'зелёный','Практически нейтральная среда.':'зелёный',
 'Слабощелочная среда.':'бирюзовый','Щелочная среда.':'синий','Сильнощелочная среда.':'тёмно-синий',
}
export function describeResult(raw:string,sample:string,test?:string){
 if(paper[raw])return raw+' Примерный цвет универсального индикатора — '+paper[raw]+'.'
 if(raw==='Растворяется.'&&test==='Добавить воду'&&['MnCl2','MnSO4'].includes(sample))
  return 'Растворяется. Раствор бледно-розовый, при разбавлении почти бесцветный.'
 if(raw==='Есть.'&&!test?.includes('ярко-синий'))return raw
 if(raw==='Выявлена.'&&!test?.includes('тёмно-синяя'))return raw
 return observations[raw]??raw
}

// Keep negative observations distinct from positive tests. Unclassified
// descriptions link to the log instead of guessing that nothing happened.
export function signFor(description:string,observation?:Observation):Sign{
 const s=description.toLowerCase().replace(/ё/g,'е')
 if(/нового осадка и пузырьков нет|видимых изменений нет|заметных изменений нет|без видимых изменений|^осадка нет\.$|^красного осадка нет|синей окраски нет/.test(s))return '–'
 if(s.includes('используйте подписанную проверку'))return '…'
 if(s.includes('нет характерной окраски'))return '–'
 if(/^осадок (полностью )?растворяется|^осадок исчезает/.test(s))return /голуб|син/.test(s)?'◐':'р'
 const positive=s.replace(/без (выделения )?газа|без осадка|осадка нет|газ не выделяется|пузырьков нет|нет осадка/g,'')
 const gas=observation?.gas||/пузырьк|газ(?!ов)|выделяется аммиак/.test(positive)
 const precipitate=observation?.solid||/осадок|осадк[иа] (?:и|с) |помутнен|муть|хлопья|студенистая масса|выпадают .*кристаллы|образуются .*кристаллы|белые кристаллы|твердая фаза|гель/.test(positive)
 if(precipitate||/бел(ая|ой) взвес|металлическое серебро/.test(s))return gas?'↓↑':'↓'
 if(gas)return '↑'
 if(s.includes('нагревается'))return 'Δ'
 if(/растворяется|растворение осадка|осадок исчезает/.test(s)&&!s.includes('не растворяется'))return 'р'
 if(observation?.liquid||/окраск|окрашив|обесцвеч|синеет|цвет|синий раствор|щелочн|кислотн|нейтральн|краснеет|буреет|становится синее|оранжево-красный|розовеет|зеленеет|желтеет|^(красный|фиолетовый|синий|сине-зеленый|светло-зеленый|голубой раствор|бледно-зеленый раствор|желтый раствор|бледно-розовый раствор)\./.test(s))return '◐'
 return '…'
}
const shades:[RegExp,string][]=[
 [/металлическое серебро/,'#afb4bd'],[/бледно-розов/,'#f6d2de'],[/бледно-зелен/,'#bbdfbc'],
 [/желтовато-бур/,'#b67b2f'],[/желтовато-оранж/,'#ffb326'],
 [/бледно-желт|светло-желт/,'#fff2a1'],[/желтовато-зелен/,'#b3c958'],[/серо-зелен/,'#78978a'],
 [/голубовато-зелен|сине-зелен|бирюз/,'#29afa4'],[/светло-зелен/,'#a8d7a2'],
 [/темно-син/,'#142d83'],[/красно-бур|кирпично-красн|красно-коричн/,'#a14329'],
 [/оранжево-коричн/,'#bd682b'],[/оранжево-красн/,'#ef5823'],[/темно-бур/,'#573328'],
 [/бел/,'#ffffff'],[/крем/,'#ffe9b7'],[/желт/,'#ffd832'],[/оранж/,'#fd9624'],
 [/розов/,'#f3adc4'],[/малин/,'#dc176a'],[/красн/,'#db3538'],[/фиолет/,'#8641bf'],
 [/голуб/,'#66c5f4'],[/син|васильков/,'#2150ce'],[/зелен/,'#48a45e'],[/черн/,'#17171b'],
 [/бур|коричн/,'#905133'],[/светлый осадок/,'#edeadd'],[/телесного/,'#edb499']
]
export function resultColor(text:string,mark:Sign,obs?:Observation){
 const s=text.toLowerCase().replace(/ё/g,'е')
 if(mark==='р')return /бледно-розов/.test(s)?'#f6d2de':'transparent'
 if(mark==='↑'){
  if(/индикатор.*синий/.test(s))return '#2150ce'
  if(s.includes('бледно-зеленый раствор'))return '#bbdfbc'
  if(s.includes('бесцветный раствор')||s.includes('растворяется с выделением газа'))return 'transparent'
  return
 }
 if(mark!=='↓'&&mark!=='↓↑'&&mark!=='◐')return
 if(obs?.solid)return obs.solid
 if(mark==='◐'&&obs?.liquid)return obs.liquid
 if(s.includes('окраска становится оранжевой'))return '#fd9624'
 if(s.includes('в избытке реагента зеленеет'))return '#48a45e'
 if(mark==='◐'&&/обесцвеч|окраска исчезает|бесцветный раствор/.test(s))return 'transparent'
 // For multi-step tests use the precipitate's own description, not a preceding solution.
 const parts=s.split(/[.;,]/)
 const effect=mark==='◐'?s:parts.find(p=>/осадок|кристаллы|помутнение|муть|студенистая масса|взвесь/.test(p))||s
 const initial=effect.trim().split(/ со временем| при нагревании| постепенно /)[0]
 return shades.find(([pattern])=>pattern.test(initial))?.[1]
}
export function ResultSign({text,obs}:{text:string;obs?:Observation}){
 const mark=signFor(text,obs)
 const color=resultColor(text,mark,obs)
 return <span className="lab-mark">{mark}{color&&<span className="lab-dot" title={color==='transparent'?'Бесцветный раствор':undefined} aria-hidden="true" style={{backgroundColor:color}}/>}</span>
}
export function SignLegend(){
 return <div className="lab-signs"><span><b>+</b> провести опыт</span>
  {Object.entries(signs).map(([mark,name])=><span key={mark}><b>{mark}</b> {name}</span>)}
  <span><span className="lab-dot" style={{backgroundColor:'#66c5f4'}}/> цвет осадка, раствора или индикатора</span>
  <span><span className="lab-dot"/> бесцветный раствор</span>
 </div>
}
