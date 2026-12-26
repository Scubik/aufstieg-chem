import { auth } from '../firebase';

const endpoint='https://aufstieg-visits.ribbedoleander256.chatgpt.site/announcement';
export const defaultAnnouncement={
  title:'Здесь будет что-то очень интересное',
  body:'Мы готовим новые возможности для Aufstieg. Следите за новостями в нашем основном Telegram-канале.',
  version:0
};
export type Announcement=typeof defaultAnnouncement;

export async function readAnnouncement(signal:AbortSignal):Promise<Announcement>{
  const response=await fetch(endpoint,{signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('load');
  const data=await response.json();
  if(!Number.isInteger(data.version)||typeof data.title!=='string'||typeof data.body!=='string')throw Error('load');
  return data;
}

export async function publishAnnouncement(draft:Announcement){
  const user=auth?.currentUser;
  if(!user)throw Error('access');
  const response=await fetch(endpoint,{
    method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},
    body:JSON.stringify(draft)
  });
  if(response.status===409)throw Error('conflict');
  if([401,403].includes(response.status))throw Error('access');
  if(!response.ok)throw Error('save');
}
