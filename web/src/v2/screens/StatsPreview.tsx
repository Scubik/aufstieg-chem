import React, { useState } from 'react';
import {
  ArrowLeft, ArrowRight, Atom, CalendarDays, ChartNoAxesColumn, Check,
  ChevronDown, Dna, FlaskConical, GraduationCap, LockKeyhole, Network, Trophy,
} from 'lucide-react';
import { supportPlans } from '../../data/membership';
import { PT_CELLS } from './VsoshSectionsStatsPanel';
import './statsPreview.css';

// Only aggregate coverage is public here. The preview never fetches a report.
const sections = [
  {
    id: 'organic', name: 'Органика', icon: FlaskConical, scope: '176 именных реакций',
    title: 'Топ-15 именных реакций', metric: '119 задач · 618 стадий',
    question: 'Где встречалась реакция Виттига?',
    description: 'Найдите реакцию по названию и посмотрите, в каких задачах она встречалась. В отчёте видно, где её назвали прямо, а где нужно было распознать по условиям.',
    features: ['Сезон, этап, класс, номер задачи и стадия', 'Рейтинг по числу задач или стадий', 'Комментарии и ссылки на механизмы реакций'],
  },
  {
    id: 'inorganic', name: 'Неорганика', icon: Atom, scope: '84 элемента',
    title: 'Топ-15 элементов', metric: '266 задач · 84 элемента',
    question: 'Какие элементы чаще загадывают?',
    description: 'В полном отчёте нажмите на Fe в таблице Менделеева. Откроется список задач, где нужно было определить железо или разобраться в его соединениях.',
    features: ['Топ-15 элементов по классам и этапам', 'Доля элемента в каждой задаче', 'Сезон, номер задачи и страницы решения'],
  },
  {
    id: 'physical', name: 'Физхимия', icon: ChartNoAxesColumn, scope: '21 тема',
    title: 'Топ-15 тем физхимии', metric: '173 задачи · 21 тема',
    question: 'Что повторить к региональному этапу?',
    description: 'Сравните кинетику, термодинамику и электрохимию в своём классе. Узнайте, сколько задач включали каждую тему и какую долю решения она занимала.',
    features: ['Рейтинг по частоте и доле в задачах', 'Кристаллохимия, спектроскопия и другие темы', 'Сезон, номер задачи и страницы решения'],
  },
  {
    id: 'biochemistry', name: 'Биохимия', icon: Dna, scope: '18 тем',
    title: 'Топ-15 тем биохимии', metric: '34 задачи · 18 тем',
    question: 'В каких задачах разбирали ферменты?',
    description: 'Проследите, как менялась частота тем от сезона к сезону. Найдите задачи про белки, ферменты и обмен веществ, в том числе в разделе «Химия и жизнь».',
    features: ['Сравнение регионального этапа и финала', 'Доля биохимии в смешанных задачах', 'Класс, тур, номер задачи и страницы решения'],
  },
  {
    id: 'site', name: 'База CbyD', icon: Network, scope: '2 737 синтезов',
    title: 'Топ-15 реакций в CbyD', metric: '2 737 синтезов с метками · 9 315 меток',
    question: 'Где потренировать реакцию из ВсОШ?',
    description: 'Сопоставьте частоту именной реакции на олимпиаде и в базе Chemistry by Design. Откройте подборку в «Органике» и разберите превращение на реальных синтезах.',
    features: ['Число синтезов и стадий для каждой реакции', 'Сравнение с заданиями ВсОШ', 'Примеры цепочек и переход к тренировке'],
  },
] as const;

type Section = typeof sections[number];
type View = 'ranking' | 'seasons' | 'map';
const views = { ranking: 'Топ-15', seasons: 'По сезонам', map: 'Карта элементов' };

