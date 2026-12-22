import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import SmilesDrawer from 'smiles-drawer';
import { MODEL_LABELS, type ModelCode, type SlotModelsMap } from '../../data/ocsrShards';

interface SmilesCanvasProps {
  smiles: string;
  width?: number;
  height?: number;
}

const SmilesChemCanvas: React.FC<SmilesCanvasProps> = ({ smiles, width = 148, height = 104 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const canvas = canvasRef.current;
    if (!canvas || !smiles) {
      setFailed(true);
      return;
    }

    try {
      const DrawerCtor = (SmilesDrawer as unknown as { Drawer?: new (opts: Record<string, unknown>) => { draw: (tree: unknown, target: HTMLCanvasElement, theme: string, infoOnly: boolean) => void }; parse?: (s: string, ok: (t: unknown) => void, err: () => void) => void }).Drawer;
      const parseFn = (SmilesDrawer as unknown as { parse?: (s: string, ok: (t: unknown) => void, err: () => void) => void }).parse;
      if (!DrawerCtor || !parseFn) {
        setFailed(true);
        return;
      }

      const drawer = new DrawerCtor({
        width,
        height,
        bondThickness: 1.35,
        bondLength: 16,
        shortBondLength: 0.82,
        bondSpacing: 3.6,
        atomVisualization: 'default',
        isomeric: true,
        debug: false,
        terminalCarbons: false,
        explicitHydrogens: false,
        overlapSensitivity: 0.42,
        fontSizeLarge: 7.2,
        fontSizeSmall: 4.5,
        padding: 10,
        themes: {
          cbyd: {
            C: '#0f172a',
            O: '#0f172a',
            N: '#0f172a',
            F: '#0f172a',
            CL: '#0f172a',
            BR: '#0f172a',
            I: '#0f172a',
            P: '#0f172a',
            S: '#0f172a',
            B: '#0f172a',
            SI: '#0f172a',
            H: '#0f172a',
            BACKGROUND: '#ffffff',
          },
        },
      });

      parseFn(
        smiles,
        (tree: unknown) => {
          try {
            drawer.draw(tree, canvas, 'cbyd', false);
          } catch {
            setFailed(true);
          }
        },
        () => {
          setFailed(true);
        },
      );
    } catch {
      setFailed(true);
    }
  }, [smiles, width, height]);

  if (failed) {
    return (
      <div
        style={{
          width,
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 10,
          color: '#64748b',
          textAlign: 'center',
          padding: 6,
          wordBreak: 'break-all',
          overflow: 'hidden',
          background: '#f8fafc',
          borderRadius: 6,
        }}
      >
        {smiles ? smiles.slice(0, 68) : 'нет данных'}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        width,
        height,
        display: 'block',
        background: '#ffffff',
        borderRadius: 6,
      }}
    />
  );
};

interface OcsrComparePopoverProps {
  models: SlotModelsMap | null;
  loading?: boolean;
  anchorX: number;
  anchorY: number;
  title?: string;
  onClose: () => void;
}

export const OcsrComparePopover: React.FC<OcsrComparePopoverProps> = ({
  models,
  loading = false,
  anchorX,
  anchorY,
  title,
  onClose,
}) => {
  const [copiedCode, setCopiedCode] = useState<ModelCode | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onClick = () => onClose();
    window.addEventListener('keydown', onKey);
    // Defer so opening right-click doesn't immediately close
    const t = window.setTimeout(() => window.addEventListener('mousedown', onClick), 0);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
      window.removeEventListener('mousedown', onClick);
    };
  }, [onClose]);

  const popW = Math.min(680, Math.max(320, window.innerWidth - 24));
  const left = Math.max(12, Math.min(window.innerWidth - popW - 12, anchorX - popW / 2));
  // Place strictly ABOVE anchorY when possible
  const estimatedH = 212;
  const top =
    anchorY - estimatedH - 14 >= 12
      ? anchorY - estimatedH - 14
      : Math.min(window.innerHeight - estimatedH - 12, anchorY + 14);

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'fixed',
        left,
        top,
        width: popW,
        zIndex: 9999,
        borderRadius: 14,
        background: 'var(--v2-surface, #ffffff)',
        border: '1px solid var(--v2-border, rgba(15, 23, 42, 0.14))',
        boxShadow: '0 18px 46px rgba(15, 23, 42, 0.24)',
        padding: 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '0 2px',
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--v2-ink, #0f172a)' }}>
          {title ? `${title} · ` : ''}4 модели OCSR (ПКМ)
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          style={{
            border: 'none',
            background: 'transparent',
            color: 'var(--v2-ink-muted, #64748b)',
            cursor: 'pointer',
            padding: 2,
            display: 'flex',
          }}
        >
          <X size={14} />
        </button>
      </div>

      {loading ? (
        <div style={{ fontSize: 12, color: 'var(--v2-ink-muted, #64748b)', padding: '18px 0', textAlign: 'center' }}>
          Загрузка 4 моделей…
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 8,
          }}
        >
          {MODEL_LABELS.map(({ code, name, badge }) => {
            const tuple = models?.[code];
            const smi = tuple?.[0] ?? '';
            const formula = tuple?.[1] ?? '';
            const hasStar = Boolean(tuple?.[2]);

            return (
              <div
                key={code}
                title={smi || `${name}: нет ответа`}
                style={{
                  borderRadius: 10,
                  border: '1px solid rgba(15, 23, 42, 0.1)',
                  background: '#ffffff',
                  padding: 6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f172a' }}>{badge}</span>
                  {smi ? (
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: 5,
                        background: hasStar ? 'rgba(217, 119, 6, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        color: hasStar ? '#b45309' : '#047857',
                      }}
                    >
                      {hasStar ? '*' : 'OK'}
                    </span>
                  ) : (
                    <span style={{ fontSize: 9.5, color: '#94a3b8' }}>—</span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 104,
                    background: '#ffffff',
                    borderRadius: 6,
                    overflow: 'hidden',
                  }}
                >
                  <SmilesChemCanvas smiles={smi} width={144} height={100} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: 9.5,
                      color: '#64748b',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formula || (smi ? 'SMILES' : 'нет')}
                  </span>
                  {smi && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard?.writeText(smi).catch(() => {});
                        setCopiedCode(code);
                        window.setTimeout(() => setCopiedCode(null), 1200);
                      }}
                      title="Скопировать SMILES"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        color: copiedCode === code ? '#059669' : '#64748b',
                        padding: 2,
                        display: 'flex',
                        flexShrink: 0,
                      }}
                    >
                      {copiedCode === code ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
