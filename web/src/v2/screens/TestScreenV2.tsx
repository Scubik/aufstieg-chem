import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FlaskConical,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticLight } from '../../utils/telegram';

interface TestMolecule {
  id: string;
  smiles: string;
  inchikey: string;
  formula: string;
  confidence: number;
  valid: boolean;
  hasStar: boolean;
  isFallback: boolean;
  svg: string | null;
  fallbackUrl: string | null;
  consensus?: 'verified_3' | 'verified_2' | 'review_stereo' | 'review' | 'fallback';
  votes?: number;
  source?: string;
}

interface ReactionMatch {
  name: string;
  variant: string;
  confidence: number;
  evidence: string[];
}

interface TestStep {
  id: string;
  reagentNum: number;
  substrateId: string | null;
  productId: string | null;
  reagentText: string;
  nrText: string;
  matches: ReactionMatch[];
  sub: TestSequence | null;
}

interface TestSequence {
  name: string;
  doi: string;
  citation: string;
  startId: string | null;
  steps: TestStep[];
}

interface TestSynthesis {
  slug: string;
  path: string;
  name: string;
  author: string;
  year: string;
  drug: string;
  origXzBytes: number;
  stepCount: number;
  targetId: string | null;
  matchedReactions: string[];
  nrLabels: string[];
  sequence: TestSequence;
}

interface PilotPayload {
  version: number;
  summary: {
    syntheses: number;
    steps: number;
    moleculeImages: number;
    uniqueMolecules: number;
    svgCount: number;
    fallbackCount: number;
    origXzBytes: number;
  };
  molecules: Record<string, TestMolecule>;
  syntheses: TestSynthesis[];
}

type TestLayout = 'gallery' | 'list';
type RxnFilter = 'all' | 'Diels-Alder Reaction' | 'Swern Oxidation' | 'Dess-Martin Oxidation';

interface TestScreenV2Props {
  isDark?: boolean;
  adaptiveDark?: boolean;
}

let cachedPilot: PilotPayload | null = null;

const RXN_FILTERS: Array<{ id: RxnFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'Diels-Alder Reaction', label: 'Diels–Alder' },
  { id: 'Swern Oxidation', label: 'Swern' },
  { id: 'Dess-Martin Oxidation', label: 'Dess–Martin' },
];

function synthesisMatchesQuery(syn: TestSynthesis, mols: Record<string, TestMolecule>, q: string): boolean {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  if (syn.name.toLowerCase().includes(n)) return true;
  if (syn.author.toLowerCase().includes(n)) return true;
  if (syn.year.toLowerCase().includes(n)) return true;
  if (syn.matchedReactions.some((r) => r.toLowerCase().includes(n))) return true;
  if (syn.nrLabels.some((r) => r.toLowerCase().includes(n))) return true;

  const checkSeq = (seq: TestSequence): boolean => {
    if (seq.citation.toLowerCase().includes(n) || seq.doi.toLowerCase().includes(n)) return true;
    for (const st of seq.steps) {
      if (st.reagentText.toLowerCase().includes(n)) return true;
      if (st.nrText.toLowerCase().includes(n)) return true;
      if (st.matches.some((m) => m.name.toLowerCase().includes(n))) return true;
      const subMol = st.substrateId ? mols[st.substrateId] : null;
      const prodMol = st.productId ? mols[st.productId] : null;
      if (subMol && (subMol.smiles.toLowerCase().includes(n) || subMol.formula.toLowerCase().includes(n))) return true;
      if (prodMol && (prodMol.smiles.toLowerCase().includes(n) || prodMol.formula.toLowerCase().includes(n))) return true;
      if (st.sub && checkSeq(st.sub)) return true;
    }
    return false;
  };
  return checkSeq(syn.sequence);
}

