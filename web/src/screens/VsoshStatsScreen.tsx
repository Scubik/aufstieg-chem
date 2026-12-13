import React from 'react';
import { BarChart3 } from 'lucide-react';

export const VsoshStatsScreen: React.FC = () => {
  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="section-heading-row">
          <h1 className="page-title">Статистика ВсОШ</h1>
        </div>

        <section className="vsosh-card">
          <span className="vsosh-badge">
            <BarChart3 size={13} />
            В разработке
          </span>

          <p className="vsosh-lead">
            Скоро здесь появится открытая аналитика по задачам Всероссийской олимпиады школьников
            по химии: распределение тем, частота встречаемости разделов и реакций, динамика по
            годам и этапам.
          </p>

          <div className="vsosh-preview-grid">
            <div className="vsosh-preview-tile">
              <span className="vsosh-preview-title">Разделы и темы</span>
              <span className="vsosh-preview-desc">
                Доля органики, неорганики, физхимии и аналитики по годам.
              </span>
            </div>
            <div className="vsosh-preview-tile">
              <span className="vsosh-preview-title">Этапы олимпиады</span>
              <span className="vsosh-preview-desc">
                Сравнение регионального и заключительного этапов.
              </span>
            </div>
            <div className="vsosh-preview-tile">
              <span className="vsosh-preview-title">Частота сюжетов</span>
              <span className="vsosh-preview-desc">
                Какие элементы, классы соединений и приёмы встречаются чаще всего.
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
