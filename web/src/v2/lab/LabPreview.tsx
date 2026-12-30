import React, { useState } from 'react'
import {
  ArrowLeft, ArrowRight, BookOpen, Check, Droplet, FlaskConical, LockKeyhole,
  Palette, Pipette, Repeat2, TestTubes, Trophy, GraduationCap,
} from 'lucide-react'
import { supportPlans } from '../../data/membership'
import { categories, categoryKeys, type Category } from './statistics'
import { Tube } from './Visual'
import '../screens/statsPreview.css'
import './labPreview.css'

// Only coverage totals and illustrative examples are shipped in the preview.
const topics = {
  substance: {
    icon: FlaskConical, scope: '177 веществ', title: 'Частота упоминаний', metric: '313 работ с упоминаниями',
    question: 'Какие вещества повторить перед туром?',
    text: 'Выберите свой класс и этап. Узнайте, как часто в заданиях и решениях встречался, например, сульфат меди. Откройте нужную работу прямо из графика.',
    example: 'CuSO₄', labels: ['KCl', 'NaOH', 'AgNO₃', 'CaCl₂', 'HCl', 'FeCl₃', 'CO₂', 'CuSO₄', 'NH₃', 'H₂SO₄', 'Na₂CO₃', 'NaCl'],
    features: ['Поиск по названию или формуле', 'Оригиналы заданий и материалы жюри'],
  },
  equation: {
    icon: Repeat2, scope: '306 уравнений', title: 'Частые уравнения', metric: '182 работы с уравнениями',
    question: 'Где эта реакция уже встречалась?',
    text: 'Найдите реакцию по формулам реагентов. Посмотрите, в каких сезонах она встречалась, и расставьте коэффициенты в тетради по материалам тура.',
    example: 'AgNO₃ + NaCl', labels: ['AgNO₃ + NaCl', 'Na₂CO₃ + HCl', 'BaCl₂ + K₂SO₄', 'FeCl₃ + NaOH', 'CuSO₄ + NaOH', 'KOH + HCl', 'CaO + H₂O', 'NaCl + AgNO₃', 'NaOH + HNO₃', 'Zn + HCl', 'AgNO₃ + KBr', 'CaCO₃ + HCl'],
    features: ['Частота по работам и сезонам', 'Проверка коэффициентов в уравнениях'],
  },
  sample: {
    icon: TestTubes, scope: '109 тренажёров', title: 'Неизвестные пробы', metric: '109 тренажёров по материалам ВсОШ',
    question: 'Что скрывается в пробирках?',
    text: 'Посмотрите, какие вещества чаще приходится определять. Выберите набор, проведите виртуальные пробы и раскройте состав по цвету, осадку и выделению газа.',
    example: 'BaCl₂', labels: ['Na₂SO₄', 'HCl', 'NH₄Cl', 'KI', 'FeCl₃', 'ZnSO₄', 'BaCl₂', 'H₂SO₄', 'CuCl₂', 'KCl', 'NaOH', 'AgNO₃'],
    features: ['Отдельный рейтинг неизвестных проб', 'Опыт с журналом наблюдений и проверкой'],
  },
  titrant: {
    icon: Pipette, scope: '11 титрантов', title: 'Чем титруют', metric: '69 тренажёров по титрованию',
    question: 'Какое титрование стоит отработать?',
    text: 'Сравните титранты в заданиях прошлых лет. Перейдите к опыту, добавляйте раствор из виртуальной бюретки и проверьте расчёт по измеренному объёму.',
    example: 'KMnO₄', labels: ['HCl', 'I₂', 'NaOH', 'KMnO₄', 'ЭДТА', 'Na₂S₂O₃', 'AgNO₃', 'NaNO₂', 'KBrO₃', 'K₂Cr₂O₇', 'ZnCl₂'],
    features: ['Подборка опытов для каждого титранта', 'Измерение объёма и проверка ответа'],
  },
  indicator: {
    icon: Palette, scope: '10 вариантов', title: 'Как определяют конец титрования', metric: 'Индикаторы и самоиндикация',
    question: 'Когда пора закрыть кран бюретки?',
    text: 'Узнайте, в каких опытах используют крахмал или фенолфталеин, а где хватает окраски самого раствора. Отработайте переход цвета на тренажёре.',
    example: 'Крахмал', labels: ['Фенолфталеин', 'Крахмал', 'Флуоресцеин', 'Самоиндикация', 'Хромат калия', 'Метилоранж', 'Дифениламин', 'Эриохром', 'Ксиленоловый оранжевый', 'Резорцин'],
    features: ['Рейтинг способов индикации', 'Переход от индикатора к титрованию'],
  },
}

