import React from 'react';
import { ArrowUpRight, Flag, Globe2, GraduationCap, Trophy } from 'lucide-react';
import { openExternalUrl } from '../../utils/telegram';
import './olympiadArchive.css';

const groups = [
  {
    title: 'Национальные олимпиады', icon: Flag, color: '#3478ed',
    links: [
      ['США · USNCO', 'Задания и решения на английском', 'https://www.acs.org/education/olympiad/prepare-for-exams.html'],
      ['Великобритания · UKChO', 'Задания первого тура на английском', 'https://edu.rsc.org/uk-chemistry-olympiad/chemistry-olympiad-past-papers/1641.article'],
    ],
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

export function OlympiadArchive() {
  return (
    <div className="v2-scroll">
      <div className="v2-container">
        <h1 className="v2-page-title">Архив олимпиад</h1>
        <p className="v2-page-subtitle">Выберите олимпиаду, чтобы открыть задания прошлых лет на сайте источника.</p>
        <div className="olympiad-grid">
          {groups.map(({ title, icon: Icon, color, links }) => (
            <section key={title}>
              <h2><Icon size={22} style={{ color }} aria-hidden="true" />{title}</h2>
              {links.map(([name, description, url]) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  onClick={event => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    openExternalUrl(url);
                  }}>
                  <span>{name}<small>{description}</small></span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </a>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
