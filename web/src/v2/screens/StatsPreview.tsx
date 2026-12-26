import React from 'react';
import {ArrowLeft,ArrowRight,LockKeyhole} from 'lucide-react';
import './statsPreview.css';

export function StatsPreview({subscribe,onReturn}:{subscribe:()=>void;onReturn?:()=>void}){
  return <div className="v2-scroll">
    {onReturn && (
      <div style={{width:'min(940px,calc(100% - 36px))',margin:'20px auto 0'}}>
        <button type="button" className="v2-btn" onClick={onReturn}>
          <ArrowLeft size={16} aria-hidden="true" /> Вернуться к статистике
        </button>
      </div>
    )}
    <section className="stats-preview" aria-labelledby="stats-preview-title">
      <div>
        <span className="vsosh-pro">PRO · PRO+</span>
        <h1 id="stats-preview-title">Статистика ВсОШ</h1>
        <p>Какие именные реакции чаще встречаются на олимпиаде по химии? Сравните задания по годам, классам и этапам, чтобы выбрать темы для повторения.</p>
        <button type="button" className="v2-btn primary" onClick={subscribe}>
          Оформить подписку <ArrowRight size={17} aria-hidden="true"/>
        </button>
        <small>Доступ откроется после подтверждения подписки Pro или Pro+.</small>
      </div>
      <div className="vsosh-demo" aria-hidden="true">
        <strong>Именные реакции по сезонам</strong>
        <div className="demo-bars">
          {[32,57,45,68,39,58,84,65,93,76].map((h,i)=>
            <i key={i} style={{height:h+'%'}}/>)}
        </div>
        <span><LockKeyhole size={26}/></span>
        <small>Пример графика · условные данные</small>
      </div>
    </section>
  </div>;
}