const MoleculeBox: React.FC<{
  mol: TestMolecule | null | undefined;
  isDark: boolean;
  adaptiveDark: boolean;
  compact?: boolean;
  showMeta?: boolean;
  onCopySmiles?: (smiles: string) => void;
  copiedKey?: string | null;
}> = ({ mol, isDark, adaptiveDark, compact = false, showMeta = false, onCopySmiles, copiedKey }) => {
  if (!mol) {
    return (
      <div
        style={{
          height: compact ? 132 : 168,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 12,
          border: '1px dashed var(--v2-border)',
          color: 'var(--v2-ink-muted)',
          fontSize: 12,
        }}
      >
        —
      </div>
    );
  }

  const invertFilter = isDark && adaptiveDark ? 'invert(0.92) hue-rotate(180deg)' : undefined;
  const bg = isDark && !adaptiveDark ? '#ffffff' : isDark ? 'transparent' : '#ffffff';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <div
        style={{
          position: 'relative',
          height: compact ? 132 : 172,
          borderRadius: 12,
          background: bg,
          border: isDark && adaptiveDark ? '1px solid var(--v2-border)' : '1px solid rgba(15, 23, 42, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: compact ? 6 : 8,
        }}
      >
        {mol.svg ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              filter: invertFilter,
            }}
            className="test-svg-wrap"
            dangerouslySetInnerHTML={{ __html: mol.svg }}
          />
        ) : mol.fallbackUrl ? (
          <img
            src={mol.fallbackUrl}
            alt={mol.id}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              filter: invertFilter,
            }}
          />
        ) : null}

        {showMeta && (
          <span
            style={{
              position: 'absolute',
              top: 6,
              right: 6,
              fontSize: 10,
              fontWeight: 700,
              padding: '2px 6px',
              borderRadius: 6,
              background:
                mol.consensus === 'verified_3' || mol.consensus === 'verified_2'
                  ? 'rgba(16, 185, 129, 0.16)'
                  : mol.consensus === 'review_stereo'
                    ? 'rgba(37, 99, 235, 0.14)'
                    : mol.isFallback || mol.consensus === 'fallback'
                      ? 'rgba(220, 38, 38, 0.14)'
                      : 'rgba(217, 119, 6, 0.14)',
              color:
                mol.consensus === 'verified_3' || mol.consensus === 'verified_2'
                  ? '#059669'
                  : mol.consensus === 'review_stereo'
                    ? '#1d4ed8'
                    : mol.isFallback || mol.consensus === 'fallback'
                      ? '#dc2626'
                      : '#d97706',
            }}
            title={
              mol.isFallback
                ? 'Спорная / сложная 3D-структура — показан оригинал'
                : `Консенсус: ${mol.consensus || '-'} | источник: ${mol.source || 'ms'} | conf=${mol.confidence.toFixed(2)}`
            }
          >
            {mol.consensus === 'verified_3'
              ? '✓ 3/3'
              : mol.consensus === 'verified_2'
                ? `✓ 2/3 ${mol.source === 'idea' ? 'IDEA' : 'MS'}`
                : mol.consensus === 'review_stereo'
                  ? '≈2/3 STEREO'
                  : mol.isFallback || mol.consensus === 'fallback'
                    ? 'FALLBACK'
                    : mol.hasStar
                      ? 'WARN *'
                      : `REVIEW ${mol.source === 'idea' ? 'IDEA' : 'MS'}`}
          </span>
        )}
      </div>

      {showMeta && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            fontSize: 11.5,
            color: 'var(--v2-ink-muted)',
            minWidth: 0,
          }}
        >
          <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {mol.formula || mol.id}
          </span>
          {mol.smiles && onCopySmiles && (
            <button
              type="button"
              onClick={() => onCopySmiles(mol.smiles)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                border: '1px solid var(--v2-border)',
                background: 'var(--v2-surface-2, transparent)',
                color: 'var(--v2-ink-muted)',
                borderRadius: 7,
                padding: '2px 7px',
                fontSize: 11,
                cursor: 'pointer',
                flexShrink: 0,
              }}
              title={mol.smiles}
            >
              {copiedKey === mol.smiles ? <Check size={11} /> : <Copy size={11} />}
              <span>{copiedKey === mol.smiles ? 'Скопировано' : 'SMILES'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const StepList: React.FC<{
  seq: TestSequence;
  mols: Record<string, TestMolecule>;
  isDark: boolean;
  adaptiveDark: boolean;
  copiedKey: string | null;
  onCopySmiles: (s: string) => void;
  depth?: number;
}> = ({ seq, mols, isDark, adaptiveDark, copiedKey, onCopySmiles, depth = 0 }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginLeft: depth > 0 ? 18 : 0 }}>
      {depth > 0 && (
        <div
          style={{
            fontSize: 12.5,
            fontWeight: 700,
            color: 'var(--v2-accent, #2563eb)',
            paddingLeft: 10,
            borderLeft: '2px solid var(--v2-accent, #2563eb)',
          }}
        >
          Подсинтез {seq.name ? `· ${seq.name}` : ''}
        </div>
      )}

      {seq.steps.map((st) => {
        const subMol = st.substrateId ? mols[st.substrateId] : null;
        const prodMol = st.productId ? mols[st.productId] : null;
        return (
          <div key={st.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                borderRadius: 16,
                border: '1px solid var(--v2-border)',
                background: 'var(--v2-surface)',
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'var(--v2-surface-2, rgba(148,163,184,0.16))',
                    color: 'var(--v2-ink)',
                  }}
                >
                  Шаг {st.id}
                </span>

                {st.nrText && (
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      padding: '2px 9px',
                      borderRadius: 999,
                      background: 'rgba(37, 99, 235, 0.12)',
                      color: isDark ? '#93c5fd' : '#1d4ed8',
                    }}
                  >
                    {st.nrText}
                  </span>
                )}

                {st.matches.map((m) => (
                  <span
                    key={m.name}
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '2px 9px',
                      borderRadius: 999,
                      background: 'rgba(16, 185, 129, 0.14)',
                      color: isDark ? '#6ee7b7' : '#047857',
                    }}
                    title={m.evidence.join(', ')}
                  >
                    ✓ {m.name} ({Math.round(m.confidence * 100)}%)
                  </span>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                  gap: 12,
                  alignItems: 'center',
                }}
              >
                <MoleculeBox
                  mol={subMol}
                  isDark={isDark}
                  adaptiveDark={adaptiveDark}
                  showMeta
                  onCopySmiles={onCopySmiles}
                  copiedKey={copiedKey}
                />

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    minWidth: 110,
                    maxWidth: 210,
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      lineHeight: 1.35,
                      fontWeight: 600,
                      color: 'var(--v2-ink)',
                      wordBreak: 'break-word',
                    }}
                  >
                    {st.reagentText || '—'}
                  </div>
                  <ArrowRight size={22} style={{ color: 'var(--v2-ink-muted)' }} />
                </div>

                <MoleculeBox
                  mol={prodMol}
                  isDark={isDark}
                  adaptiveDark={adaptiveDark}
                  showMeta
                  onCopySmiles={onCopySmiles}
                  copiedKey={copiedKey}
                />
              </div>
            </div>

            {st.sub && (
              <StepList
                seq={st.sub}
                mols={mols}
                isDark={isDark}
                adaptiveDark={adaptiveDark}
                copiedKey={copiedKey}
                onCopySmiles={onCopySmiles}
                depth={depth + 1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export const TestScreenV2: React.FC<TestScreenV2Props> = ({
  isDark = false,
  adaptiveDark = true,
}) => {
  const [data, setData] = useState<PilotPayload | null>(cachedPilot);
  const [loading, setLoading] = useState(!cachedPilot);
  const [error, setError] = useState<string | null>(null);

  const [layout, setLayout] = useState<TestLayout>(() =>
    localStorage.getItem('aufstieg_v2_test_layout') === 'list' ? 'list' : 'gallery',
  );
  const [rxnFilter, setRxnFilter] = useState<RxnFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (cachedPilot) return;
    let cancelled = false;
    setLoading(true);
    fetch('./data/pilot_test_syntheses.json')
      .then((resp) => {
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return resp.json() as Promise<PilotPayload>;
      })
      .then((json) => {
        cachedPilot = json;
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCopySmiles = (smiles: string) => {
    navigator.clipboard?.writeText(smiles).catch(() => {});
    setCopiedKey(smiles);
    hapticLight();
    setTimeout(() => setCopiedKey((cur) => (cur === smiles ? null : cur)), 1400);
  };

  const rxnCounts = useMemo(() => {
    const counts: Record<string, number> = { all: data?.syntheses.length ?? 0 };
    if (!data) return counts;
    for (const syn of data.syntheses) {
      for (const r of syn.matchedReactions) {
        counts[r] = (counts[r] ?? 0) + 1;
      }
    }
    return counts;
  }, [data]);

  const filteredSyntheses = useMemo(() => {
    if (!data) return [];
    return data.syntheses.filter((syn) => {
      if (rxnFilter !== 'all' && !syn.matchedReactions.includes(rxnFilter)) return false;
      return synthesisMatchesQuery(syn, data.molecules, query);
    });
  }, [data, rxnFilter, query]);

  const activeSynthesis = useMemo(() => {
    if (!data || !selectedSlug) return null;
    return data.syntheses.find((s) => s.slug === selectedSlug) ?? null;
  }, [data, selectedSlug]);

  if (loading) {
    return (
      <div className="v2-catalog-shell">
        <div className="center-screen">
          <FlaskConical size={40} style={{ opacity: 0.35 }} />
          <div style={{ fontSize: 15, fontWeight: 600 }}>Загрузка тестовой выборки…</div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="v2-catalog-shell">
        <div className="center-screen">
          <FlaskConical size={40} style={{ opacity: 0.35 }} />
          <div style={{ fontSize: 15.5, fontWeight: 700 }}>Не удалось загрузить данные пилота</div>
          <div style={{ fontSize: 13, color: 'var(--v2-ink-muted)' }}>{error || 'Файл не найден'}</div>
        </div>
      </div>
    );
  }

  if (activeSynthesis) {
    return (
      <div className="v2-catalog-shell">
        <style>{`.test-svg-wrap svg { width: 100%; height: 100%; display: block; }`}</style>
        <div className="v2-catalog-header">
          <div className="v2-page-header" style={{ alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                className="v2-pill-btn"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => setSelectedSlug(null)}
              >
                <ArrowLeft size={14} />
                <span>Назад к списку</span>
              </button>
              <h1 className="v2-page-title">{activeSynthesis.name}</h1>
              <div className="v2-page-subtitle">
                {[activeSynthesis.author, activeSynthesis.year, `${activeSynthesis.stepCount} шагов`]
                  .filter(Boolean)
                  .join(' · ')}
                {activeSynthesis.sequence.citation ? ` · ${activeSynthesis.sequence.citation}` : ''}
              </div>
              {activeSynthesis.matchedReactions.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                  {activeSynthesis.matchedReactions.map((r) => (
                    <span
                      key={r}
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: 'rgba(16, 185, 129, 0.14)',
                        color: isDark ? '#6ee7b7' : '#047857',
                      }}
                    >
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="v2-scroll" style={{ padding: '12px 20px 32px' }}>
          <StepList
            seq={activeSynthesis.sequence}
            mols={data.molecules}
            isDark={isDark}
            adaptiveDark={adaptiveDark}
            copiedKey={copiedKey}
            onCopySmiles={handleCopySmiles}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="v2-catalog-shell">
      <style>{`.test-svg-wrap svg { width: 100%; height: 100%; display: block; }`}</style>
      <div className="v2-catalog-header">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">Тест</h1>
            <div className="v2-page-subtitle">
              Пилот нового формата: {data.summary.syntheses} синтезов · {data.summary.steps} шагов ·{' '}
              {data.summary.svgCount} SVG + {data.summary.fallbackCount} fallback
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="v2-segmented" aria-label="Режим отображения раздела Тест">
              <button
                type="button"
                className={`v2-seg-item ${layout === 'gallery' ? 'active' : ''}`}
                onClick={() => {
                  setLayout('gallery');
                  localStorage.setItem('aufstieg_v2_test_layout', 'gallery');
                }}
              >
                <LayoutGrid size={14} />
                <span>Галерея</span>
              </button>
              <button
                type="button"
                className={`v2-seg-item ${layout === 'list' ? 'active' : ''}`}
                onClick={() => {
                  setLayout('list');
                  localStorage.setItem('aufstieg_v2_test_layout', 'list');
                }}
              >
                <List size={14} />
                <span>Список</span>
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            marginTop: 10,
          }}
        >
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              flex: '1 1 240px',
              maxWidth: 380,
            }}
          >
            <Search
              size={15}
              style={{ position: 'absolute', left: 11, color: 'var(--v2-ink-muted)', pointerEvents: 'none' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск: название, SMILES, реагент (DMP, DIBAL), реакция…"
              style={{
                width: '100%',
                height: 36,
                borderRadius: 10,
                border: '1px solid var(--v2-border)',
                background: 'var(--v2-surface)',
                color: 'var(--v2-ink)',
                padding: '0 30px 0 34px',
                fontSize: 13,
                outline: 'none',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                style={{
                  position: 'absolute',
                  right: 6,
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--v2-ink-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  padding: 4,
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {RXN_FILTERS.map((f) => {
            const active = rxnFilter === f.id;
            const cnt = rxnCounts[f.id] ?? 0;
            return (
              <button
                key={f.id}
                type="button"
                className="v2-pill-btn"
                onClick={() => {
                  setRxnFilter(f.id);
                  hapticLight();
                }}
                style={{
                  background: active ? 'var(--v2-accent, #2563eb)' : undefined,
                  color: active ? '#fff' : undefined,
                  borderColor: active ? 'var(--v2-accent, #2563eb)' : undefined,
                }}
              >
                {f.id !== 'all' && <Sparkles size={13} />}
                <span>
                  {f.label} ({cnt})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {filteredSyntheses.length === 0 ? (
        <div className="center-screen">
          <Search size={42} style={{ opacity: 0.35 }} />
          <div style={{ fontSize: 16, fontWeight: 700 }}>Ничего не найдено</div>
          <button
            type="button"
            className="v2-pill-btn"
            onClick={() => {
              setQuery('');
              setRxnFilter('all');
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      ) : (
        <div className="v2-scroll" style={{ padding: '12px 20px 32px' }}>
          <div
            className={layout === 'gallery' ? 'v2-mol-grid' : 'v2-mol-list'}
            style={
              layout === 'gallery'
                ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }
                : { display: 'flex', flexDirection: 'column', gap: 10 }
            }
          >
            {filteredSyntheses.map((syn) => {
              const targetMol = syn.targetId ? data.molecules[syn.targetId] : null;
              return (
                <button
                  key={syn.slug}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setSelectedSlug(syn.slug);
                  }}
                  style={{
                    textAlign: 'left',
                    borderRadius: 16,
                    border: '1px solid var(--v2-border)',
                    background: 'var(--v2-surface)',
                    padding: 12,
                    display: layout === 'gallery' ? 'flex' : 'grid',
                    flexDirection: layout === 'gallery' ? 'column' : undefined,
                    gridTemplateColumns: layout === 'list' ? '140px minmax(0, 1fr)' : undefined,
                    gap: 10,
                    alignItems: layout === 'list' ? 'center' : undefined,
                    cursor: 'pointer',
                    color: 'var(--v2-ink)',
                  }}
                >
                  <MoleculeBox
                    mol={targetMol}
                    isDark={isDark}
                    adaptiveDark={adaptiveDark}
                    compact={layout === 'list'}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {syn.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)' }}>
                      {[syn.author, syn.year, `${syn.stepCount} шагов`].filter(Boolean).join(' · ')}
                    </div>
                    {syn.matchedReactions.length > 0 && (
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
                        {syn.matchedReactions.map((r) => (
                          <span
                            key={r}
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 999,
                              background: 'rgba(16, 185, 129, 0.14)',
                              color: isDark ? '#6ee7b7' : '#047857',
                            }}
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
