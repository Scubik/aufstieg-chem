import React, { useEffect, useState } from 'react';
import { ExternalLink, GitBranch, Sparkles } from 'lucide-react';
import { SynArchiveMolSvg } from '../components/SynArchiveMolSvg';
import {
  SynArchiveSchemeView,
  type VectorSynthesesDataset,
} from '../components/SynArchiveSchemeView';
import '../components/synArchive.css';

interface Test2ScreenV2Props {
  isDark: boolean;
  selectedId: string | null;
  onSelectId: (id: string) => void;
  onBack: () => void;
}

let cachedDataset: VectorSynthesesDataset | null = null;

function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 14) return `${n} ${many}`;
  if (last === 1) return `${n} ${one}`;
  if (last >= 2 && last <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

export const Test2ScreenV2: React.FC<Test2ScreenV2Props> = ({
  isDark,
  selectedId,
  onSelectId,
  onBack,
}) => {
  const [dataset, setDataset] = useState<VectorSynthesesDataset | null>(cachedDataset);
  const [loading, setLoading] = useState(!cachedDataset);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cachedDataset) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    fetch('./data/test2_vector_syntheses.json?v=1')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<VectorSynthesesDataset>;
      })
      .then((data) => {
        if (cancelled) return;
        cachedDataset = data;
        setDataset(data);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить векторные синтезы');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="v2-empty" style={{ flex: 1, padding: '64px 20px' }}>
        <div style={{ fontSize: 14, color: 'var(--v2-ink-muted)' }}>
          Загрузка векторных синтезов…
        </div>
      </div>
    );
  }

  if (error || !dataset) {
    return (
      <div className="v2-empty" style={{ flex: 1, padding: '64px 20px' }}>
        <div style={{ fontSize: 15, fontWeight: 600 }}>Ошибка загрузки</div>
        <div style={{ fontSize: 13, color: 'var(--v2-ink-muted)' }}>
          {error ?? 'Данные не найдены'}
        </div>
      </div>
    );
  }

  if (selectedId) {
    const synthesis = dataset.syntheses.find((s) => s.id === selectedId);
    if (synthesis) {
      return (
        <SynArchiveSchemeView
          synthesis={synthesis}
          drawings={dataset.drawings}
          isDark={isDark}
          onBack={onBack}
        />
      );
    }
  }

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
      <div className="sa-gallery-page">
        <div className="sa-gallery-header">
          <h2 className="sa-gallery-title">
            Векторные цепочки CbyD (стиль SynArchive)
          </h2>
          <p className="sa-gallery-subtitle">
            5 сложных конвергентных полных синтезов, построенных напрямую из машиночитаемой базы{' '}
            <code>chemistry-by-design/cbyd</code> — без растровых PNG, чистый вектор ACS 1996 с ветками фрагментов,
            нумерацией соединений и интерактивным режимом скрытия.
          </p>
        </div>

        <div className="sa-gallery-grid">
          {dataset.syntheses.map((syn) => {
            const doiHref = syn.doi
              ? syn.doi.startsWith('http')
                ? syn.doi
                : `https://doi.org/${syn.doi}`
              : '';
            return (
              <button
                key={syn.id}
                type="button"
                className="sa-card"
                onClick={() => onSelectId(syn.id)}
              >
                <div className={`sa-card-preview ${isDark ? 'dark-paper' : ''}`}>
                  <SynArchiveMolSvg
                    drawing={dataset.drawings[syn.targetSmiles]}
                    scale={1.0}
                    maxWidth={260}
                    maxHeight={138}
                    ariaLabel={syn.name}
                  />
                </div>
                <div className="sa-card-body">
                  <div className="sa-card-top">
                    <span className="sa-card-name">{syn.name}</span>
                    {syn.year && <span className="sa-card-year">{syn.year}</span>}
                  </div>
                  <div className="sa-card-author">{syn.author}</div>
                  <div className="sa-card-badges">
                    <span className="sa-card-badge">
                      {pluralRu(syn.totalSteps, 'стадия', 'стадии', 'стадий')}
                    </span>
                    {syn.branchCount > 0 && (
                      <span className="sa-card-badge accent">
                        <GitBranch size={11} />
                        {pluralRu(syn.branchCount, 'фрагмент', 'фрагмента', 'фрагментов')}
                      </span>
                    )}
                    {syn.namedReactions.length > 0 && (
                      <span className="sa-card-badge">
                        <Sparkles size={11} />
                        {pluralRu(syn.namedReactions.length, 'именная', 'именные', 'именных')}
                      </span>
                    )}
                  </div>
                  {syn.citation && (
                    <div className="sa-card-citation">
                      {syn.citation}
                      {doiHref && (
                        <ExternalLink
                          size={10}
                          style={{ marginLeft: 4, verticalAlign: '-1px', opacity: 0.7 }}
                        />
                      )}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
