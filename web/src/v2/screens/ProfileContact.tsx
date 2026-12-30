import React, { useEffect, useState } from 'react'
import { Pencil, Send } from 'lucide-react'
import type { User } from 'firebase/auth'
import { profileContact } from '../../data/traffic'

const username = /^[A-Za-z][A-Za-z0-9_]{3,30}[A-Za-z0-9]$/
function normalize(input:string) {
  return input.trim().replace(/^(?:https?:\/\/)?(?:www\.)?t\.me\//i,'').replace(/\/$/,'').replace(/^@/,'')
}

export function ProfileContact({user}:{user:User}) {
  const [saved,setSaved]=useState('')
  const [value,setValue]=useState('')
  const [editing,edit]=useState(false)
  const [state,setState]=useState<'reading'|'failed'|'idle'|'saving'>('reading')
  const [message,tell]=useState('')
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    setState('reading')
    profileContact(user,undefined,controller.signal).then(result=>{
      if(controller.signal.aborted)return
      setSaved(result.telegram)
      setValue(result.telegram)
      setState('idle')
    }).catch(()=>{if(!controller.signal.aborted)setState('failed')})
    return ()=>controller.abort()
  },[user,attempt])

  const busy=state==='saving'
  async function save(remove=false) {
    if(state!=='idle')return
    const telegram=remove?'':normalize(value)
    if(!remove&&!username.test(telegram)){
      tell('Введите ник из 5–32 латинских букв, цифр и знаков _. Начните с буквы и закончите буквой или цифрой.')
      return
    }
    if(remove&&!window.confirm('Удалить @'+saved+' из профиля и статистики администраторов?'))return
    setState('saving')
    tell('')
    try{
      const data=await profileContact(user,{telegram,previous:saved})
      setSaved(data.telegram)
      if(data.conflict){
        if(!editing)setValue(data.telegram)
        tell('Контакт изменился на другом устройстве. Проверьте текущий ник перед сохранением.')
        return
      }
      setValue(data.telegram)
      edit(false)
      tell(telegram?'Контакт сохранён':'Контакт удалён')
    }catch{tell('Не удалось сохранить контакт. Проверьте соединение и повторите попытку.')}
    finally{setState('idle')}
  }

  return <section className="profile-contact" aria-labelledby="tg-title">
    <h2 id="tg-title"><Send size={17} /> Telegram <small>Необязательно</small></h2>
    <p>Ник виден вам и администраторам в статистике. Владение аккаунтом Telegram не проверяется.</p>
    {state==='reading'?<p role="status">Загружаем контакт…</p>:
      state==='failed'?<button className="v2-btn" onClick={()=>retry(n=>n+1)}>Не удалось загрузить. Повторить</button>:
      <>
        {saved&&<div className="tg-row">
          <a href={'https://t.me/'+saved} target="_blank" rel="noopener noreferrer">@{saved}</a>
          {!editing&&<>
            <button type="button" className="v2-btn" disabled={busy} onClick={()=>{edit(true);tell('')}}><Pencil size={14}/> Изменить</button>
            <button type="button" className="tg-remove" disabled={busy} onClick={()=>void save(true)}>Удалить</button>
          </>}
        </div>}
        {(!saved||editing)&&<form className="tg-row" onSubmit={e=>{e.preventDefault();void save()}}>
          <input type="text" aria-label="Ник или ссылка Telegram" aria-describedby="tg-feedback" disabled={busy}
            autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={90}
            placeholder="@username или t.me/username" value={value}
            onChange={e=>{setValue(e.target.value);tell('')}}/>
          <button type="submit" className="v2-btn primary" disabled={busy||!value.trim()||normalize(value)===saved}>{busy?'Сохраняем…':'Сохранить'}</button>
          {editing&&<button type="button" className="v2-btn" disabled={busy} onClick={()=>{setValue(saved);edit(false);tell('')}}>Отмена</button>}
        </form>}
      </>}
    <div role="status" id="tg-feedback">{message}</div>
  </section>
}
