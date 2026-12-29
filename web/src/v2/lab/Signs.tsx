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
 const positive=s.replace(/без (выделения )?газа|без осадка|осадка нет|газ не выделяется|пузырьков нет|нет осадка/g,'')
 const gas=observation?.gas||/пузырьк|газ(?!ов)|выделяется аммиак/.test(positive)
 const precipitate=observation?.solid||/осадок|осадк[иа] (?:и|с) |помутнен|муть|хлопья|студенистая масса|выпадают .*кристаллы|образуются .*кристаллы|белые кристаллы|твердая фаза|гель/.test(positive)
 if(precipitate)return gas?'↓↑':'↓'
 if(gas)return '↑'
 if(s.includes('нагревается'))return 'Δ'
 if(/растворяется|растворение осадка|осадок исчезает/.test(s)&&!s.includes('не растворяется'))return 'р'
 if(observation?.liquid||/окраск|окрашив|обесцвеч|синеет|цвет|синий раствор|щелочн|кислотн|нейтральн|краснеет|буреет/.test(s))return '◐'
 return '…'
}
export function SignLegend(){
 return <div className="lab-signs"><span><b>+</b> провести опыт</span>
  {Object.entries(signs).map(([mark,name])=><span key={mark}><b>{mark}</b> {name}</span>)}
 </div>
}