// Illustrative data only. No ranking, season or element frequencies from the subscription.
const profiles = {
  organic: [98, 91, 80, 72, 65, 63, 54, 51, 49, 42, 38, 34, 30, 28, 24],
  inorganic: [96, 85, 82, 77, 60, 58, 50, 44, 43, 41, 36, 31, 29, 22, 20],
  physical: [93, 88, 79, 74, 72, 60, 58, 46, 34, 30, 27, 21, 20, 15, 13],
  biochemistry: [95, 78, 70, 54, 49, 39, 38, 35, 32, 24, 21, 19, 17, 15, 12],
  site: [97, 89, 84, 82, 79, 68, 64, 60, 56, 49, 43, 39, 33, 30, 25],
};
const reactions = ['Гриньяра', 'Альдольная конденсация', 'Виттига', 'Дильса — Альдера', 'Канниццаро', 'Окисление Сверна', 'Кучерова', 'Вюрца', 'Кольбе', 'Зинина', 'Габриэля', 'Гофмана', 'Сузуки', 'Перкина', 'Реппе'];
const demoLabels = {
  organic: reactions,
  inorganic: ['Кальций', 'Железо', 'Кремний', 'Натрий', 'Иод', 'Магний', 'Медь', 'Олово', 'Цинк', 'Сера', 'Хлор', 'Бром', 'Мышьяк', 'Никель', 'Фтор'],
  physical: ['Электрохимия', 'Кристаллохимия', 'Термодинамика', 'Равновесие', 'Гидролиз', 'Свойства растворов', 'Растворимость', 'Кинетика', 'Термохимия', 'Фазовые переходы', 'Адсорбция', 'Экстракция', 'Спектроскопия', 'Газовые законы', 'Химическая связь'],
  biochemistry: ['Пептиды и белки', 'Витамины', 'Ферменты', 'Углеводы', 'Нуклеотиды', 'Метаболизм', 'Липиды', 'Нейромедиаторы', 'Биоэнергетика', 'Токсикология', 'Ионные каналы', 'Лекарства', 'Пигменты', 'Порфирины', 'Гемоглобин'],
  site: reactions.slice().reverse(),
};

