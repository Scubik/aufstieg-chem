import { extra } from './extraCountries';
import { files } from './olympiadFiles';

const languages: Record<string, string> = {
  RU: 'рус.', EN: 'англ.', KZ: 'каз.', FR: 'фр.', DE: 'нем.', EE: 'эст.', HU: 'венг.',
  NL: 'нидерл.', IT: 'итал.', HI: 'хинди', JA: 'яп.', UA: 'укр.', FL: 'флам.',
};

const VIETNAM_TRANSLATIONS: Record<number, { kind: string; label: string; url: string }> = {
  2026: { kind: 'Перевод (RU)', label: 'День 2 · русский перевод', url: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2026_Day2_RU.pdf' },
  2025: { kind: 'Перевод (RU)', label: 'День 2 · русский перевод', url: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2025_Day2_RU.pdf' },
  2024: { kind: 'Перевод (RU)', label: 'День 2 · русский перевод', url: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2024_Day2_RU.pdf' },
  2023: { kind: 'Перевод (RU)', label: 'Русский перевод', url: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2023_RU.pdf' },
  2022: { kind: 'Перевод (RU)', label: 'Русский перевод', url: './data/olympiads/translations/vietnam/Chemistry_Olympiad_Vietnam_2022_RU.pdf' },
};

export function yearsFor(code: string) {
  const base = extra[code]
    ? Object.keys(extra[code]).map(Number)
    : Array.from(new Set(Object.values(files[code]).flat()));
  if (code === 'vn') {
    for (const y of Object.keys(VIETNAM_TRANSLATIONS).map(Number)) {
      if (!base.includes(y)) base.push(y);
    }
  }
  return base.sort((a,b) => b - a);
}

function describe(code: string, path: string, year: number) {
  const file = path.split('/').pop()!.replace(/\.pdf$/i, '');
  if (code === 'bd') return ['Задания', 'Банк заданий'];
  if (code === 'id') return [year === 2025 ? 'Задания и ответы' : 'Задания', 'OSN'];
  if (code === 'uz') return ['Задания', 'Районный этап · 11 класс'];
  const sheet = /sheet|answer_booklet|_S$|instruction/i.test(file);
  const both = /question_solution|with_answers|_qa_|exams_and_solutions|angabe.*(los|lsg)|theorie-m-los/i.test(file);
  const answer = /solution|answers?|mark.scheme|rubric|loesung|losung|antwort|gpv$/i.test(file)
    || (code === 'jp' && /_A$/.test(file));
  const kind = sheet ? 'Бланки и инструкции' : both ? 'Задания и ответы' : answer ? 'Решения' : 'Задания';
  const labels: string[] = [];
  if (code === 'cn' && year === 1988) labels.push('Сборник 1988–2013');
  if (code === 'lv' && year === 2017 && file.includes('collection')) labels.push('Сборник 2017–2020');
  if (code === 'be' && file.includes('_2015')) labels.push('Сборник 2008–2015');
  const grade = file.match(/(?:^|_)k(\d{1,4})/i)?.[1];
  if (grade) labels.push((grade.length === 4 ? +grade.slice(0,2) + '–' + +grade.slice(2) : +grade) + ' кл.');
  const round = file.match(/(?:round_?|_R)(\d)(?:_(\d))?/i);
  if (round) labels.push('Тур ' + round[1] + (round[2] ? ' · часть ' + round[2] : ''));
  const day = file.match(/day(\d)/i);
  if (day) labels.push('День ' + day[1]);
  const stage = file.match(/(?:^|_)(national|nation|regional|region|school|district|local|semi|final|selection|select|qualify|home|initial|zonal|inter)(\d?)(?:_|$)/i);
  if (stage) {
    const names: Record<string,string> = {
      national:'Национальный', nation:'Национальный', regional:'Региональный', region:'Региональный',
      school:'Школьный', district:'Районный', local:'Местный', semi:'Полуфинал', final:'Финал',
      selection:'Отбор', select:'Отбор', qualify:'Отбор', initial:'Предварительный',
      home:'Домашний', zonal:'Зональный', inter:'Межшкольный',
    };
    labels.push(names[stage[1].toLowerCase()] + (stage[2] ? ' ' + stage[2] : ''));
  }
  const part = file.match(/part_?([IVX]+|\d+)/i);
  if (part) labels.push('Часть ' + part[1]);
  if (/theor/i.test(file)) labels.push('Теория');
  if (/expt|experiment|practical/i.test(file)) labels.push('Практика');
  if (/prepare/i.test(file)) labels.push('Подготовка');
  if (/commentary/i.test(file)) labels.push('Комментарий');
  if (/errata/i.test(file)) labels.push('Исправления');
  if (['sk','cz','it'].includes(code)) {
    const cat = file.match(/(?:^|_)([A-F]{1,3})(?:_|$)/);
    if (cat) labels.push('Категория ' + cat[1]);
  }
  const lang = file.split('_').map(s => languages[s.toUpperCase()]).find(Boolean);
  if (lang) labels.push(lang);
  return [kind, labels.length ? labels.join(' · ') : file.replace(/_/g,' ')];
}

export function documentsFor(code: string, year: number) {
  const docs = extra[code]
    ? [...(extra[code][year] || [])]
    : Object.entries(files[code]).filter(([,years]) => years.includes(year)).map(([pattern]) => {
        const path = pattern.replace(/@/g, String(year));
        const url = path.startsWith('https://') ? path : path.startsWith('~')
          ? 'https://www.chemistry-olympiad.com/resources/chemistry/' + path.slice(1)
          : 'https://file.chemistry-olympiad.com/' + path;
        const [kind, label] = describe(code, path, year);
        return { kind, label, url };
      });
  if (code === 'vn' && VIETNAM_TRANSLATIONS[year]) {
    docs.unshift(VIETNAM_TRANSLATIONS[year]);
  }
  return docs;
}