function Illustration({ topic, subscribe }: { topic: Category; subscribe: () => void }) {
  const [trend, setTrend] = useState(false)
  const data = topics[topic]
  const offset = categoryKeys.indexOf(topic) * 7
  return <div className="vs-sample">
    <div className="vs-sample-top">
      <h2>{trend ? data.example + ' по сезонам' : data.title}</h2>
      <div className="vs-switch" role="group" aria-label="Вид графика">
        <button aria-pressed={!trend} onClick={() => setTrend(false)}>Рейтинг</button>
        <button aria-pressed={trend} onClick={() => setTrend(true)}>По сезонам</button>
      </div>
    </div>
    <div className="vs-legend">{trend ? <span>Доля {topic === 'substance' || topic === 'equation' ? 'работ' : 'тренажёров'} за сезон</span> :
      <><span>Муниципальный</span><span>Региональный</span><span>Заключительный</span></>}</div>
    <div className="vs-plot">
      <div className="vs-drawing" aria-hidden="true">
        {trend ? <div className="vs-seasons">
          {[27, 68, 51, 37, 73, 21, 48, 65, 36, 82, 45, 70].map((n, i) =>
            <div key={i}><div style={{ height: (n + offset * (1 + i % 2)) % 78 + 12 + '%' }} /><span>{2015 + i}</span></div>)}
        </div> :
        <div className="vs-ranking" style={{ gridTemplateRows: 'repeat(' + data.labels.length + ', minmax(0,1fr))' }}>
          {data.labels.map((label, i) => {
            const size = Math.round(97 * Math.pow(.84 - offset / 850, i))
            return <div key={label}>
              <span>{label}</span>
              <div style={{ width: size + '%' }}>
                <i style={{ width: 25 + (i * 13 + offset) % 35 + '%' }} />
                <i style={{ width: 19 + (i * 11 + offset) % 16 + '%' }} />
              </div><b>{size}</b>
            </div>
          })}
        </div>}
      </div>
      <button className="vs-chart-lock" onClick={subscribe}>
        <LockKeyhole size={15} aria-hidden />
        <span>Открыть с Pro или Pro+</span><span>Подписка от {supportPlans[0].monthly} ₽/мес.</span>
        <ArrowRight size={15} aria-hidden />
      </button>
    </div>
    <small>Пример графика на демонстрационных данных</small>
  </div>
}

export default function LabPreview({ subscribe, back }: { subscribe: () => void; back?: () => void }) {
  const [topic, select] = useState<Category>('substance')
  const current = topics[topic]
  return <div className="v2-scroll">
    <section className="vs-report-preview lab-preview" aria-labelledby="tour-preview-title">
      {back && <button className="v2-btn vs-return" onClick={back}><ArrowLeft size={16} />Вернуться к туру</button>}
      <div className="lp-heading">
        <div>
          <header><h1 id="tour-preview-title">Экспериментальный тур</h1><span className="vsosh-pro">PRO · PRO+</span></header>
          <p className="vs-intro">Изучите задания ВсОШ за 19 сезонов и попробуйте 10 авторских вариантов повышенной сложности. Распознайте до 12 неизвестных проб или рассчитайте состав смеси по результатам титрования.</p>
          <div className="vs-scope">
            <span><BookOpen />319 архивных работ</span>
            <span><Trophy />3 этапа ВсОШ</span>
            <span><Droplet />320 тренажёров по материалам тура</span>
            <span><GraduationCap />24 авторских варианта</span>
          </div>
        </div>
        <div className="lp-tubes" aria-hidden="true">
          {['#35a9ef', '#eeb33d', '#a8ddee', '#39b8a5', '#986cda'].map((fill, i) =>
            <Tube key={fill} fill={fill} level={[45, 29, 49, 37, 52][i]} solid={i === 2 ? '#fff' : undefined} gas={i === 4} />)}
        </div>
      </div>
      <div className="vs-sections" role="group" aria-label="Статистика экспериментального тура">
        {categoryKeys.map(id => {
          const item = topics[id]
          return <button key={id} aria-pressed={topic === id} onClick={() => select(id)} aria-controls="tour-example">
            <span className="vs-icon"><item.icon size={20} aria-hidden /></span>
            <span><strong>{categories[id]}</strong><small>{item.scope}</small></span>
          </button>
        })}
      </div>
      <div className="vs-example" id="tour-example">
        <Illustration topic={topic} subscribe={subscribe} />
        <div className="vs-guide">
          <div aria-live="polite">
            <strong className="vs-metric">{current.metric}</strong>
            <h2>{current.question}</h2>
            <p>{current.text}</p>
            <ul>{current.features.map(feature => <li key={feature}><Check size={16} aria-hidden />{feature}</li>)}</ul>
          </div>
          <div className="vs-offer">
            <strong>Экспериментальный тур и статистика ВсОШ</strong>
            <p>Pro — {supportPlans[0].monthly} ₽/мес. · Pro+ — {supportPlans[1].monthly} ₽/мес.</p>
            <button className="v2-btn primary" onClick={subscribe}>Оформить подписку <ArrowRight size={17} aria-hidden /></button>
            <small>Оба тарифа открывают весь тур. Без автосписаний.</small>
          </div>
        </div>
      </div>
    </section>
  </div>
}
