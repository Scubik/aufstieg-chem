import { useYears, YearProgress, EmptyResults, Score, Filters } from './archiveProgress';
import { competitionGroups, type Entry } from './archivePapers';
import { useGroups } from './archiveVariants';
import React, { useEffect, useState } from 'react';
import { CustomSelect } from '../components/CustomSelect';
import { ArrowLeft } from 'lucide-react';
import { MaterialViewer } from './CountryArchive';
import { season, type Competition } from './competitions';

type Index = Record<number, Entry[]>;

export function CompetitionArchive({ event, onBack }: { event: Competition; onBack: () => void }) {
  const { code, name, years } = event;
  const { year, setYear, options, suffix } = useYears(code, years);
  const [area, setArea] = useState('');
  const [grade, setGrade] = useState(11);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ file: string; index: Index | null }>();
  const file = !year ? '' : code === 'mun' ? code + '-' + year : code;

  useEffect(() => {
    if (!file) return;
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
  const { visible, pending, failed } = useGroups(code, year, competitionGroups(rows));
  const areas = [...new Set(visible.map(g => g.region).filter(Boolean))];
  const region = areas.includes(area) ? area : (areas[0] || '');
  const local = visible.filter(g => g.region === region);
  const grades = local.map(g => g.grade).filter(Boolean);
  const selected = local.find(g => g.grade === grade) || local[0];
  const currentGrade = selected?.grade;
  const docs = selected?.papers || [];

  return <div className="v2-scroll">
    <div className="v2-container oa-detail oa-event">
      <div className="oa-detail-top">
        <button type="button" className="v2-btn" onClick={onBack}>
          <ArrowLeft size={16}/> Вернуться в архив
        </button>
        <h1 className="v2-page-title">{name} <Score code={code}/></h1>
        <Filters/>
      </div>
      {!!year && <div className="oa-selectors">
        <label>Год
          <CustomSelect
            ariaLabel="Год"
            value={year}
            onChange={(val) => setYear(Number(val))}
            options={options.map((y) => ({ value: y, label: `${season(event, y)}${suffix(y)}` }))}
          />
        </label>
        <YearProgress code={code} year={year}/>
        {!!areas.length && <label>Регион
          <CustomSelect
            ariaLabel="Регион"
            value={region}
            onChange={(val) => setArea(val)}
            options={areas.map((a) => ({ value: a, label: a }))}
          />
        </label>}
        {!!grades.length && currentGrade !== undefined && <label>Класс
          <CustomSelect
            ariaLabel="Класс"
            value={currentGrade}
            onChange={(val) => setGrade(Number(val))}
            options={grades.map((g) => ({ value: g, label: String(g) }))}
          />
        </label>}
      </div>}
      {!year ? <EmptyResults/> : loading || (pending && !!result?.index) ? <p role="status">Загружаем список материалов…</p> :
        failed ? <p role="alert">Не удалось определить варианты. Обновите страницу.</p> :
        result?.index && !docs.length ? <EmptyResults/> : docs.length ?
        <MaterialViewer key={[year, region, currentGrade].join(':')} name={name} code={code} year={year} docs={docs} /> :
        <p role="alert">Не удалось загрузить список материалов. <button className="v2-btn" type="button"
          onClick={() => setRetry(n => n+1)}>Повторить</button></p>}
    </div>
  </div>;
}
