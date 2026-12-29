import {StreakCard,type Streak} from './Streak';
import { Ranking } from './Ranking';
import React, { useState } from 'react';
import { Flame, CalendarDays, CalendarRange, Sun, Infinity as InfinityIcon, Atom, Check, ChevronRight, FlaskConical, Globe2, Medal, Trophy, Zap, Link2, Award, Crown, Flag, Scale, Sparkles, Hexagon, Microscope, Beaker, Orbit, Gem, Compass, MapPin, Layers, GraduationCap, BookOpen, Target, Mountain, Star } from 'lucide-react';
import { useProgress } from './archiveProgress';
import { achievements, categories, paperCounts, type Catalog, type Chains } from './study';
import './achievements.css';

const icons = [
  [Zap,Link2,Medal,Award,Mountain,Scale,Crown],
  [FlaskConical,Hexagon,Microscope,Sparkles],
  [Atom,Beaker,Orbit,Gem],
  [Flag,Target,Trophy,MapPin,Globe2,Layers,GraduationCap,Compass,BookOpen],
  [Flame,CalendarDays,Crown,CalendarRange,Sun,InfinityIcon],
  [Beaker,FlaskConical,Layers,Microscope,Medal,Trophy,Crown],
];
export function Achievements({catalog, chains, open, rankReady, practice}: {
  practice: Streak;
  rankReady: boolean; catalog: Catalog; chains: Chains; open: (target: 'organic'|'inorganic'|'archive'|'lab') => void;
}) {
  const { marks, user, state, reload, signIn } = useProgress();
  const [filter,setFilter] = useState(0);
  const { badges, earned, solved, countries } = achievements(catalog,chains,paperCounts(marks || new Map()),practice.best,practice.labs);
  const archiveReady = !!marks;
  const total = badges.length;
  const pct = Math.round(100*earned/total);
  const targets = ['organic','organic','inorganic','archive','organic','lab'] as const;
  return <div className="v2-scroll"><div className="v2-container ach">
    <h1 className="v2-page-title">Достижения</h1>
    <div className="ach-hero">
      <div className="ach-ring" style={{ background: 'conic-gradient(var(--v2-accent-text) '+pct+'%,var(--v2-border) 0)' }}>
        <div><Trophy size={26}/><b>{pct}%</b></div>
      </div>
      <div className="ach-lead">
        <h2>Открыто {earned} из {total}</h2>
        <p>Отмечайте решённые цепочки и варианты. При снятии отметки прогресс пересчитывается.</p>
      </div>
      <div className="ach-metrics">
        {[[chains.organic,'Органика'],[chains.inorganic,'Неорганика'],[archiveReady?solved:'—','Варианты'],[archiveReady?countries:'—','Страны']].map(([n,label])=>
          <div key={label}><b>{n}</b>{label}</div>)}
      </div>
    </div>
    <StreakCard value={practice}/>
    {user && chains.organic + chains.inorganic > 0 && <Ranking key={user.uid} user={user} ready={rankReady}/>}
    {!user && <p className="ach-note">Цепочки учитываются на этом устройстве. Войдите для синхронизации и достижений по олимпиадам. <button onClick={signIn}>Войти</button></p>}
    {user && state==='error' && <p role="alert" className="ach-note">Не удалось обновить архив. <button onClick={reload}>Повторить</button></p>}
    {user && !marks && state==='loading' && <p role="status">Загружаем отметки архива…</p>}
    <div className="oa-tabs ach-tabs" role="group" aria-label="Статус достижения">
      {['Все','Полученные'].map((name,i)=><button type="button" key={name} onClick={()=>setFilter(i)} aria-pressed={i===filter}>{name}</button>)}
    </div>
    {categories.map((category,i)=>{
      const list = badges.filter(b=>b.group===i);
      const visible = list.filter(b=>!filter || b.earned);
      if (!visible.length) return null;

      return <section key={category} data-group={i}>
        <h2>{category} <small>{list.filter(b=>b.earned).length} / {list.length}</small></h2>
        <div className="ach-list">{visible.map(b=>{
          const Icon = icons[i][list.indexOf(b)] || Star;
          const locked = i===3 && !archiveReady;
          return <button type="button" className="ach-card" key={b.title} data-earned={b.earned}
            onClick={()=>open(targets[i])} title={i===5?'Открыть экспериментальный тур':i===3?'Открыть архив олимпиад':'Открыть каталог цепочек'}>
            <div className="ach-heading"><span><Icon size={20}/></span><strong>{b.title}</strong>
              {b.earned?<Check size={18} aria-label="Получено"/>:<ChevronRight size={16}/>}</div>
            <p>{b.description}</p>
            <div className="ach-foot"><progress aria-label={b.title} max={b.goal} value={b.value}/>
              <b>{locked?'—':b.value} / {b.goal}</b>
            </div>
          </button>;
        })}</div>
      </section>;
    })}
    {filter===1 && !earned && <p>Здесь появятся первые награды. Отметьте решённую цепочку или вариант.</p>}
  </div></div>;
}
