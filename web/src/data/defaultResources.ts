import { libraryBooks } from './libraryBooks';
import type { ResourceItem } from '../types/models';

export const SUBJECT_PRESETS = [
  'Органика',
  'Неорганика',
  'Физхимия',
  'Аналитика',
  'Общее',
  'Биохимия',
  'Школьный курс',
] as const;

export const FORMAT_PRESETS = [
  'Задачи',
  'Конспекты',
  'Учебники',
  'Справочники',
  'Сайты',
  'Видео',
] as const;

export function parseResourceCategory(category: string): { subject: string; format: string } {
  const trimmed = category.trim();
  const sep = trimmed.includes('·') ? '·' : trimmed.includes('/') ? '/' : null;
  if (sep) {
    const parts = trimmed.split(sep).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { subject: parts[0], format: parts[1] };
    }
  }
  if ((SUBJECT_PRESETS as readonly string[]).includes(trimmed)) {
    return { subject: trimmed, format: 'Сайты' };
  }
  return { subject: 'Общее', format: trimmed || 'Другое' };
}

export function formatResourceCategory(subject: string, format: string): string {
  const s = subject.trim() || 'Общее';
  const f = format.trim() || 'Другое';
  return `${s} · ${f}`;
}

export const DEFAULT_RESOURCES: ResourceItem[] = [
  ...libraryBooks,
  {
    id: 'builtin-organic-1',
    title: 'Organic Chemistry Highlights (Douglass F. Taber)',
    description:
      'Еженедельные обзоры новых тоталсинтезов и синтетических методов на Organic Chemistry Portal от проф. Дугласа Табера: построение связей C–C, циклов и асимметрический синтез.',
    url: 'https://www.organic-chemistry.org/Highlights/',
    category: 'Органика · Сайты',
    order: 10,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-2',
    title: 'Nessa Carson — каталог ресурсов по органике',
    description:
      'Кураторская подборка онлайн-материалов по органической химии (SuperScienceGrl): конспекты университетских курсов, задачники, таблицы pKa и тренажёры.',
    url: 'https://supersciencegrl.co.uk/learning',
    category: 'Органика · Сайты',
    order: 20,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-3',
    title: 'Задачи группы Эда Андерсона (Оксфорд)',
    description:
      'Семинарские подборки задач по органическому синтезу и механизмам реакций научной группы проф. Эда Андерсона (University of Oxford) с разборами.',
    url: 'https://www.edandersonchem.org/problems',
    category: 'Органика · Задачи',
    order: 30,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-4',
    title: 'Задачи «Denksport» группы Тани Гайх (Констанц)',
    description:
      'Подборки задач «Denksport» по механизмам и полному синтезу природных соединений с групповых семинаров проф. Тани Гайх (Universität Konstanz).',
    url: 'https://www.chemie.uni-konstanz.de/gaich/group-seminar-teaching/problem-sets-denksport/',
    category: 'Органика · Задачи',
    order: 40,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-5',
    title: 'Dave Evans Problem Set Generator',
    description:
      'Интерактивный генератор задач по органической химии (механизмы, стереохимия, синтез) на основе коллекции Дэвида Эванса на OrganicChemistryData.org.',
    url: 'https://organicchemistrydata.org/evans/',
    category: 'Органика · Задачи',
    order: 50,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-6',
    title: 'Конспекты Chem 206 — Дэвид Эванс (Гарвард)',
    description:
      'Полный PDF-конспект курса Advanced Organic Chemistry (Chem 206, Harvard) проф. Дэвида Эванса: орбитальные взаимодействия, стереоэлектронные эффекты и механизмы.',
    url: 'https://supersciencegrl.co.uk/media/Evans_Chem206-compressed.pdf',
    category: 'Органика · Конспекты',
    order: 60,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-7',
    title: 'Задачи по механизмам (Университет Нагоя)',
    description:
      'Архив задач по механизмам органических реакций и синтезу природных соединений от лаборатории химии природных соединений Университета Нагоя (Фукуяма / Ёкосима).',
    url: 'https://www.ps.nagoya-u.ac.jp/lab_pages/natural_products/problem-e.html',
    category: 'Органика · Задачи',
    order: 70,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-8',
    title: 'Конспекты Chem 115 — Эндрю Майерс (Гарвард)',
    description:
      'Раздаточные материалы гарвардского курса Chem 115 («Synthesis of Complex Molecules») проф. Эндрю Майерса: окисление, восстановление, кросс-сочетания и асимметрический синтез.',
    url: 'https://myers.faculty.chemistry.harvard.edu/pages/chem-115-handouts',
    category: 'Органика · Конспекты',
    order: 80,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'builtin-organic-9',
    title: 'Synthesis Workshop',
    description:
      'Видеоразборы современных тоталсинтезов, мини-курсы по органической химии и сопутствующие подборки задач (problem sets) в PDF от Мэттью Хорвица.',
    url: 'https://synthesis-workshop.com/',
    category: 'Органика · Видео',
    order: 90,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
];
