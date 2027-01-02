import { CustomSelect } from '../components/CustomSelect';
import { track } from '../../data/traffic';
import { useYears, YearProgress, EmptyResults, Score, Filters } from './archiveProgress';
import { group } from './archivePapers';
import { Mark, useGroups, type Material } from './archiveVariants';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Maximize2, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { countryFlags } from './countryFlags';
import { documentsFor, yearsFor } from './olympiadDocuments';
import './countryArchive.css';

type Props = { code: string; name: string; onBack: () => void };

export function CountryArchive({ code, name, onBack }: Props) {
  const { options, year, setYear, suffix } = useYears(code, yearsFor(code));
  const { visible, pending, failed } = useGroups(code, year, year ? [group(documentsFor(code, year))] : []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement && !(event.target instanceof HTMLSelectElement)) onBack();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onBack]);

  return <div className="v2-scroll">
    <div className="v2-container oa-detail">
      <div className="oa-detail-top">
        <button type="button" className="v2-btn" onClick={onBack}>
          <ArrowLeft size={16}/> К списку стран
        </button>
        <header>
          <img className="oa-flag" src={countryFlags[code]} alt="" width={36} height={27}/>
          <h1 className="v2-page-title">{name} <Score code={code}/></h1>
          {!!year && <label>Год
            <CustomSelect
              ariaLabel="Год"
              value={year}
              onChange={(val) => setYear(Number(val))}
              options={options.map((y) => ({
                value: y,
                label: `${['cn','vn'].includes(code) && y !== 1988 ? (y - 1) + '/' + y : y}${suffix(y)}`,
              }))}
            />
          </label>}
          {!!year && <YearProgress code={code} year={year}/>}
        </header>
        <Filters/>
      </div>
      {failed ? <p role="alert">Не удалось определить варианты. Обновите страницу.</p> :
        pending && year ? <p role="status">Подбираем варианты…</p> : visible.length ?
        <MaterialViewer key={year} name={name} code={code} year={year} docs={visible[0].papers} /> : <EmptyResults/>}
    </div>
  </div>;
}

type ReaderProps = {
  code: string;
  year: number;
  name: string;
  docs: Material[];
};

export function MaterialViewer({ name, code, year, docs }: ReaderProps) {
  const [collapsed, setCollapsed] = useState(false);
  const toggleLabel = collapsed ? 'Раскрыть материалы' : 'Свернуть материалы';
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const [choice, setChoice] = useState('');
  const selected = Math.max(0, docs.findIndex(d => d.url === choice));
  const [alternate, setAlternate] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const current = docs[selected];
  const lastOpen = useRef('');
  useEffect(()=>{
    if (lastOpen.current === current.url) return;
    lastOpen.current = current.url;
    const type = /^(Задания|Подготовительные)/.test(current.kind) ? 'q'
      : /^(Решения|Ответы|Критерии)/.test(current.kind) ? 's' : 'a';
    track('archive',code+':'+year+':'+type);
  },[code,year,current.url,current.kind]);
  const pdf = /\.pdf($|#)/i.test(current.url);
  const useOnlineViewer = pdf && (alternate !== (navigator.pdfViewerEnabled === false));
  const src = useOnlineViewer
    ? 'https://docs.google.com/gview?embedded=1&url=' + encodeURIComponent(current.url.split('#')[0])
    : current.url + (pdf ? (current.url.includes('#') ? '&' : '#') + 'view=FitH' : '');
  const title = (d: typeof current) => {
    const duplicate = docs.some(other => other !== d && other.kind === d.kind && other.label === d.label);
    return duplicate ? d.label + ' · ' + d.url.split('/').pop() : d.label;
  };
  return (
    <div className="oa-study" data-collapsed={collapsed}>
      <aside>
        <div className="oa-materials-head">
          <h2>Материалы · {docs.length}</h2>
          <button type="button" aria-label={toggleLabel} title={toggleLabel}
            aria-expanded={!collapsed} aria-controls="oa-papers"
            onClick={() => setCollapsed(value => !value)}>
            <ToggleIcon size={18} aria-hidden="true"/>
          </button>
        </div>
        <div className="oa-papers" id="oa-papers">
          {docs.map((d,i) => <button key={d.url} type="button" aria-pressed={i === selected}
            onClick={() => setChoice(d.url)}>
            <span><strong>{d.done && <span className="oa-tick" aria-label="Решено">✓ </span>}{d.kind}</strong>{title(d)}</span>
            <ChevronRight size={16}/>
          </button>)}
        </div>
        <CustomSelect
          className="oa-mobile-doc"
          ariaLabel="Материал"
          value={selected}
          onChange={(val) => setChoice(docs[Number(val)].url)}
          options={docs.map((d, i) => ({
            value: i,
            label: `${d.done ? '✓ ' : ''}${d.kind}${title(d) ? ' · ' + title(d) : ''}`,
          }))}
        />
        {!docs.some(d => /решени|ответ|критери/i.test(d.kind)) &&
          <small>Отдельных решений для этой подборки в архиве нет.</small>}
      </aside>
      <div className="oa-reader" ref={frame}>
        <div className="oa-reader-bar">
          <strong aria-live="polite">{current.kind} {title(current) && '· ' + title(current)}</strong>
          <Mark code={code} current={current}/>
          {pdf && <button type="button" onClick={() => setAlternate(v => !v)}>
            {useOnlineViewer ? 'Просмотр в браузере' : 'Через Google Docs'}
          </button>}
          {document.fullscreenEnabled && <button type="button" aria-label="Переключить полный экран"
            onClick={() => { if (document.fullscreenElement) void document.exitFullscreen();
              else void frame.current?.requestFullscreen(); }}><Maximize2 size={16}/></button>}
        </div>
        <iframe key={src} src={src} referrerPolicy="no-referrer"
          sandbox={code === 'bd' ? '' : undefined}
          title={[name, year, current.kind, title(current)].join(' · ')} />
      </div>
    </div>
  );
}
