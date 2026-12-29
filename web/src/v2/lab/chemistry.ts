export type Observation = {
  title:string; note:string; product:string; equation:string; solid?:string; gas?:boolean; liquid?:string
  excess?:Observation
}
export const pair=(a:string,b:string)=>[a,b].sort().join('|')
