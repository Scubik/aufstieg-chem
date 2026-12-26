import { useProgress, YearProgress } from './archiveProgress';
import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { MaterialViewer } from './CountryArchive';
import { season, type Competition } from './competitions';

// A document may cover several grades. An empty list means it is shared.
type Entry = [grades: number[], region: string, kind: string, round: string, url: string];
type Index = Record<number, Entry[]>;

export function CompetitionArchive({ event, onBack }: { event: Competition; onBack: () => void }) {
  const { suffix } = useProgress();
  const { code, name, years } = event;
  const [year, setYear] = useState(years[0]);
  const [area, setArea] = useState('');
  const [grade, setGrade] = useState(11);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ file: string; index: Index | null }>();
  const file = code === 'mun' ? code + '-' + year : code;

  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    fetch(import.meta.env.BASE_URL + 'data/olympiads/' + file + '.json', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('archive');
        return response.json();
      })
      .then(index => { if (!controller.signal.aborted) setResult({ file, index }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ file, index: null }); });
    return () => controller.abort();
  }, [file, retry]);

  useEffect(() => {
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement && !(e.target instanceof HTMLSelectElement)) onBack();
    };
    document.addEventListener('keydown', exit);
    return () => document.removeEventListener('keydown', exit);
  }, [onBack]);

  const loading = result?.file !== file;
  const rows = (!loading && result?.index?.[year]) || [];
  const areas = [...new Set(rows.map(r => r[1]).filter(Boolean))];
  const region = areas.includes(area) ? area : (areas[0] || '');
  const local = rows.filter(r => !r[1] || r[1] === region);
  const grades = [...new Set(local.flatMap(r => r[0]))].sort((a,b) => b-a);
  const currentGrade = grades.includes(grade) ? grade : grades[0];
  const docs = local.filter(r => !r[0].length || r[0].includes(currentGrade))
    .map(([, , kind, round, url]) => ({ kind, label: round, url }));

  return <div className="v2-scroll">
    <div className="v2-container oa-detail oa-event">
      <button type="button" className="v2-btn" onClick={onBack}>
        <ArrowLeft size={16}/> Вернуться в архив
      </button>
      <h1 className="v2-page-title">{name}</h1>
      <div className="oa-selectors">
        <label>Год
          <select aria-label="Год" value={year} onChange={e => setYear(Number(e.target.value))}>
            {years.map(y => <option key={y} value={y}>{season(event,y)}{suffix(y)}</option>)}
          </select>
        </label>
        <YearProgress year={year}/>
        {!!areas.length && <label>Регион
          <select aria-label="Регион" value={region} onChange={e => setArea(e.target.value)}>
            {areas.map(a => <option key={a}>{a}</option>)}
          </select>
        </label>}
        {!!grades.length && <label>Класс
          <select aria-label="Класс" value={currentGrade} onChange={e => setGrade(Number(e.target.value))}>
            {grades.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>}
      </div>
      {loading ? <p role="status">Загружаем список материалов…</p> : docs.length ?
        <MaterialViewer key={[year, region, currentGrade].join(':')} name={name} code={code} year={year} docs={docs} /> :
        <p role="alert">Не удалось загрузить список материалов. <button className="v2-btn" type="button"
          onClick={() => setRetry(n => n+1)}>Повторить</button></p>}
    </div>
  </div>;
}
