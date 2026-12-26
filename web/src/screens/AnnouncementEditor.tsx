import React, {useEffect,useRef,useState} from 'react';
import {AnnouncementList} from './AnnouncementList';
import { Pencil } from 'lucide-react';
import {type Announcement,readAnnouncements,reorderAnnouncements,changeAnnouncement,defaultAnnouncement} from '../data/announcement';
import '../v2/screens/developments.css';

export function AnnouncementEditor({onShowMessage}:{onShowMessage:(text:string)=>void}){
  const [open,setOpen]=useState(false);
  return <div className="news-tools">
    <button className="admin-note" type="button" onClick={()=>setOpen(true)} aria-haspopup="dialog">
      <Pencil size={15}/> Редактировать «В разработке»
    </button>
    {open&&<Editor close={()=>setOpen(false)} notify={onShowMessage}/>}
  </div>;
}

const empty={id:0,version:0,title:'',body:''};
function Editor({close,notify}:{close:()=>void;notify:(text:string)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [items,setItems]=useState<Announcement[]>();
  const [draft,setDraft]=useState<Announcement>();
  const [deleting,setDeleting]=useState(false);
  const [preview,setPreview]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const [conflict,setConflict]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const el=dialog.current;
    el?.showModal();
    return ()=>el?.close();
  },[]);
  useEffect(()=>{
    const c=new AbortController();
    readAnnouncements(c.signal).then(data=>{
      if(!c.signal.aborted)setItems(data);
    }).catch(()=>{if(!c.signal.aborted)setError('Не удалось загрузить анонсы.')});
    return ()=>c.abort();
  },[retry]);
  const original=items?.find(i=>i.id===draft?.id)??empty;
  const dirty=draft && (draft.title!==original.title||draft.body!==original.body);
  function choose(item?:Announcement,remove=false){
    setDraft(item);setDeleting(remove);setPreview(false);setError('');setConflict(false);setNotice('');
    dialog.current?.scrollTo(0,0);
  }
  function reload(){
    choose();setItems(undefined);setRetry(v=>v+1);
  }
  function dismiss(){
    if(saving||dirty&&!window.confirm('Выйти без публикации изменений?'))return;
    if(conflict)reload();
    else if(draft)choose();
    else close();
  }
  async function move(from:number,to:number){
    if(!items||saving||from===to||to<0||to>=items.length)return;
    const updated=items.slice();
    updated.splice(to,0,updated.splice(from,1)[0]);
    setSaving(true);setItems(updated);setError('');setNotice('Сохраняем порядок…');
    try{
      await reorderAnnouncements(items,updated);
      setNotice('Порядок сохранён');
    }catch(e){
      if(e instanceof Error&&e.message==='conflict'){
        reload();
        setNotice('Список изменился. Проверьте новый порядок и повторите перемещение.');
      }else{
        setItems(items);setNotice('Не удалось сохранить порядок. Повторите попытку.');
      }
    }finally{setSaving(false)}
  }
  async function save(){
    if(!draft||saving||conflict)return;
    setSaving(true);setError('');
    try{
      await changeAnnouncement(deleting?'delete':draft.id?'edit':'add',draft);
      const message=deleting?'Анонс удалён':draft.id?'Изменения опубликованы':'Анонс опубликован';
      reload();setNotice(message);notify(message);
    }catch(e){
      const reason=e instanceof Error?e.message:'';
      setConflict(reason==='conflict');
      setError(reason==='conflict'?'Этот анонс уже изменили или удалили. Обновите список перед продолжением.':
        reason==='access'?'Войдите под аккаунтом администратора.':'Не удалось сохранить изменения. Проверьте соединение.');
    }finally{setSaving(false)}
  }
  return <dialog className="note-dialog news-editor" ref={dialog} aria-labelledby="news-heading"
    onCancel={e=>{e.preventDefault();dismiss()}}>
    <h2 id="news-heading">{!draft?'Анонсы в разделе «В разработке»':deleting?'Удалить анонс?':draft.id?'Редактировать анонс':'Новый анонс'}</h2>
    {draft&&notice&&<p role="status">{notice}</p>}
    {!draft&&<p className="order-status" role="status">{notice}</p>}
    {!items&&!error&&<p>Загружаем анонсы…</p>}
    {items&&!draft&&<>
      <button type="button" className="publish-news" disabled={saving} onClick={()=>choose(empty)}>Добавить анонс</button>
      {!items.length&&<p>Пока нет анонсов.</p>}
      {items.length>1&&<p>Перетащите анонс за значок слева или нажмите на стрелку. Порядок сохранится автоматически.</p>}
      <AnnouncementList items={items} busy={saving} choose={choose} move={move}/>
    </>}
    {draft&&deleting&&<><strong>{draft.title}</strong><p>{draft.body.slice(0,200)}</p>
      <p>Анонс исчезнет с сайта. Отменить удаление нельзя.</p></>}
    {draft&&!deleting&&(preview?<div className="news-preview"><h3>{draft.title}</h3><p>{draft.body}</p></div>:<>
      <label>Заголовок<input value={draft.title} maxLength={140} disabled={saving}
        onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>Текст анонса<textarea value={draft.body} maxLength={4000} rows={8} disabled={saving}
        onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
      <small>{draft.body.length} / 4000</small>
      {draft.id===1&&<button type="button" disabled={saving} onClick={()=>setDraft({...defaultAnnouncement,id:draft.id,version:draft.version})}>Вернуть исходный текст</button>}
    </>)}
    {error&&<p role="alert">{error}</p>}
    {error&&!items&&<button type="button" onClick={reload}>Повторить</button>}
    {draft&&!deleting&&<p>После публикации анонс будет виден всем посетителям.</p>}
    <div className="note-actions">
      <button type="button" disabled={saving} onClick={dismiss}>{conflict?'Обновить список':draft?'Назад':'Закрыть'}</button>
      {draft&&(deleting?<button type="button" className="confirm-delete" disabled={saving||conflict} onClick={save}>Подтвердить удаление</button>:<>
        <button type="button" disabled={saving} onClick={()=>setPreview(!preview)}>{preview?'К тексту':'Предпросмотр'}</button>
        <button type="button" className="publish-news" disabled={!dirty||saving||conflict||!draft.title.trim()||!draft.body.trim()}
          onClick={save}>{saving?'Публикуем…':'Опубликовать'}</button>
      </>)}
    </div>
  </dialog>;
}
