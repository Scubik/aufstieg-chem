import type {User} from 'firebase/auth';
import * as api from './traffic';

export type Audience=api.Audience|'all';
const prefix='guest:';
export const isGuest=(audience:Audience,uid:string)=>audience==='guest'||(audience==='all'&&uid.startsWith(prefix));
export const rawId=(uid:string)=>uid.startsWith(prefix)?uid.slice(prefix.length):uid;
const tag=<T extends {uid:string}>(row:T):T=>({...row,uid:prefix+row.uid});

// Only the combined view uses tagged guest IDs. The server still receives the original IDs.
async function both<T extends {uid:string}>(audience:Audience,read:(a:api.Audience)=>Promise<T[]>){
  if(audience!=='all')return read(audience);
  const [guest,member]=await Promise.all([read('guest'),read('member')]);
  return [...guest.map(tag),...member];
}
export const fetchReport=(user:User,a:Audience,since:number,signal:AbortSignal)=>
  both(a,group=>api.fetchReport(user,group,since,signal));
export const getDirectory=(user:User,a:Audience,signal:AbortSignal)=>
  both(a,group=>api.getDirectory(user,group,signal));

export async function saveNote(user:User,a:Audience,uid:string,note:string,version:number){
  const guest=isGuest(a,uid);
  const result=await api.saveNote(user,guest?'guest':'member',a==='all'&&guest?rawId(uid):uid,note,version);
  if(a!=='all'||!guest)return result;
  return 'current' in result?{current:tag(result.current)}:tag(result);
}

export async function fetchHistory(user:User,a:Audience,signal:AbortSignal):Promise<api.HistoryData>{
  if(a!=='all')return api.fetchHistory(user,a,signal);
  const reports=await Promise.all([api.fetchHistory(user,'guest',signal),api.fetchHistory(user,'member',signal)]);
  const totals=new Map<string,api.HistoryData['rows'][number]>();
  for(const report of reports)for(const row of report.rows){
    const sum=totals.get(row.period);
    if(!sum)totals.set(row.period,{...row});
    else for(const key of ['reach','visits','seconds','organic','inorganic','solved','pdf'] as const)sum[key]+=row[key];
  }
  return {current:reports.map(r=>r.current).sort()[1],rows:[...totals.values()].sort((x,y)=>x.period.localeCompare(y.period))};
}

export type Cursor=[number,number];
export type NetworkPage={rows:api.NetworkPage['rows'];next?:Cursor};
export async function fetchNetwork(user:User,a:Audience,uid:string|undefined,offset:Cursor,signal:AbortSignal):Promise<NetworkPage>{
  if(a!=='all'||uid){
    const guest=isGuest(a,uid||'');
    const page=await api.fetchNetwork(user,guest?'guest':'member',a==='all'&&guest&&uid?rawId(uid):uid,offset[0],signal);
    return {rows:page.rows,next:page.next?[page.next,0]:undefined};
  }
  // Each stream has its own offset. Advance only by rows displayed on this page.
  const [g,m]=await Promise.all([api.fetchNetwork(user,'guest',undefined,offset[0],signal),
    api.fetchNetwork(user,'member',undefined,offset[1],signal)]);
  const merged=[...g.rows.map(tag),...m.rows].sort((x,y)=>y.lastSeen-x.lastSeen);
  const rows=merged.slice(0,50);
  const guests=rows.filter(row=>isGuest(a,row.uid)).length;
  return {rows,next:g.next||m.next||merged.length>50?[offset[0]+guests,offset[1]+rows.length-guests]:undefined};
}
