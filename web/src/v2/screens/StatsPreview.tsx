import React from 'react';
import {ArrowLeft,ArrowRight,LockKeyhole} from 'lucide-react';
import './statsPreview.css';

// Synthetic values only. This preview never requests the protected report.
const names=['Альдольная конденсация','Реакция Гриньяра','Реакция Виттига','Реакция Дильса — Альдера','Реакция Канниццаро','Окисление Сверна','Реакция Кучерова','Реакция Вюрца','Реакция Кольбе','Реакция Зинина','Реакция Габриэля','Реакция Гофмана','Реакция Сузуки','Реакция Перкина','Реакция Реппе'];
function Chart({vertical=false}:{vertical?:boolean}){
  const values=vertical?[39,58,50,73,55,43,68,82,61,72,95,78]:[94,87,73,71,63,59,52,48,42,38,33,32,28,21,15];
  return <div className="vs-chart">
    <h2>{vertical?'По сезонам и классам':'Топ-15 именных реакций'}</h2>
    <div className="vs-blur" aria-hidden="true">
      <div className="vs-legend">{['9 класс','10 класс','11 класс'].map(t=><span key={t}>{t}</span>)}</div>
      <div className={vertical?'vs-cols':'vs-rows'}>
        {values.map((n,i)=><div key={i}>
          <span>{vertical?(2013+i)+'/'+(14+i):names[i]}</span>
          <div style={vertical?{height:n+'%'}:{width:n*.63+'%'}}>
            <i style={{flex:1+i%3}}/><i style={{flex:2+(i*3)%4}}/><i style={{flex:3+(i*2)%5}}/>
          </div>
          <b>{Math.round(n*.72)}</b>
        </div>)}
      </div>
    </div>
  </div>;
}

export function StatsPreview({subscribe,onReturn}:{subscribe:()=>void;onReturn?:()=>void}){
  return <div className="v2-scroll">
    {onReturn && (
      <div style={{width:'min(1220px,calc(100% - 36px))',margin:'20px auto 0'}}>
        <button type="button" className="v2-btn" onClick={onReturn}>
          <ArrowLeft size={16} aria-hidden="true" /> Вернуться к статистике
        </button>
      </div>
    )}
    <section className="stats-preview" aria-labelledby="stats-preview-title">
      <header><h1 id="stats-preview-title">Статистика ВсОШ</h1><span className="vsosh-pro">PRO · PRO+</span></header>
      <p>Мы проанализировали задачи ВсОШ за 10 сезонов (2016–2026) по всем разделам: органические именные реакции, элементы неорганики, темы физхимии и биохимии (370+ задач), а также базу CbyD. С подпиской Pro или Pro+ откроется полная статистика по сезонам, классам и этапам.</p>
      <div className="vsosh-demo">
        <Chart/><Chart vertical/>
        <div className="vs-unlock">
          <strong><LockKeyhole size={18} aria-hidden="true"/> Доступ по подписке</strong>
          <p>Сравнивайте реакции по сезонам, классам и этапам ВсОШ.</p>
          <button type="button" className="v2-btn primary" onClick={subscribe}>
            Оформить подписку <ArrowRight size={17} aria-hidden="true"/>
          </button>
        </div>
      </div>
      <small>Предпросмотр на демонстрационных данных</small>
    </section>
  </div>;
}
