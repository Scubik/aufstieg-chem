import {confirmMembership} from '../data/membership';
import React, { useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import type {Profile} from '../data/traffic';
import {getDirectory,saveNote,type Audience} from '../data/reportAudience';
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
      {audience,profiles:new Map(old.profiles).set(p.uid,{...old.profiles.get(p.uid),...p})}:old);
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

type SortKey='recent'|'registered'|'duration'|'status'|'first';
type SortInput={uid:string;recent:number|null;registered?:number|null;duration?:number|null;first?:number|null};
const titles:Record<SortKey,string>={recent:'Последний заход',registered:'Дата регистрации',duration:'Время на сайте',status:'Статус',first:'Первый визит'};
const levels=['Бесплатно','Поддержал','Pro','Pro+'];
type Rank=(uid:string,rank:number|null|undefined)=>void;

export function useUserSort(guests=false){
  const [key,setKey]=useState<SortKey>('recent');
  const [desc,setDesc]=useState(true);
  const [filter,setFilter]=useState('');
  const [ranks,setRanks]=useState(new Map<string,number|null|undefined>());
  const update=React.useCallback<Rank>((uid,rank)=>{
    setRanks(old=>old.get(uid)===rank?old:new Map(old).set(uid,rank));
  },[]);
  const options:SortKey[]=guests?['recent','first','duration']:['recent','registered','duration','status'];
  function compare(a:SortInput,b:SortInput){
    const value=(r:SortInput)=>key==='status'?ranks.get(r.uid):r[key];
    const x=value(a),y=value(b);
    if(x==null&&y!=null)return 1;
    if(y==null&&x!=null)return -1;
    return ((x??0)-(y??0))*(desc?-1:1)||(b.recent??0)-(a.recent??0)||a.uid.localeCompare(b.uid);
  }
  const direction=key==='duration'?(desc?'Сначала дольше':'Сначала меньше'):
    key==='status'?(desc?'Сначала Pro+':'Сначала бесплатные'):(desc?'Сначала новые':'Сначала старые');
  const controls=<div className="account-sort">
    {!guests&&<select aria-label="Фильтр по статусу" className={filter?'status-filter-active':''}
      value={filter} onChange={e=>setFilter(e.target.value)}>
      <option value="">Все статусы</option>
      {[...levels].reverse().map(level=><option key={level}>{level}</option>)}
    </select>}
    <select aria-label="Сортировка пользователей" value={key} onChange={e=>{setKey(e.target.value as SortKey);setDesc(true)}}>
      {options.map(k=><option key={k} value={k}>{titles[k]}</option>)}
    </select>
    <button type="button" onClick={()=>setDesc(v=>!v)} title="Изменить направление сортировки">
      {desc?'↓':'↑'} {direction}
    </button>
  </div>;
  const matches=(uid:string)=>!filter||ranks.get(uid)===levels.indexOf(filter);
  function summary(ids:string[]){
    if(!filter||!ids.length)return null;
    const pending=ids.filter(id=>ranks.get(id)===undefined).length;
    const failed=ids.filter(id=>ranks.get(id)===null).length;
    const count=ids.filter(matches).length;
    return <p className="status-summary" role="status">
      {filter} · {count} из {ids.length}
      {pending>0&&(' · Проверяем статусы: '+pending)}
      {failed>0&&(' · Статус недоступен: '+failed)}
      {!count&&!pending&&!failed&&' · Нет пользователей с таким статусом'}
    </p>;
  }
  return {compare,controls,matches,summary,orderKey:[key,desc,filter].join('/'),rank:key==='status'||filter?update:undefined};
}


export function AccountStatus({uid,rank,identity}:{uid:string;rank?:Rank;identity:string}){
  const [busy,setBusy]=useState(false);
  const el=useRef<HTMLSpanElement>(null);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(!el.current||!window.IntersectionObserver){setVisible(true);return}
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'150px'});
    observer.observe(el.current);
    return ()=>observer.disconnect();
  },[]);
  const enabled=visible||!!rank||busy;
  const status=useRecord(enabled?uid:undefined);

  async function revoke(){
    if(!status.label||!status.record||busy)return;
    const message='Снять статус «'+status.label+'» у '+(identity||uid)+'?'+
      '\n\nДоступ станет бесплатным. Если есть отметка поддержки, она тоже исчезнет. Аккаунт, прогресс и заметки сохранятся.';
    if(!window.confirm(message))return;
    setBusy(true);
    try{await confirmMembership(uid,status.record,'Снять статус',1)}
    catch(error){window.alert(error instanceof Error&&error.message==='changed'?
      'Статус уже изменился. Проверьте его и повторите действие.':'Не удалось снять статус. Проверьте соединение и права администратора.')}
    finally{setBusy(false)}
  }
  const [delayed,setDelayed]=useState(false);
  useEffect(()=>{
    setDelayed(false);
    if(!enabled||!status.loading)return;
    const timeout=setTimeout(()=>setDelayed(true),12000);
    return ()=>clearTimeout(timeout);
  },[enabled,status.loading,uid]);
  useEffect(()=>{
    if(rank&&(!status.loading||delayed))rank(uid,status.error||status.loading?null:levels.indexOf(status.label||'Бесплатно'));
  },[rank,uid,status.error,status.loading,status.label,delayed]);
  const expires=status.until?status.record?.expires?.toDate():undefined;
  const label=status.error||(status.loading&&delayed)?'Статус недоступен':
    !enabled||status.loading?'…':status.label||'Бесплатно';
  return <><span ref={el} className="membership-badge" data-tier={status.label??'free'} title={expires?label+' до '+stamp(expires.getTime())+' МСК':label}>{label}</span>
    {expires&&<time className="status-expiry" dateTime={expires.toISOString()}
      title={'Окончание подписки · '+stamp(expires.getTime())+' МСК'}>
      до {expires.toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})}
    </time>}
    {status.label&&!status.error&&<button type="button" className="remove-status" disabled={busy} onClick={revoke}>{busy?'Снимаю…':'Снять статус'}</button>}</>;
}

export function ProfileDates({profile,created,guest=false}:{profile?:Profile;created?:number;guest?:boolean}){
  return <div className="profile-dates">
    {!guest&&<span>{profile?.registered?'Регистрация':'Создание профиля'} · {stamp(profile?.registered||created)}</span>}
    <span>Первый визит · {stamp(profile?.firstSeen)}</span>
  </div>;
}
