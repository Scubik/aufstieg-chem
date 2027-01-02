import React, { useState } from 'react';
import { CountryArchive } from './CountryArchive';
import { Map as MapIcon, X, ChevronRight, Flag, Globe2, GraduationCap, Trophy, Languages, FileText, ExternalLink } from 'lucide-react';
import { competitions, season, type Competition } from './competitions';
import { CompetitionArchive } from './CompetitionArchive';
import { countryFlags } from './countryFlags';
import { regions } from './olympiadCountries';
import { ArchiveProgress, type Account, useProgress, Score, Filters, EmptyResults } from './archiveProgress';
import './olympiadArchive.css';

const ArchiveMap = React.lazy(()=>import('./ArchiveMap'));

const groups = [
  { title: 'Национальные олимпиады', icon: Flag },
  { title: 'ВсОШ', icon: Trophy },
  { title: 'Перечневые олимпиады', icon: GraduationCap },
  { title: 'Международные этапы', icon: Globe2 },
  { title: 'Переведённые олимпиады', icon: Languages },
];

const translatedOlympiads = [
  {
    code: 'vn',
    country: 'Вьетнам',
    title: 'Национальная олимпиада Вьетнама по химии (переводы на русский)',
    items: [
      { year: 2026, label: '2026 · День 2 (RU)', file: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2026_Day2_RU.pdf' },
      { year: 2025, label: '2025 · День 2 (RU)', file: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2025_Day2_RU.pdf' },
      { year: 2024, label: '2024 · День 2 (RU)', file: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2024_Day2_RU.pdf' },
      { year: 2023, label: '2023 (RU)', file: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2023_RU.pdf' },
      { year: 2022, label: '2022 (RU)', file: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2022_RU.pdf' },
    ],
  },
];

export function OlympiadArchive(account: Account) {
  return <ArchiveProgress key={account.user?.uid || ''} {...account}><ArchiveContent/></ArchiveProgress>;
}

function ArchiveContent() {
  const { progress, filter, setFilter } = useProgress();
  const [event, setEvent] = useState<Competition | null>(null);
  const [level, setLevel] = useState(0);
  const [country, setCountry] = useState<{code:string; name:string} | null>(null);
  const [tab, setTab] = useState(0);
  const [region, setRegion] = useState('');
  const [query, setQuery] = useState('');
  const atlas = React.useRef<HTMLDivElement>(null);
  const chooser = React.useRef<HTMLDialogElement>(null);
  const scroll = React.useRef<HTMLDivElement>(null);
  const openCountry = (c:{code:string;name:string})=>{
    if(c.code==='ru') chooser.current?.showModal();
    else setCountry(c);
  };
  const selectRussian = (index:number)=>{
    chooser.current?.close();
    setLevel(0);
    setTab(index);
    scroll.current?.scrollTo(0,0);
    scroll.current?.querySelectorAll<HTMLButtonElement>('.oa-tabs button')[index]?.focus({preventScroll:true});
  };
  const russia: typeof regions[number]['countries'][number] = ['ru','Россия','ВсОШ и перечневые олимпиады'];
  const search = query.trim().toLowerCase().replace(/ё/g, 'е');
  const results = regions.filter(r => !region || region === r.title).map(r => ({
    ...r, countries: (r.title===(region==='Азия'?'Азия':'Европа')
      ? [...r.countries,russia].sort((a,b)=>a[1].localeCompare(b[1],'ru'))
      : r.countries).filter(([code, name, source]) =>
      progress(code).matches && [code, name, source].some(v => v?.toLowerCase().replace(/ё/g, 'е').includes(search))),
  })).filter(r => r.countries.length);
  const total = results.reduce((sum, r) => sum + r.countries.length, 0);
  const events = (competitions[tab - 1] || []).filter(item =>
    (tab !== 2 || !level || item.level === level) && progress(item.code).matches);
  return <>
      {country && <CountryArchive {...country} onBack={() => setCountry(null)} />}
      {event && <CompetitionArchive event={event} onBack={() => setEvent(null)} />}
    <dialog ref={chooser} className="oa-russia" aria-labelledby="oa-russia-title"
      onClick={e=>{if(e.target===e.currentTarget)chooser.current?.close();}}>
      <div>
        <header><img src={countryFlags.ru} className="oa-flag" alt="" width={32}/>
          <h2 id="oa-russia-title">Россия</h2>
          <button type="button" aria-label="Закрыть" onClick={()=>chooser.current?.close()}><X size={19}/></button>
        </header>
        {groups.slice(1,3).map(({title,icon:Icon},i)=>
          <button type="button" key={title} onClick={()=>selectRussian(i+1)}>
            <Icon size={20}/>{title}<ChevronRight size={17}/>
          </button>)}
      </div>
    </dialog>
    <div ref={scroll} className="v2-scroll" style={country || event ? {display:'none'} : undefined}>
      <div className="v2-container oa-index">
        <div className="oa-heading">
          <h1 className="v2-page-title">Архив олимпиад</h1>
          {tab===0 && <button type="button" disabled={!total} onClick={()=>{
            atlas.current?.focus({preventScroll:true});
            atlas.current?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
          }}><MapIcon size={16}/>К карте</button>}
        </div>
        <div className="oa-tabs" role="group" aria-label="Категория олимпиады">
          {groups.map(({ title, icon: Icon }, index) => (
            <button type="button" key={title} aria-pressed={tab === index} onClick={() => setTab(index)}>
              <Icon size={17} aria-hidden="true" />{title}
            </button>
          ))}
        </div>
        {tab!==0 && tab!==4 && <Filters/>}
        {tab === 4 ? <div className="oa-collections oa-translations">
          {translatedOlympiads.map((tr) => (
            <section className="oa-level-group" key={tr.code}>
              <h2 className="oa-tr-heading">
                <img className="oa-flag" src={countryFlags[tr.code]} width={36} height={27} alt="" />
                <span>{tr.country}</span>
                <small>{tr.items.length}</small>
              </h2>
              <p className="v2-page-subtitle">{tr.title}</p>
              <div className="oa-events">
                {tr.items.map((doc) => (
                  <a
                    key={doc.file}
                    href={doc.file}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="oa-tr-link"
                  >
                    <span className="oa-tr-left">
                      <FileText size={17} aria-hidden="true" />
                      <strong>{doc.label}</strong>
                    </span>
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div> : tab === 0 ? <div className="oa-catalog">
          <div className="oa-tools">
            <input type="search" aria-label="Поиск по странам" placeholder="Найти страну" value={query}
              onChange={event => setQuery(event.target.value)} />
            <select aria-label="Регион" value={region} onChange={event => setRegion(event.target.value)}>
              <option value="">Все регионы</option>
              {regions.map(r => <option key={r.title}>{r.title}</option>)}
            </select>
            <span role="status">Найдено: {total}</span>
            <Filters/>
          </div>
          {results.map(r => <section key={r.title}>
            <h2>{r.title} <small>{r.countries.length}</small></h2>
            <div className="oa-countries">
              {r.countries.map(([code, name, source]) => (
                <button key={code} type="button" onClick={() => openCountry({code, name})}>
                  <img className="oa-flag" src={countryFlags[code]} width={36} height={27} alt="" />
                  <span className="oa-country-info"><span>{name} <Score code={code}/></span>{source && <small>{source}</small>}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>)}
          {!total && <p>{filter === 'all' ? 'Страна не найдена.' : 'Нет стран с подходящими вариантами.'} <button className="v2-btn" type="button"
            onClick={() => { setRegion(''); setQuery(''); setFilter('all'); }}>Сбросить фильтры</button></p>}
          {total>0 && <div ref={atlas} className="oa-map-anchor" tabIndex={-1} aria-label="Карта олимпиад"><React.Suspense fallback={<p role="status">Загружаем карту…</p>}>
            <ArchiveMap countries={results.flatMap(r=>r.countries.map(([code,name])=>({code,name})))}
              open={openCountry}/>
          </React.Suspense></div>}
        </div> : <div className="oa-collections">
          {tab === 2 && <>
            <div className="oa-tabs oa-levels" role="group" aria-label="Уровень олимпиады">
              {['Все уровни', 'I уровень', 'II уровень', 'III уровень'].map((text, i) =>
                <button key={text} type="button" aria-pressed={i === level} onClick={() => setLevel(i)}>{text}</button>)}
            </div>
            <p className="v2-page-subtitle">Профиль «Химия» · Уровни на 2026/27 учебный год по приказу Минобрнауки России № 521 от 31.08.2026.</p>
          </>}
          {!events.length ? <EmptyResults/> : tab === 2 ? [1,2,3].filter(n => !level || n === level).map(n => {
            const items = events.filter(item => item.level === n);
            if (!items.length) return null;
            return <section className="oa-level-group" key={n}>
              <h2><span>{['','I','II','III'][n]}</span> уровень <small>{items.length}</small></h2>
              <div className="oa-events">
                {items.map(item => <button type="button" key={item.code} onClick={() => setEvent(item)}>
                  <strong>{item.name} <Score code={item.code}/></strong>
                  <small>{season(item,item.years[0])}</small>
                  <ChevronRight size={17} aria-hidden="true"/>
                </button>)}
              </div>
            </section>;
          }) : <div className="oa-events">
            {events.map(item =>
              <button type="button" key={item.code} onClick={() => setEvent(item)}>
                <span>
                  <strong>{item.name} <Score code={item.code}/></strong>
                  <small>{item.years.length === 1 ? season(item,item.years[0]) : 'Последний сезон в архиве · ' + season(item,item.years[0])}</small>
                </span>
                <ChevronRight size={18} aria-hidden="true"/>
              </button>)}
          </div>}
        </div>}
      </div>
    </div>
  </>;
}
