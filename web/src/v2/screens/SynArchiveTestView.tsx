import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Dices, LayoutGrid, List, Search, X } from 'lucide-react';
import {
  loadCbydGhIndex, loadCbydGhRoute, loadDrawings,
  type CbydGhIndex, type CbydGhIndexItem, type CbydGhRoute, type DrawingMap,
} from '../../data/cbydGhRepo';
import { catalogSearch } from '../../data/cbydSearch';
import { TOP_15_NAMED_REACTIONS, TOP_15_MAP } from '../../data/top15Reactions';
import { CbydStructure } from '../components/CbydStructure';
import { SynArchiveScheme } from '../components/SynArchiveScheme';
import '../components/synarchive.css';

const filters = {
  all: 'Все', total: 'Тотальные', drug: 'Лекарства', short: '≤10 шагов', long: '25+ шагов',
};
type Filter = keyof typeof filters;
type Layout = 'gallery' | 'list';

const examples = [
  ['Strychnine_2011_MacMillan', 'Strychnine · MacMillan'],
  ['Taxol_1994_Nicolaou', 'Taxol · Nicolaou'],
  ['Morphine_1952_Gates', 'Morphine · Gates'],
  ['Oseltamivir_2006_Corey', 'Oseltamivir · Corey'],
];

interface Props {
  isDark: boolean;
  adaptiveDark: boolean;
  modeSwitch?: React.ReactNode;
  searchRef: React.RefObject<HTMLInputElement>;
}

