// Only static shard numbers leave the admin browser. Never include an IP in a URL.
type Index = {version:string; starts:Record<string,string[]>};
type Range = [string,string,string,string];
type Visit = {ip?:string|null;city?:string|null;country?:string|null};
let index:Promise<Index>|undefined;
const cache=new Map<string,Promise<Range[]>>();

function address(ip:string):string {
  if(!/^[a-f0-9:.]+$/i.test(ip)) return '';
  if(!ip.includes(':')){
    const parts=ip.split('.');
    return parts.length===4 && parts.every(p=>/^\d{1,3}$/.test(p)&&+p<=255)
      ? parts.map(p=>(+p).toString(16).padStart(2,'0')).join('') : '';
  }
  const normalized=new URL('https://['+ip+']/').hostname.slice(1,-1);
  const [a,b='']=normalized.split('::');
  const left=a?a.split(':'):[];
  const right=b?b.split(':'):[];
  const key=[...left,...Array(8-left.length-right.length).fill('0'),...right]
    .map(x=>x.padStart(4,'0')).join('');
  return key.startsWith('00000000000000000000ffff')?key.slice(24):key;
}
function floor(n:number,at:(i:number)=>string,key:string){
  let lo=0,hi=n;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(at(mid)<=key)lo=mid+1;else hi=mid;
  }
  return lo-1;
}
async function file(name:string){
  const res=await fetch('./geo/'+name,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Missing city data');
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(bytes[0]===31&&bytes[1]===139)
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function lookup(ip:string){
  const key=address(ip);
  if(!key)return;
  const family=key.length===8?'4':'6';
  const db=await (index??=file('index.json').catch(e=>{index=undefined;throw e})) as Index;
  const starts=db.starts[family];
  const part=floor(starts.length,i=>starts[i],key);
  if(part<0||!/^[a-f0-9]{16}$/.test(db.version))return;
  const name=db.version+'/'+family+'-'+part+'.gz';
  let request=cache.get(name);
  if(!request){
    if(cache.size>=32)cache.delete(cache.keys().next().value!);
    request=file(name).catch(e=>{cache.delete(name);throw e});
    cache.set(name,request);
  }
  const rows=await request;
  const row=rows[floor(rows.length,i=>rows[i][0],key)];
  if(row && key<=row[1])return row;
}

export async function resolveCities<T extends Visit>(visits:T[],signal:AbortSignal){
  const output=visits.slice();
  let next=0;
  async function run(){
    while(!signal.aborted && next<visits.length){
      const i=next++, v=visits[i];
      if(v.city||!v.ip)continue;
      try{
        const match=await lookup(v.ip);
        if(match && (!v.country||v.country===match[2]))
          output[i]={...v,country:match[2],city:match[3]};
      }catch{ /* Missing data must never block the report. */ }
    }
  }
  await Promise.all(Array.from({length:6},run));
  return output;
}
