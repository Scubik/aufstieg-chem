import React, { useMemo, useRef, useState } from 'react'
import { ArrowUp, BookOpen, ChartColumn, ChevronRight, TestTubes } from 'lucide-react'
import { labels, normal, stages, type Stage } from './reagents'
import { useLab, type Entry, type Practical } from './variants'
import { caption, season } from './Paper'
import {
  breakdown, buildIndex, categories, categoryKeys, matches, noFilters, normalFormula, rankItems,
  type Category, type Filters,
} from './statistics'
import './labStats.css'

const descriptions = {
  substance: 'Упоминания в условиях, решениях и критериях, включая продукты реакций.',
  equation: 'Уравнения из условий, решений и критериев. Повторы в одной работе считаем один раз.',
  sample: 'Неизвестные пробы в тренажёрах по качественному анализу. Смесь считается одной пробой.',
  titrant: 'Растворы в бюретке в тренажёрах по титрованию. Объединяем разные концентрации одного вещества.',
  indicator: 'Способы определения конца титрования в тренажёрах, включая самоиндикацию.',
}
const levels = Object.keys(stages) as Stage[]
const percent = (part: number, total: number) => (100 * part / total).toLocaleString('ru', { maximumFractionDigits: 1 }) + '%'
const unique = <T,>(values: T[]) => [...new Set(values)]
const plural = (n: number, one: string, few: string, many: string) =>
  n + ' ' + (n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many)
type Props = { hidden: boolean; paper: (d: Entry[]) => void; start: (task: Practical) => void }

