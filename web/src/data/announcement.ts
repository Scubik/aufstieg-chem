import { auth } from '../firebase';

const endpoint='https://aufstieg-visits.ribbedoleander256.chatgpt.site/announcements';
export const defaultAnnouncement={
  title:'Здесь будет что-то очень интересное',
  body:'Мы готовим новые возможности для Aufstieg. Следите за новостями в нашем основном Telegram-канале.',
  id:0,version:0
};
export type Announcement=typeof defaultAnnouncement;

export async function readAnnouncements(signal:AbortSignal):Promise<Announcement[]>{
  const response=await fetch(endpoint,{signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('load');
  const data=await response.json();
  if(!Array.isArray(data.items)||!data.items.every((v:Announcement)=>Number.isInteger(v.id)&&Number.isInteger(v.version)&&
    typeof v.title==='string'&&typeof v.body==='string'))throw Error('load');
  return data.items;
}

export async function changeAnnouncement(action:"add"|"edit"|"delete",draft:Announcement){
  return write({action,id:draft.id,version:draft.version,title:draft.title,body:draft.body});
}

export function reorderAnnouncements(before:Announcement[],after:Announcement[]){
  return write({action:'reorder',before:before.map(i=>i.id),after:after.map(i=>i.id)});
}

async function write(payload:object){
  const user=auth?.currentUser;
  if(!user)throw Error('access');
  const response=await fetch(endpoint,{
    method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},
    body:JSON.stringify(payload)
  });
  if(response.status===409)throw Error('conflict');
  if([401,403].includes(response.status))throw Error('access');
  if(!response.ok)throw Error('save');
}