function DemoChart({ section, view }: { section: Section; view: View }) {
  const values = profiles[section.id];
  if (view === 'map') return (
    <div className="vs-map">
      {PT_CELLS.map(([n, symbol, row, col]) => (
        <span key={n} style={{
          gridRow: row, gridColumn: col,
          opacity: 0.18 + ((n * 19) % 31) / 40,
        }}>{symbol}</span>
      ))}
    </div>
  );
  if (view === 'seasons') return (
    <div className="vs-seasons">
      {values.slice(0, 10).map((v, i) => (
        <div key={i}>
          <div style={{ height: 24 + v * (i + 2) % 68 + '%' }}>
            <i style={{ height: 30 + v % 45 + '%' }} />
          </div>
          <span>{2016 + i}/{17 + i}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div className="vs-ranking">
      {values.map((v, i) => (
        <div key={i}>
          <span>{demoLabels[section.id][i]}</span>
          <div style={{ width: v + '%' }}>
            {section.id !== 'site' && <i style={{ width: 30 + (v * 3) % 46 + '%' }} />}
          </div>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}

function ReportSample({ section, subscribe }: { section: Section; subscribe: () => void }) {
  const [view, setView] = useState<View>(section.id === 'inorganic' ? 'map' : 'ranking');
  const choices: View[] = ['ranking', 'seasons'];
  if (section.id === 'inorganic') choices.push('map');
  const title = view === 'ranking' ? section.title :
    view === 'map' ? 'Тепловая карта элементов' : 'По сезонам и классам';
  return (
    <div className="vs-sample">
      <div className="vs-sample-top">
        <h2>{title}</h2>
        {section.id !== 'site' && (
          <div className="vs-switch" role="group" aria-label="Вид графика">
            {choices.map(id => (
              <button type="button" key={id} aria-pressed={id === view}
                onClick={() => setView(id)}>{views[id]}</button>
            ))}
          </div>
        )}
      </div>
      <div className="vs-legend">
        {section.id === 'site' ? <span>Синтезы с именными реакциями</span> :
          view === 'map' ? <><span>Реже</span><i /><span>Чаще</span></> :
          <><span>Заключительный этап</span><span>Региональный этап</span></>}
      </div>
      <div className="vs-plot">
        <div className="vs-drawing" aria-hidden="true"><DemoChart section={section} view={view} /></div>
        <button type="button" className="vs-chart-lock" onClick={subscribe}>
          <LockKeyhole size={15} aria-hidden="true" />
          <span>Открыть с Pro или Pro+</span>
          <span>Подписка от {supportPlans[0].monthly} ₽/мес.</span>
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      <small>График на демонстрационных данных</small>
    </div>
  );
}

export function StatsPreview({ subscribe, onReturn }: { subscribe: () => void; onReturn?: () => void }) {
  const [section, setSection] = useState<Section>(sections[0]);
  return (
    <div className="v2-scroll">
      <section className="vs-report-preview" aria-labelledby="stats-preview-title">
        {onReturn && (
          <button type="button" className="v2-btn vs-return" onClick={onReturn}>
            <ArrowLeft size={16} aria-hidden="true" /> Вернуться к статистике
          </button>
        )}
        <header>
          <h1 id="stats-preview-title">Статистика ВсОШ<span> по химии</span></h1>
          <span className="vsosh-pro">PRO · PRO+</span>
        </header>
        <p className="vs-intro">Мы разобрали задания по химии за 10 сезонов. Узнайте, как часто встречалась тема в вашем классе и в каких задачах её можно отработать.</p>
        <div className="vs-scope">
          <span><CalendarDays />2016/17 – 2025/26</span>
          <span><GraduationCap />9–11 классы</span>
          <span><Trophy />Региональный и заключительный этапы</span>
        </div>

        <div className="vs-sections" role="group" aria-label="Разделы статистики">
          {sections.map(item => (
            <button type="button" key={item.id} aria-pressed={section.id === item.id}
              onClick={() => setSection(item)} aria-controls="vs-example" data-subject={item.id}>
              <span className="vs-icon"><item.icon size={20} aria-hidden="true" /></span>
              <span><strong>{item.name}</strong><small>{item.scope}</small></span>
            </button>
          ))}
        </div>

        <div className="vs-example" id="vs-example">
          <ReportSample key={section.id} section={section} subscribe={subscribe} />
          <div className="vs-guide">
            <div aria-live="polite">
              <strong className="vs-metric">{section.metric}</strong>
              <h2>{section.question}</h2>
              <p>{section.description}</p>
              <ul>
                {section.features.map(text => <li key={text}><Check size={16} aria-hidden="true" />{text}</li>)}
              </ul>
            </div>
            <div className="vs-offer">
              <strong>Все пять разделов в Pro и Pro+</strong>
              <p>Pro — {supportPlans[0].monthly} ₽/мес. · Pro+ — {supportPlans[1].monthly} ₽/мес.</p>
              <button type="button" className="v2-btn primary" onClick={subscribe}>
                Оформить подписку <ArrowRight size={17} aria-hidden="true" />
              </button>
              <small>Без автосписаний. Включён экспериментальный тур.</small>
            </div>
          </div>
        </div>
        <details className="vs-method">
          <summary>Как мы разобрали 119 задач по органике и 370 задач по другим разделам<ChevronDown size={16} /></summary>
          <p>Мы разобрали теоретические туры за 10 сезонов с 2016/17 по 2025/26. В архиве нет заключительного этапа 2019/20.</p>
          <p>В органике мы отметили 618 стадий в 119 задачах. Одну реакцию можно сравнить по числу стадий и по числу разных задач.</p>
          <p>В неорганике, физхимии и биохимии разобрано 370 задач. Из них 102 затрагивают несколько разделов, поэтому числа по разделам нельзя складывать. Долю темы мы определяли по критериям оценивания или оценивали вручную. В отчёте указан способ подсчёта.</p>
          <p>В базе CbyD отдельно подсчитаны именные реакции в синтезах. Эти примеры помогают отработать темы из олимпиадных заданий.</p>
        </details>
      </section>
    </div>
  );
}
