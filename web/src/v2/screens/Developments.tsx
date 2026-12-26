import React, { useEffect, useState } from 'react';
import { readAnnouncements, type Announcement } from '../../data/announcement';
import { Send } from 'lucide-react';
import { getTgWebApp } from '../../utils/telegram';
import './developments.css';

export function Developments() {
  const [news,setNews]=useState<Announcement[]>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    readAnnouncements(controller.signal).then(result=>{
      if(!controller.signal.aborted)setNews(result);
    }).catch(()=>{ if(!controller.signal.aborted)setFailed(true) });
    return ()=>controller.abort();
  },[]);
  return <section className="auf-dev" aria-label="В разработке">
    <div>
      <span className="auf-dev-status">В разработке</span>
      {!news ? <p role="status">{failed?'Не удалось загрузить анонсы. Попробуйте обновить страницу.':'Загружаем анонсы…'}</p> :
        news.length===0 ? <p>Пока нет анонсов. Следите за новостями в нашем Telegram-канале.</p> :
        news.map((item,i)=><article key={item.id}>
          {i===0?<h1>{item.title}</h1>:<h2>{item.title}</h2>}
          <p>{item.body}</p>
        </article>)}
      <a href="https://t.me/Aufchem" target="_blank" rel="noopener noreferrer"
        onClick={event=>{
          const tg=getTgWebApp();
          if(tg?.openTelegramLink && !event.ctrlKey && !event.metaKey && !event.shiftKey){
            try { tg.openTelegramLink(event.currentTarget.href); event.preventDefault(); }
            catch { /* Let the browser open the link. */ }
          }
        }}><Send size={18} aria-hidden="true"/>Перейти в @Aufchem</a>
    </div>
    <svg viewBox="0 0 300 300" fill="none" aria-hidden="true">
      <circle cx="150" cy="150" r="141" fill="currentColor" opacity=".07"/>
      <circle cx="150" cy="150" r="117" stroke="currentColor" strokeDasharray="2 7" opacity=".45"/>
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M125 80v55l-51 88q-11 21 13 21h126q24 0 13-21l-51-88V80" fill="var(--v2-surface)"/>
        <rect x="114" y="66" width="72" height="14" rx="7" fill="var(--v2-surface)"/>
        <path d="M125 103h17m-17 16h10m-10 16h17" strokeWidth="3"/>
        <path d="M212 135h22m-11-11v22M65 98h16m-8-8v16" strokeWidth="4"/>
        <circle cx="154" cy="44" r="7" strokeWidth="3"/>
        <circle cx="178" cy="26" r="4" fill="currentColor" stroke="none"/>
      </g>
      <path d="M112 181c23-16 46 14 77-1l28 48q4 7-5 7H88q-9 0-5-7Z" fill="currentColor"/>
      <g fill="var(--v2-surface)"><circle cx="127" cy="211" r="8"/><circle cx="177" cy="201" r="4"/><circle cx="160" cy="222" r="5"/></g>
      <g fill="currentColor"><circle cx="149" cy="157" r="6"/><circle cx="169" cy="169" r="3"/></g>
    </svg>
  </section>;
}
