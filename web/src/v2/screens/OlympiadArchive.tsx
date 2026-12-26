import React, { useState } from 'react';
import { CountryArchive } from './CountryArchive';
import { ChevronRight, ArrowUpRight, Flag, Globe2, GraduationCap, Trophy } from 'lucide-react';
import { openExternalUrl } from '../../utils/telegram';
import { countryFlags } from './countryFlags';
import { regions } from './olympiadCountries';
import './olympiadArchive.css';

const groups = [
  {
    title: 'Национальные олимпиады', icon: Flag, color: '#3478ed',
    links: [],
  },
  {
    title: 'ВсОШ', icon: Trophy, color: '#d58a14',
    links: [
      ['Все этапы ВсОШ по химии', 'От школьного до заключительного · Олимпиада.ру', 'https://olimpiada.ru/activity/76/tasks/'],
      ['Региональный и заключительный этапы', 'Задания, критерии оценивания и разборы · ЕДСОО', 'https://vserosolimp.edsoo.ru/chemistry'],
    ],
  },
  {
    title: 'Перечневые олимпиады', icon: GraduationCap, color: '#8b60d9',
    links: [
      ['«Высшая проба»', 'Задания по химии · НИУ ВШЭ', 'https://olymp.hse.ru/mmo/tasks-chemistry'],
      ['«Ломоносов»', 'Задания по химии · Олимпиада.ру', 'https://olimpiada.ru/activity/350/tasks'],
    ],
  },
  {
    title: 'Международные этапы', icon: Globe2, color: '#09978a',
    links: [
      ['Международная химическая олимпиада · IChO', 'Теоретические и практические туры', 'https://www.icho.sk/competition-problems/'],
      ['Подготовка к IChO', 'Подборки тренировочных задач по годам', 'https://www.icho.sk/preparatory-problems/'],
    ],
  },
];

function follow(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openExternalUrl(event.currentTarget.href);
}

export function OlympiadArchive() {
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
  return <>
    {country && <CountryArchive {...country} onBack={() => setCountry(null)} />}
    <div className="v2-scroll" style={country ? {display:'none'} : undefined}>
      <div className="v2-container">
        <h1 className="v2-page-title">Архив олимпиад</h1>
        <p className="v2-page-subtitle">{tab === 0 ? 'Выберите страну и год, чтобы посмотреть задания и решения.' : 'Выберите олимпиаду, чтобы открыть материалы на сайте источника.'}</p>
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
        </div> : <div className="olympiad-grid">
          {groups.slice(tab, tab + 1).map(({ title, icon: Icon, color, links }) => (
            <section key={title}>
              <h2><Icon size={22} style={{ color }} aria-hidden="true" />{title}</h2>
              {links.map(([name, description, url]) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  onClick={follow}>
                  <span>{name}<small>{description}</small></span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </a>
              ))}
            </section>
          ))}
        </div>}
      </div>
    </div>
  </>;
}
