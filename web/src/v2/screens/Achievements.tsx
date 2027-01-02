import {StreakCard,type Streak} from './Streak';
import React, { useEffect, useState } from 'react';
import { Pencil, RotateCcw, Flame, CalendarDays, CalendarRange, Sun, Infinity as InfinityIcon, Atom, Check, ChevronRight, FlaskConical, Globe2, Medal, Trophy, Zap, Link2, Award, Crown, Flag, Scale, Sparkles, Hexagon, Microscope, Beaker, Orbit, Gem, Compass, MapPin, Layers, GraduationCap, BookOpen, Target, Mountain, Star, X } from 'lucide-react';
import { useProgress } from './archiveProgress';
import { achievements, categories, paperCounts, type Badge, type Catalog, type Chains } from './study';
import './achievements.css';

interface BadgeOverride {
  title?: string;
  description?: string;
  goal?: number;
  hidden?: boolean;
}

const OVERRIDES_KEY = 'aufstieg_achievement_overrides_v1';

function loadOverrides(): Record<string, BadgeOverride> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BadgeOverride>) : {};
  } catch {
    return {};
  }
}

function saveOverrides(next: Record<string, BadgeOverride>): void {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

const icons = [
  [Zap,Link2,Medal,Award,Mountain,Scale,Crown],
  [FlaskConical,Hexagon,Microscope,Sparkles],
  [Atom,Beaker,Orbit,Gem],
  [Flag,Target,Trophy,MapPin,Globe2,Layers,GraduationCap,Compass,BookOpen],
  [Flame,CalendarDays,Crown,CalendarRange,Sun,InfinityIcon],
  [Beaker,FlaskConical,Layers,Microscope,Medal,Trophy,Crown],
];

export function Achievements({catalog, chains, open, practice, isAdmin = false}: {
  practice: Streak;
  catalog: Catalog;
  chains: Chains;
  open: (target: 'organic'|'inorganic'|'archive'|'lab') => void;
  isAdmin?: boolean;
}) {
  const { marks, user, state, reload, signIn } = useProgress();
  const [filter,setFilter] = useState(0);
  const [overrides, setOverrides] = useState<Record<string, BadgeOverride>>(loadOverrides);
  const [editMode, setEditMode] = useState(false);
  const [editing, setEditing] = useState<{ key: string; base: Badge } | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formGoal, setFormGoal] = useState(1);
  const [formHidden, setFormHidden] = useState(false);

  useEffect(() => {
    saveOverrides(overrides);
  }, [overrides]);

  const raw = achievements(catalog,chains,paperCounts(marks || new Map()),practice.best,practice.labs);
  const badgesWithKey = raw.badges.map((base, idx) => {
    const key = `${base.group}:${base.title}`;
    const ov = overrides[key];
    const goal = typeof ov?.goal === 'number' && ov.goal > 0 ? Math.round(ov.goal) : base.goal;
    const title = ov?.title?.trim() ? ov.title.trim() : base.title;
    const description = ov?.description?.trim() ? ov.description.trim() : base.description;
    const hidden = Boolean(ov?.hidden);
    const value = Math.min(goal, base.value);
    return {
      key,
      idx,
      base,
      hidden,
      badge: { ...base, title, description, goal, value, earned: base.value >= goal } satisfies Badge,
    };
  });
  const activeBadges = badgesWithKey.filter((item) => !item.hidden);
  const earned = activeBadges.filter((item) => item.badge.earned).length;
  const { solved, countries } = raw;
  const archiveReady = !!marks;
  const total = activeBadges.length;
  const pct = total > 0 ? Math.round(100*earned/total) : 0;
  const targets = ['organic','organic','inorganic','archive','organic','lab'] as const;

  const openEditor = (key: string, base: Badge, current: Badge, hidden: boolean) => {
    setEditing({ key, base });
    setFormTitle(current.title);
    setFormDesc(current.description);
    setFormGoal(current.goal);
    setFormHidden(hidden);
  };

  const applyEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setOverrides((prev) => ({
      ...prev,
      [editing.key]: {
        title: formTitle.trim() || editing.base.title,
        description: formDesc.trim() || editing.base.description,
        goal: Math.max(1, Math.round(Number(formGoal) || editing.base.goal)),
        hidden: formHidden,
      },
    }));
    setEditing(null);
  };

  return <div className="v2-scroll"><div className="v2-container ach">
    <div className="ach-top-row">
      <h1 className="v2-page-title">Достижения</h1>
      {isAdmin && (
        <div className="ach-admin-controls">
          <button type="button" className={`v2-pill-btn ${editMode ? 'active' : ''}`} onClick={() => setEditMode((v) => !v)}>
            <Pencil size={14} /> {editMode ? 'Готово' : 'Редактировать'}
          </button>
          {Object.keys(overrides).length > 0 && (
            <button type="button" className="v2-pill-btn" onClick={() => setOverrides({})} title="Сбросить все правки">
              <RotateCcw size={14} /> Сброс
            </button>
          )}
        </div>
      )}
    </div>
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
    {!user && <p className="ach-note">Цепочки учитываются на этом устройстве. Войдите для синхронизации и достижений по олимпиадам. <button onClick={signIn}>Войти</button></p>}
    {user && state==='error' && <p role="alert" className="ach-note">Не удалось обновить архив. <button onClick={reload}>Повторить</button></p>}
    {user && !marks && state==='loading' && <p role="status">Загружаем отметки архива…</p>}
    <div className="oa-tabs ach-tabs" role="group" aria-label="Статус достижения">
      {['Все','Полученные'].map((name,i)=><button type="button" key={name} onClick={()=>setFilter(i)} aria-pressed={i===filter}>{name}</button>)}
    </div>
    {categories.map((category,i)=>{
      const groupItems = badgesWithKey.filter((item) => item.badge.group === i);
      const list = editMode && isAdmin ? groupItems : groupItems.filter((item) => !item.hidden);
      const visible = list.filter((item) => !filter || item.badge.earned);
      if (!visible.length) return null;

      return <section key={category} data-group={i}>
        <h2>{category} <small>{list.filter((item) => !item.hidden && item.badge.earned).length} / {list.filter((item) => !item.hidden).length}</small></h2>
        <div className="ach-list">{visible.map((item)=>{
          const b = item.badge;
          const Icon = icons[i][groupItems.indexOf(item)] || Star;
          const locked = i===3 && !archiveReady;
          return <button type="button" className={`ach-card ${item.hidden ? 'ach-hidden' : ''}`} key={item.key} data-earned={b.earned}
            onClick={() => (editMode && isAdmin ? openEditor(item.key, item.base, b, item.hidden) : open(targets[i]))}
            title={editMode && isAdmin ? 'Редактировать достижение' : i===5?'Открыть экспериментальный тур':i===3?'Открыть архив олимпиад':'Открыть каталог цепочек'}>
            <div className="ach-heading"><span><Icon size={20}/></span><strong>{b.title}{item.hidden ? ' (скрыто)' : ''}</strong>
              {editMode && isAdmin ? <Pencil size={15}/> : b.earned?<Check size={18} aria-label="Получено"/>:<ChevronRight size={16}/>}</div>
            <p>{b.description}</p>
            <div className="ach-foot"><progress aria-label={b.title} max={b.goal} value={b.value}/>
              <b>{locked?'—':b.value} / {b.goal}</b>
            </div>
          </button>;
        })}</div>
      </section>;
    })}
    {filter===1 && !earned && <p>Здесь появятся первые награды. Отметьте решённую цепочку или вариант.</p>}

    {editing && isAdmin && (
      <div className="ach-modal-backdrop" onClick={() => setEditing(null)}>
        <form className="ach-modal" onClick={(e) => e.stopPropagation()} onSubmit={applyEdit}>
          <header>
            <h3>Редактировать достижение</h3>
            <button type="button" onClick={() => setEditing(null)} aria-label="Закрыть"><X size={18} /></button>
          </header>
          <label>
            Название
            <input type="text" value={formTitle} onChange={(e) => setFormTitle(e.target.value)} required />
          </label>
          <label>
            Описание
            <textarea rows={2} value={formDesc} onChange={(e) => setFormDesc(e.target.value)} required />
          </label>
          <label>
            Цель (порог)
            <input type="number" min={1} value={formGoal} onChange={(e) => setFormGoal(Number(e.target.value))} required />
          </label>
          <label className="ach-checkbox">
            <input type="checkbox" checked={formHidden} onChange={(e) => setFormHidden(e.target.checked)} />
            Скрыть достижение от пользователей
          </label>
          <footer>
            <button type="button" className="v2-pill-btn" onClick={() => setEditing(null)}>Отмена</button>
            <button type="submit" className="v2-pill-btn active">Сохранить</button>
          </footer>
        </form>
      </div>
    )}
  </div></div>;
}
