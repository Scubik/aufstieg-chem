import React,{useEffect,useState} from 'react'
import {Eye} from 'lucide-react'
import type {User} from 'firebase/auth'
import {isAdminUser} from '../../firebase'
import {useMembership} from '../../Membership'
import {fetchLab} from '../../data/traffic'
import {LabContext,prepare,type LabPayload} from './variants'
import Experiment from './Experiment'
import Preview from './LabPreview'

type Props={solvedIds:string[];user:User|null;ready:boolean;subscribe:()=>void}
export default function LabAccess({solvedIds,user,ready,subscribe}:Props){
 const status=useMembership()
 const admin=isAdminUser(user)
 if(!ready||(!admin&&user&&(status?.uid!==user.uid||status.loading)))return <p role="status">Проверяем подписку…</p>
 if(user&&!admin&&status?.error)return <p role="alert">Не удалось проверить подписку. Обновите страницу.</p>
 if(!user||(!admin&&status?.label!=='Pro'&&status?.label!=='Pro+'))return <Preview subscribe={subscribe}/>
 return <Authorized solvedIds={solvedIds} key={user.uid} user={user} subscribe={subscribe} admin={admin}/>
}
function Authorized({solvedIds,user,subscribe,admin}:{solvedIds:string[];user:User;subscribe:()=>void;admin:boolean}){
 const [preview,setPreview]=useState(false)
 const [attempt,retry]=useState(0)
 const [data,setData]=useState<ReturnType<typeof prepare>>()
 const [error,setError]=useState('')
 useEffect(()=>{
  const controller=new AbortController()
  fetchLab(user,controller.signal).then((body:LabPayload)=>{
    if(!controller.signal.aborted)setData(prepare(body))
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message==='blocked'?'blocked':'error')})
  return ()=>controller.abort()
 },[user,attempt])
 if(error==='blocked')return <Preview subscribe={subscribe}/>
 if(error)return <div role="alert">Не удалось загрузить тур. <button className="v2-btn" onClick={()=>{setError('');retry(n=>n+1)}}>Повторить</button></div>
 if(!data)return <p role="status">Загружаем экспериментальный тур…</p>
 if(admin&&preview)return <Preview subscribe={subscribe} back={()=>setPreview(false)}/>
 return <LabContext.Provider value={data}>
  {admin&&<button className="v2-btn" style={{alignSelf:'flex-start',margin:'10px 16px 0'}} onClick={()=>setPreview(true)}><Eye size={16}/> Превью без подписки</button>}
  <Experiment solvedIds={solvedIds} owner={user.uid}/>
 </LabContext.Provider>
}

