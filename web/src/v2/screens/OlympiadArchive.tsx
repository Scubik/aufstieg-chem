import React, { useState } from 'react';
import { CountryArchive } from './CountryArchive';
import { ChevronRight, Flag, Globe2, GraduationCap, Trophy } from 'lucide-react';
import { competitions, season, type Competition } from './competitions';
import { CompetitionArchive } from './CompetitionArchive';
import { countryFlags } from './countryFlags';
import { regions } from './olympiadCountries';
import { ArchiveProgress, type Account } from './archiveProgress';
import './olympiadArchive.css';

const groups = [
  { title: 'Национальные олимпиады', icon: Flag },
  { title: 'ВсОШ', icon: Trophy },
  { title: 'Перечневые олимпиады', icon: GraduationCap },
  { title: 'Международные этапы', icon: Globe2 },
];

export function OlympiadArchive(account: Account) {
  const [event, setEvent] = useState<Competition | null>(null);
  const [level, setLevel] = useState(0);
  const [country, setCountry] = useState<{code:string; name:string} | null>(null);
  const [tab, setTab] = useState(0);
  const [region, setRegion] = useState('');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase().replace(/ё/g, 'е');
  const results = regions.filter(r => !region || region === r.title).map(r => ({
    ...r, countries: r.countries.filter(([code, name, source]) =>
      [code, name, source].some(v => v?.toLowerCase().replace(/ё/g, 'е').includes(search))),
  })).filter(r => r.countries.length);
  const total = results.reduce((sum, r) => sum + r.countries.length, 0);
  const code = country?.code || event?.code;
  return <>
    {code && <ArchiveProgress key={JSON.stringify([code, account.user?.uid])} code={code} {...account}>
      {country && <CountryArchive {...country} onBack={() => setCountry(null)} />}
      {event && <CompetitionArchive event={event} onBack={() => setEvent(null)} />}
    </ArchiveProgress>}
    <div className="v2-scroll" style={country || event ? {display:'none'} : undefined}>
      <div className="v2-container">
        <h1 className="v2-page-title">Архив олимпиад</h1>
        <p className="v2-page-subtitle">{tab === 0 ? 'Выберите страну и год, чтобы посмотреть задания и решения.' : 'Выберите подборку, чтобы посмотреть задания и решения по годам.'}</p>
        <div className="oa-tabs" role="group" aria-label="Категория олимпиады">
          {groups.map(({ title, icon: Icon }, index) => (
            <button type="button" key={title} aria-pressed={tab === index} onClick={() => setTab(index)}>
              <Icon size={17} aria-hidden="true" />{title}
            </button>
          ))}
        </div>
        {tab === 0 ? <div className="oa-catalog">
          <div className="oa-tools">
            <input type="search" aria-label="Поиск по странам" placeholder="Найти страну" value={query}
              onChange={event => setQuery(event.target.value)} />
            <select aria-label="Регион" value={region} onChange={event => setRegion(event.target.value)}>
              <option value="">Все регионы</option>
              {regions.map(r => <option key={r.title}>{r.title}</option>)}
            </select>
            <span role="status">Найдено: {total}</span>
          </div>
          {results.map(r => <section key={r.title}>
            <h2>{r.title} <small>{r.countries.length}</small></h2>
            <div className="oa-countries">
              {r.countries.map(([code, name, source]) => (
                <button key={code} type="button" onClick={() => setCountry({code, name})}>
                  <img className="oa-flag" src={countryFlags[code]} width={36} height={27} alt="" />
                  <span>{name}{source && <small>{source}</small>}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>)}
          {!total && <p>Страна не найдена. <button className="v2-btn" type="button"
            onClick={() => { setRegion(''); setQuery(''); }}>Сбросить фильтры</button></p>}
        </div> : <div className="oa-collections">
          {tab === 2 && <>
            <div className="oa-tabs oa-levels" role="group" aria-label="Уровень олимпиады">
              {['Все уровни', 'I уровень', 'II уровень', 'III уровень'].map((text, i) =>
                <button key={text} type="button" aria-pressed={i === level} onClick={() => setLevel(i)}>{text}</button>)}
            </div>
            <p className="v2-page-subtitle">Профиль «Химия» · Уровни на 2026/27 учебный год по приказу Минобрнауки России № 521 от 31.08.2026.</p>
          </>}
          {tab === 2 ? [1,2,3].filter(n => !level || n === level).map(n => {
            const items = competitions[1].filter(item => item.level === n);
            return <section className="oa-level-group" key={n}>
              <h2><span>{['','I','II','III'][n]}</span> уровень <small>{items.length}</small></h2>
              <div className="oa-events">
                {items.map(item => <button type="button" key={item.code} onClick={() => setEvent(item)}>
                  <strong>{item.name}</strong>
                  <small>{season(item,item.years[0])}</small>
                  <ChevronRight size={17} aria-hidden="true"/>
                </button>)}
              </div>
            </section>;
          }) : <div className="oa-events">
            {competitions[tab - 1].map(item =>
              <button type="button" key={item.code} onClick={() => setEvent(item)}>
                <span>
                  <strong>{item.name}</strong>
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