export function LabStats({ hidden, paper, start }: Props) {
  const archive = useLab()
  const index = useMemo(() => buildIndex(archive), [archive])
  const [category, choose] = useState<Category>('substance')
  const [filters, setFilters] = useState(noFilters)
  const [query, search] = useState('')
  const [selectedId, select] = useState('')
  const [limit, setLimit] = useState(15)
  const [seasonId, pickSeason] = useState('')
  const [visible, show] = useState(5)
  const detail = useRef<HTMLElement>(null)
  const rank = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const source = index[category]
  const records = useMemo(() => source.filter(row => matches(row.files[0], filters)), [source, filters])
  const ranking = useMemo(() => rankItems(records), [records])
  const terms = normal(query).split('+').filter(Boolean)
  const items = ranking.filter(item => terms.every(term => item.search.includes(term)))
  const selected = items.find(item => item.id === selectedId) || items[0]
  const isArchive = category === 'substance' || category === 'equation'
  const unit = isArchive ? 'работ' : 'тренажёров'
  if (hidden) return null

  function focusYear(year: string) {
    pickSeason(year)
    show(5)
  }
  function changeQuery(value: string) {
    search(value)
    select('')
    setLimit(15)
    focusYear('')
  }
  function reset() {
    setFilters(noFilters)
    changeQuery('')
  }
  function filter(field: keyof Filters, value: string) {
    setFilters({ ...filters, [field]: value })
    select('')
    setLimit(15)
    focusYear('')
  }
  function inspect(id: string, button: HTMLButtonElement) {
    select(id)
    trigger.current = button
    focusYear('')
    requestAnimationFrame(() => {
      detail.current?.focus({ preventScroll: true })
      detail.current?.scrollIntoView({ block: 'nearest' })
    })
  }
  const years = unique(source.map(x => x.files[0].year).concat(filters.year).filter(Boolean)).sort().reverse()
  const grades = unique(source.flatMap(x => x.files[0].grades).concat(+filters.grade).filter(Boolean)).sort((a, b) => a - b)
  const groups = levels.filter(s => source.some(x => x.files[0].stage === s))
  const coverage = archive.volumes.filter(([d]) => matches(d, filters)).length
  const chart = selected ? breakdown(records, selected.rows) : []
  const links = selected?.rows.filter(({ files: [d] }) => !seasonId || d.year === seasonId)
    .sort((a, b) => Number(b.files[0].year) - Number(a.files[0].year)) || []
  const name = selected && labels[normalFormula(selected.id)]
  const title = category === 'equation' ? 'Уравнение или формула' :
    category === 'indicator' ? 'Название индикатора' : 'Название или формула'
  const dirty = Boolean(filters.stage || filters.year || filters.grade || query)
  return <section className="lab-insights" aria-label="Статистика экспериментального тура">
    <div className="lab-between">
      <h2>Что встречается на туре</h2>
      <small>{plural(archive.volumes.length, 'работа', 'работы', 'работ')} · {plural(archive.years.length, 'сезон', 'сезона', 'сезонов')}</small>
    </div>
    <div className="lab-actions ls-topics" role="group" aria-label="Что сравнить">
      {categoryKeys.map(key => <button key={key} aria-pressed={category === key} onClick={() => {
        if (key !== category) { choose(key); changeQuery('') }
      }}>{categories[key]}</button>)}
    </div>
    <div className="ls-filters">
      <input type="search" aria-label="Поиск по рейтингу" placeholder={title} value={query} onChange={e => changeQuery(e.target.value)} />
      <select aria-label="Этап" value={filters.stage} onChange={e => filter('stage', e.target.value)}>
        <option value="">Все этапы</option>
        {levels.filter(s => groups.includes(s) || s === filters.stage).map(s => <option key={s} value={s}>{stages[s]}</option>)}
      </select>
      <select aria-label="Класс" value={filters.grade} onChange={e => filter('grade', e.target.value)}>
        <option value="">Все классы</option>
        {grades.map(g => <option key={g} value={g}>{g} класс</option>)}
      </select>
      <select aria-label="Сезон" value={filters.year} onChange={e => filter('year', e.target.value)}>
        <option value="">Все сезоны</option>
        {years.map(y => <option key={y} value={y}>{season(y)}</option>)}
      </select>
      {dirty && <button className="lab-plain" onClick={reset}>Сбросить</button>}
    </div>
    <p className="ls-context">{descriptions[category]} {isArchive ?
      <>Доли считаем по работам с распознанными данными ({records.length} из {coverage}). Распознавание может быть неполным.</> :
      <>В выборке {plural(records.length, 'тренажёр', 'тренажёра', 'тренажёров')} по материалам ВсОШ. Авторские варианты исключены.</>}</p>
    {!selected ? <div className="lab-empty" role="status">По этим параметрам ничего не найдено. <button className="lab-plain" onClick={reset}>Сбросить фильтры</button></div> :
      <div className="ls-columns">
        <section className="lab-panel ls-rank" ref={rank}>
          <div className="lab-between"><h3>По частоте</h3><small>Показано {Math.min(limit, items.length)} из {items.length}</small></div>
          <div className="ls-key">
            {levels.filter(s => !filters.stage || filters.stage === s).map(s => <span key={s}><i data-stage={s} />{stages[s]}</span>)}
          </div>
          <div className="ls-bars" data-long={category === 'equation'}>
            {items.slice(0, limit).map(item => <button key={item.id} aria-pressed={item === selected}
              aria-controls="ls-detail" onClick={e => inspect(item.id, e.currentTarget)}
              title={levels.map(s => stages[s] + ' · ' + item.counts[s]).join(' / ')}>
              <span className="ls-row-label">{item.label}</span>
              <span className="ls-track" aria-hidden="true">
                {levels.map(s => <i key={s} data-stage={s} style={{ width: 100 * item.counts[s] / items[0].rows.length + '%' }} />)}
              </span>
              <b>{item.rows.length}</b><span>{percent(item.rows.length, records.length)}</span>
            </button>)}
          </div>
          {items.length > limit && <button className="lab-plain" onClick={() => setLimit(limit + 15)}>Показать ещё · {items.length - limit}</button>}
        </section>

        <aside className="lab-panel ls-detail" id="ls-detail" tabIndex={-1} ref={detail} aria-label="Подробности по выбранной позиции">
          <div className="lab-between">
            <span className="lab-over"><ChartColumn size={15} />{isArchive ? 'Работы' : 'Тренажёры'} · {selected.rows.length} из {records.length} · {percent(selected.rows.length, records.length)}</span>
            <button className="lab-plain ls-up" onClick={() => {
              const target = trigger.current?.isConnected ? trigger.current : rank.current?.querySelector('button[aria-pressed=true]')
              if (target instanceof HTMLElement) { target.focus(); target.scrollIntoView({ block: 'center' }) }
            }}><ArrowUp size={14} />К рейтингу</button>
          </div>
          <div aria-live="polite">
            <h3>{selected.label}</h3>
            {name && name !== selected.label && <small>{name}</small>}
          </div>
          {chart.length > 1 && <div>
            <small>Доля {unit} по сезонам</small>
            <div className="ls-years" role="group" aria-label="Выбрать сезон для списка работ">
              {chart.map(({ year, count, total }) => {
                const label = season(year) + ' · ' + count + ' из ' + total + ' · ' + percent(count, total)
                return <button key={year} aria-label={label} title={label} aria-pressed={seasonId === year}
                  disabled={!count} onClick={() => focusYear(year === seasonId ? '' : year)}>
                  <span><i style={{ height: 100 * count / total + '%' }} /></span>
                  <b>{year.slice(-2)}</b>
                </button>
              })}
            </div>
            <small className="ls-note">{seasonId ? 'Сезон ' + season(seasonId) + ' · ' + links.length + ' из ' + chart.find(s => s.year === seasonId)?.total :
              'Выберите сезон на графике. Под столбцом указан год окончания сезона.'}</small>
          </div>}
          <div className="lab-between">
            <h3>{isArchive ? 'Где встречалось' : 'Перейти к опыту'} · {links.length}</h3>
            {seasonId && <button className="lab-plain" onClick={() => focusYear('')}>Все сезоны</button>}
          </div>
          <div className="ls-links">
            {links.slice(0, visible).map(({ files, task }) => {
              const d = files[0]
              return <button key={task?.id || d.key} onClick={() => task ? start(task) : paper(files)}>
                {task ? <TestTubes size={17} /> : <BookOpen size={17} />}
                <span>{task?.title || caption(d)}<small>{task && caption(d) + ' · '}{stages[d.stage as Stage]} этап</small></span>
                <ChevronRight size={16} />
              </button>
            })}
          </div>
          {links.length > visible && <button className="lab-plain" onClick={() => show(visible + 10)}>Показать ещё · {links.length - visible}</button>}
        </aside>
      </div>}
  </section>
}
