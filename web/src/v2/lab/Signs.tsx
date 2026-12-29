import React from 'react'
import type {Observation} from './chemistry'

const signs={
 '↑':'газ','↓':'осадок','↓↑':'осадок и газ','◐':'окраска','–':'без видимых изменений',
 'р':'растворение','Δ':'нагрев','…':'подробности в журнале',
}
type Sign=keyof typeof signs

// Keep negative observations distinct from positive tests. Unclassified
// descriptions link to the log instead of guessing that nothing happened.
export function signFor(description:string,observation?:Observation):Sign{
 const s=description.toLowerCase().replace(/ё/g,'е')
 if(/нового осадка и пузырьков нет|видимых изменений нет|заметных изменений нет|без видимых изменений|^осадка нет\.$|^красного осадка нет|синей окраски нет/.test(s))return '–'
 if(s.includes('используйте подписанную проверку'))return '…'
 if(/^осадок (полностью )?растворяется/.test(s))return /голуб|син/.test(s)?'◐':'р'
 const positive=s.replace(/без (выделения )?газа|без осадка|осадка нет|газ не выделяется|пузырьков нет|нет осадка/g,'')
 const gas=observation?.gas||/пузырьк|газ(?!ов)|выделяется аммиак/.test(positive)
 const precipitate=observation?.solid||/осадок|осадк[иа] (?:и|с) |помутнен|муть|хлопья|студенистая масса|выпадают .*кристаллы|образуются .*кристаллы|белые кристаллы|твердая фаза|гель/.test(positive)
 if(precipitate||s.includes('белая взвесь'))return gas?'↓↑':'↓'
 if(gas)return '↑'
 if(s.includes('нагревается'))return 'Δ'
 if(/растворяется|растворение осадка|осадок исчезает/.test(s)&&!s.includes('не растворяется'))return 'р'
 if(observation?.liquid||/окраск|окрашив|обесцвеч|синеет|цвет|синий раствор|щелочн|кислотн|нейтральн|краснеет|буреет|становится синее|оранжево-красный/.test(s))return '◐'
 return '…'
}
const shades:[RegExp,string][]=[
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
 if(mark!=='↓'&&mark!=='↓↑'&&mark!=='◐')return
 if(obs?.solid)return obs.solid
 if(mark==='◐'&&obs?.liquid)return obs.liquid
 const s=text.toLowerCase().replace(/ё/g,'е')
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
 return <span className="lab-mark">{mark}{color&&<span className="lab-dot" aria-hidden="true" style={{backgroundColor:color}}/>}</span>
}
export function SignLegend(){
 return <div className="lab-signs"><span><b>+</b> провести опыт</span>
  {Object.entries(signs).map(([mark,name])=><span key={mark}><b>{mark}</b> {name}</span>)}
  <span><span className="lab-dot" style={{backgroundColor:'#66c5f4'}}/> цвет осадка или раствора</span>
 </div>
}
