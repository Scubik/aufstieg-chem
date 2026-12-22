import React, { useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import { getDirectory, saveNote, type Audience, type Profile } from '../data/traffic';
import { useRecord } from '../Membership';

export const stamp=(ms?:number|null)=>ms?new Date(ms).toLocaleString('ru-RU',{
  timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'
}):'—';

export function useDirectory(audience:Audience,reload:number){
  const [data,setData]=useState<{audience:Audience;profiles:Map<string,Profile>}>();
  const [error,setError]=useState(false);
  const [editor,setEditor]=useState<{uid:string;title:string;version:number;text:string}>();
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const profiles=data?.audience===audience?data.profiles:undefined;
  useEffect(()=>{
    const controller=new AbortController();
    const user=auth?.currentUser;
    let running=false;
    async function read(){
      if(!user||running)return;
      running=true;
      try{
        const records=await getDirectory(user,audience,controller.signal);
        if(controller.signal.aborted)return;
        setData(old=>{
          const next=new Map(records.map(r=>[r.uid,r]));
          if(old?.audience===audience) for(const [id,p] of old.profiles){
            if(p.version>(next.get(id)?.version??0))next.set(id,p);
          }
          return {audience,profiles:next};
        });
        setError(false);
      }catch{if(!controller.signal.aborted)setError(true)}
      finally{running=false}
    }
    void read();
    const interval=setInterval(()=>{if(!document.hidden)void read()},60000);
    return ()=>{controller.abort();clearInterval(interval)};
  },[audience,reload]);
  useEffect(()=>{if(editor && !dialog.current?.open)dialog.current?.showModal()},[editor]);
  const current=editor&&profiles?.get(editor.uid);
  const stale=!!editor && (current?.version??0)!==editor.version;
  function merge(p:Profile){
    setData(old=>old?.audience===audience && (old.profiles.get(p.uid)?.version??0)<=p.version?
      {audience,profiles:new Map(old.profiles).set(p.uid,p)}:old);
  }
  async function save(){
    const user=auth?.currentUser;
    if(!editor||!user||saving||stale)return;
    setSaving(true);setMessage('');
    try{
      const result=await saveNote(user,audience,editor.uid,editor.text,editor.version);
      if('current' in result){merge(result.current);return}
      merge(result);setEditor(undefined);
    }catch{setMessage('Сохранить не удалось. Черновик остался в этом окне. Попробуйте ещё раз.')}
    finally{setSaving(false)}
  }
  function note(uid:string,title:string){
    const p=profiles?.get(uid);
    return <button type="button" className="admin-note" disabled={!profiles}
      onClick={()=>{setMessage('');setEditor({uid,title,version:p?.version??0,text:p?.note??''})}}>
      {p?.note?<><strong>Заметка</strong><span>{p.note}</span></>:'+ Заметка'}
    </button>;
  }
  const panel=<>
    {error&&<p role="alert">Не удалось обновить профили и заметки. Нажмите «Обновить».</p>}
    {editor&&<dialog ref={dialog} className="note-dialog" aria-labelledby="admin-note-title"
      onCancel={e=>{e.preventDefault();if(!saving)setEditor(undefined)}}>
      <h2 id="admin-note-title">Заметка администраторов</h2>
      <strong>{editor.title}</strong>
      <p>Видна всем администраторам сайта. Чтобы удалить текст, сохраните пустое поле.</p>
      {current?.edited?<p>{current.author} · {stamp(current.edited)} МСК</p>:null}
      <textarea aria-label="Текст заметки" maxLength={2000} rows={6} disabled={saving}
        value={editor.text} onChange={e=>setEditor({...editor,text:e.target.value})}/>
      <small>{editor.text.length} / 2000</small>
      {stale&&<div role="alert"><p>Заметка изменилась. Сейчас сохранено</p>
        <blockquote>{current?.note||'Заметка удалена'}</blockquote>
        <button onClick={()=>setEditor({...editor,version:current?.version??0})}>Продолжить со своим черновиком</button>
      </div>}
      {message&&<p role="alert">{message}</p>}
      <div className="note-actions"><button disabled={saving} onClick={()=>setEditor(undefined)}>Отмена</button>
        <button disabled={saving||stale||editor.text.trim()===(current?.note??'')} onClick={save}>
          {saving?'Сохранение…':editor.text.trim()?'Сохранить':'Удалить заметку'}
        </button></div>
    </dialog>}
  </>;
  return {profiles,note,panel};
}
export type Directory=ReturnType<typeof useDirectory>;

export function AccountStatus({uid}:{uid:string}){
  const el=useRef<HTMLSpanElement>(null);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(!el.current||!window.IntersectionObserver){setVisible(true);return}
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'150px'});
    observer.observe(el.current);
    return ()=>observer.disconnect();
  },[]);
  const status=useRecord(visible?uid:undefined);
  const [delayed,setDelayed]=useState(false);
  useEffect(()=>{
    setDelayed(false);
    if(!visible||!status.loading)return;
    const timeout=setTimeout(()=>setDelayed(true),12000);
    return ()=>clearTimeout(timeout);
  },[visible,status.loading,uid]);
  const label=status.error||(status.loading&&delayed)?'Статус недоступен':
    !visible||status.loading?'…':status.label||'Бесплатно';
  return <span ref={el} className="membership-badge" data-tier={status.label??'free'} title={status.until||label}>{label}</span>;
}

export function ProfileDates({profile,created,guest=false}:{profile?:Profile;created?:number;guest?:boolean}){
  return <div className="profile-dates">
    {!guest&&<span>{profile?.registered?'Регистрация':'Создание профиля'} · {stamp(profile?.registered||created)}</span>}
    <span>Первый визит · {stamp(profile?.firstSeen)}</span>
  </div>;
}