export const SynArchiveTestView: React.FC<Props> = ({ isDark, adaptiveDark, modeSwitch, searchRef }) => {
  const [index, setIndex] = useState<CbydGhIndex | null>();
  const [targets, setTargets] = useState<DrawingMap>();
  const [query, setQuery] = useState('');
  const [reaction, setReaction] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [layout, setLayout] = useState<Layout>(() =>
    localStorage.getItem('aufstieg_syn_layout') === 'list' ? 'list' : 'gallery',
  );
  const [selected, setSelected] = useState<CbydGhIndexItem | null>(null);
  const [route, setRoute] = useState<CbydGhRoute | null>();
  const [drawings, setDrawings] = useState<DrawingMap>({});
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const lastScroll = useRef(0);
  const [viewport, setViewport] = useState({ width: 1200, height: 800, top: 0 });

  useEffect(() => {
    let live = true;
    loadCbydGhIndex().then((data) => { if (live) setIndex(data); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (layout !== 'gallery' || targets) return;
    let live = true;
    loadDrawings('targets').then((data) => { if (live) setTargets(data); });
    return () => { live = false; };
  }, [layout, targets]);

  useEffect(() => {
    if (!selected) return;
    let live = true;
    Promise.all([loadCbydGhRoute(selected), loadDrawings(selected.sh)]).then(([data, art]) => {
      if (live) {
        setDrawings(art);
        setRoute(data);
      }
    });
    return () => { live = false; };
  }, [selected]);

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const item of index?.items ?? []) {
      for (const id of Object.keys(item.rx)) result[id] = (result[id] ?? 0) + 1;
    }
    return result;
  }, [index]);

  const { focus, matches } = useMemo(() => catalogSearch(query, reaction), [query, reaction]);
  const filtered = useMemo(() => (index?.items ?? []).filter((item) => {
    if (filter === 'drug' && !item.d) return false;
    if (filter === 'total' && item.d) return false;
    if (filter === 'short' && item.s > 10) return false;
    if (filter === 'long' && item.s < 25) return false;
    return matches(item);
  }), [index, filter, matches]);

  useLayoutEffect(() => {
    lastScroll.current = 0;
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [query, reaction, filter, layout]);

  useLayoutEffect(() => {
    const el = scroller.current;
    const boxes = grid.current;
    if (!el || !boxes) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      lastScroll.current = el.scrollTop;
      setViewport({
        width: boxes.clientWidth,
        height: el.clientHeight,
        top: Math.max(0, el.getBoundingClientRect().top - boxes.getBoundingClientRect().top),
      });
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    el.scrollTop = lastScroll.current;
    measure();
    const observer = new ResizeObserver(scroll);
    observer.observe(el);
    observer.observe(boxes);
    el.addEventListener('scroll', scroll, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', scroll);
      cancelAnimationFrame(frame);
    };
  }, [selected, filtered, layout]);

  if (selected) {
    return (
      <SynArchiveScheme
        meta={selected}
        route={route ?? null}
        loading={route === undefined}
        drawings={drawings}
        focus={focus}
        isDark={isDark}
        onBack={() => { setSelected(null); setRoute(undefined); }}
      />
    );
  }

  const gallery = layout === 'gallery';
  const gap = 14;
  const pitch = (gallery ? 222 : 84) + gap;
  const cols = Math.max(1, Math.floor((viewport.width + gap) / ((gallery ? 252 : 360) + gap)));
  const total = Math.ceil(filtered.length / cols);
  const from = Math.max(0, Math.min(total - 1, Math.floor(viewport.top / pitch) - 2));
  const to = Math.min(total, Math.ceil((viewport.top + viewport.height) / pitch) + 3);
  const reset = () => { setQuery(''); setReaction(''); setFilter('all'); };
  const subset = query || reaction || filter !== 'all';
  return (
    <div className="v2-scroll syn-catalog" ref={scroller}>
      <div className="v2-container">
        <header className="v2-page-header">
          <div>
            <div className="syn-tools">
              <h1 className="v2-page-title">Тест</h1>
              {modeSwitch}
            </div>
            <div className="v2-page-subtitle">
              {index === undefined ? 'Загрузка каталога…' : !index ? 'Не удалось загрузить каталог' :
                `Chemistry by Design · ${index.count.toLocaleString('ru-RU')} маршрута · ${index.steps.toLocaleString('ru-RU')} стадий`}
            </div>
          </div>
          <div className="syn-tools">
            <button type="button" className="v2-pill-btn tonal" disabled={!filtered.length}
              onClick={() => setSelected(filtered[Math.floor(Math.random() * filtered.length)])}>
              <Dices size={16} /> Случайный
            </button>
            <div className="v2-segmented">
              {(['gallery', 'list'] as const).map((value) => (
                <button key={value} type="button" aria-label={value === 'gallery' ? 'Сетка' : 'Список'}
                  className={`v2-seg-item ${value === layout ? 'active' : ''}`}
                  onClick={() => { setLayout(value); localStorage.setItem('aufstieg_syn_layout', value); }}>
                  {value === 'gallery' ? <LayoutGrid size={15} /> : <List size={15} />}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="syn-filters">
          <div className="syn-tools">
            <label className="syn-query">
              <Search size={16} />
              <input ref={searchRef} aria-label="Поиск по каталогу" placeholder="Реакция, молекула, автор, год или DOI"
                value={query} onChange={(e) => setQuery(e.target.value)} />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="Очистить"><X size={16} /></button>}
            </label>
            <select className="syn-select" aria-label="Именные реакции ВсОШ" value={reaction}
              onChange={(e) => setReaction(e.target.value)}>
              <option value="">Именные реакции · Топ-15 ВсОШ</option>
              {TOP_15_NAMED_REACTIONS.map((r, i) => (
                <option key={r.id} value={r.id}>{i + 1}. {r.ru} · {counts[r.id] ?? 0}</option>
              ))}
            </select>
          </div>
          <div className="syn-tools">
            {(Object.keys(filters) as Filter[]).map((id) => (
              <button key={id} type="button" className={`v2-chip ${filter === id ? 'active' : ''}`}
                onClick={() => setFilter(id)}>{filters[id]}</button>
            ))}
            {subset && <button type="button" className="syn-reset" onClick={reset}>Сбросить</button>}
            <span className="syn-count" aria-live="polite">Найдено {filtered.length.toLocaleString('ru-RU')}</span>
          </div>
          {focus.length > 0 ? (
            <div className="syn-help">
              {focus.map((id) => TOP_15_MAP[id].ru).join(' · ')}. Числа в списке показывают количество маршрутов CbyD.
              Знак ≈ означает совпадение по структуре и условиям.
            </div>
          ) : !subset && index && (
            <div className="syn-tools syn-examples">
              {examples.map(([id, name]) => (
                <button key={id} type="button" onClick={() => setSelected(index.items.find((i) => i.id === id) ?? null)}>{name}</button>
              ))}
            </div>
          )}
        </div>

        <div ref={grid} className="syn-grid" style={{
          paddingTop: from * pitch, paddingBottom: (total - to) * pitch,
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap,
        }}>
          {filtered.slice(from * cols, to * cols).map((item) => {
            const tags = (focus.length ? focus : Object.keys(item.rx)).filter((id) => item.rx[id])
              .map((id) => `${TOP_15_MAP[id].short} · ${item.rx[id].join(', ')}`).join('   /   ');
            return (
              <button key={item.id} type="button" className={`syn-card ${gallery ? '' : 'is-list'}`} onClick={() => setSelected(item)}>
                {gallery && (
                  <div className={`syn-card-plate ${isDark && adaptiveDark ? 'dark-adapt' : ''}`}>
                    {targets ? <CbydStructure drawing={targets[item.t]} label={item.n} scale={1.3} /> : '…'}
                  </div>
                )}
                <div className="syn-card-text">
                  <strong>{item.n}</strong>
                  <span>{[item.a, item.y, item.d].filter(Boolean).join(' · ') || item.c}</span>
                  {tags && <span className="syn-tags" title={tags} aria-label={`Реакции и номера шагов: ${tags}`}>{tags}</span>}
                </div>
                <span className="syn-size" title="Количество шагов">{item.s}</span>
              </button>
            );
          })}
        </div>
        {index && !filtered.length && <div className="v2-empty">Ничего не найдено</div>}
      </div>
    </div>
  );
};
