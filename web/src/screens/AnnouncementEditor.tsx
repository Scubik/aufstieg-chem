import React, {useEffect,useRef,useState} from 'react';
import { Pencil } from 'lucide-react';
import {type Announcement,readAnnouncement,publishAnnouncement,defaultAnnouncement} from '../data/announcement';
import '../v2/screens/developments.css';

export function AnnouncementEditor({onShowMessage}:{onShowMessage:(text:string)=>void}){
  const [open,setOpen]=useState(false);
  return <div className="news-tools">
    <button className="admin-note" type="button" onClick={()=>setOpen(true)} aria-haspopup="dialog">
      <Pencil size={15}/> Редактировать «В разработке»
    </button>
    {open&&<Editor close={()=>setOpen(false)} published={()=>{
      setOpen(false);
      onShowMessage('Анонс опубликован в разделе «В разработке»');
    }}/>}
  </div>;
}

function Editor({close,published}:{close:()=>void;published:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState<Announcement>();
  const [original,setOriginal]=useState<Announcement>();
  const [preview,setPreview]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [conflict,setConflict]=useState(false);
  useEffect(()=>{
    const el=dialog.current;
    el?.showModal();
    return ()=>el?.close();
  },[]);
  useEffect(()=>{
    const c=new AbortController();
    readAnnouncement(c.signal).then(data=>{
      if(c.signal.aborted)return;
      setDraft(data);setOriginal(data);setConflict(false);setError('');
    }).catch(()=>{if(!c.signal.aborted)setError('Не удалось загрузить анонс.')});
    return ()=>c.abort();
  },[retry]);
  const dirty=draft && (draft.title!==original?.title||draft.body!==original?.body);
  function dismiss(){
    if(!saving&&(!dirty||window.confirm('Закрыть редактор без публикации изменений?')))close();
  }
  async function save(){
    if(!draft||saving||conflict)return;
    setSaving(true);setError('');
    try{await publishAnnouncement(draft);published()}
    catch(e){
      const reason=e instanceof Error?e.message:'';
      setConflict(reason==='conflict');
      setError(reason==='conflict'?'Другой администратор уже изменил анонс. Скопируйте свой текст перед загрузкой новой версии.':
        reason==='access'?'Войдите под аккаунтом администратора.':'Не удалось опубликовать. Текст остался в редакторе.');
      setSaving(false);
    }
  }
  return <dialog className="note-dialog news-editor" ref={dialog} aria-labelledby="news-heading"
    onCancel={e=>{e.preventDefault();dismiss()}}>
    <h2 id="news-heading">Анонс в разделе «В разработке»</h2>
    {!draft&&!error&&<p>Загружаем текст…</p>}
    {draft&&(preview?<div className="news-preview"><h3>{draft.title}</h3><p>{draft.body}</p></div>:<>
      <label>Заголовок<input value={draft.title} maxLength={140} disabled={saving}
        onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>Текст анонса<textarea value={draft.body} maxLength={4000} rows={8} disabled={saving}
        onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
      <small>{draft.body.length} / 4000</small>
      <button type="button" disabled={saving} onClick={()=>setDraft({...defaultAnnouncement,version:draft.version})}>Вернуть исходный текст</button>
    </>)}
    {error&&<p role="alert">{error}</p>}
    {error&&(!draft||conflict)&&<button type="button" onClick={()=>{setPreview(false);setRetry(v=>v+1)}}>{conflict?'Загрузить новую версию':'Повторить'}</button>}
    {draft&&<p>После публикации текст будет виден всем посетителям. Кнопка @Aufchem останется под анонсом.</p>}
    <div className="note-actions">
      <button type="button" disabled={saving} onClick={dismiss}>Закрыть</button>
      {draft&&<>
        <button type="button" disabled={saving} onClick={()=>setPreview(!preview)}>{preview?'К тексту':'Предпросмотр'}</button>
        <button type="button" className="publish-news" disabled={!dirty||saving||conflict||!draft.title.trim()||!draft.body.trim()}
          onClick={save}>{saving?'Публикуем…':'Опубликовать'}</button>
      </>}
    </div>
  </dialog>;
}
