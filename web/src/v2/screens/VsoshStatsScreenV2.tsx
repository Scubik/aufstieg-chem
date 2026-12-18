import React from 'react';

const PLANNED_DATASETS = [
  {
    title: 'Распределение тем по классам (9–11)',
    detail:
      'Доля неорганики, органики, физхимии, аналитики и биохимии в заданиях прошлых лет.',
  },
  {
    title: 'Частота элементов в задачах',
    detail:
      'Статистика встречаемости d- и p-элементов в неорганических цепочках регионального и заключительного этапов.',
  },
  {
    title: 'Именные реакции в цепочках',
    detail:
      'Наиболее частые синтетические трансформации, защитные группы и перегруппировки в заданиях 10–11 классов.',
  },
  {
    title: 'Сравнение этапов',
    detail:
      'Сопоставление тематики регионального и заключительного этапов со ссылками на соответствующие тренажёры Aufstieg.',
  },
];

export const VsoshStatsScreenV2: React.FC = () => {
  return (
    <div className="v2-scroll">
      <div className="v2-container">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">Статистика ВсОШ</h1>
            <div className="v2-page-subtitle">
              Анализ задач регионального и заключительного этапов ВсОШ по химии
            </div>
          </div>
          <span
            style={{
              fontFamily: 'var(--v2-font-mono)',
              fontSize: 11.5,
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: 6,
              background: 'var(--v2-surface-2)',
              border: '1px solid var(--v2-border)',
              color: 'var(--v2-ink-muted)',
            }}
          >
            В разработке
          </span>
        </div>

        <div className="v2-card">
          <div className="v2-card-head">
            <h2 className="v2-card-title">Готовится к публикации</h2>
          </div>
          <div className="v2-card-body">
            <div style={{ fontSize: 13.5, color: 'var(--v2-ink-muted)', lineHeight: 1.55 }}>
              Размечается архив заданий регионального и заключительного этапов ВсОШ по элементам, именным реакциям и расчётным моделям.
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 12,
              }}
            >
              {PLANNED_DATASETS.map((item) => (
                <div
                  key={item.title}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: 'var(--v2-surface-2)',
                    border: '1px solid var(--v2-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--v2-ink)' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)', lineHeight: 1.45 }}>
                    {item.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
