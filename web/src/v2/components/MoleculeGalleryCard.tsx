import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, FlaskConical, Heart, Pill } from 'lucide-react';
import type { CatalogItem, ChemBitmap, SvgMoleculeTuple } from '../../types/models';
import { repository } from '../../data/cbydRepository';
import { svgRepository } from '../../data/svgRepository';
import { ChemDiagramImage } from '../../components/ChemDiagramImage';
import { hapticLight } from '../../utils/telegram';
import { pluralSteps } from '../../pdf/pdfExporter';

interface MoleculeGalleryCardProps {
  item: CatalogItem;
  layout: 'gallery' | 'list';
  isFavorite: boolean;
  isCompleted: boolean;
  isDark: boolean;
  adaptiveDark: boolean;
  useSvg?: boolean;
  isHighlighted?: boolean;
  reactionLevel?: number;
  trailingBadge?: string | null;
  trailingBadgeColor?: string;
  onToggleFavorite: (path: string) => void;
  onToggleCompleted: (path: string) => void;
  onOpen: (item: CatalogItem) => void;
  cardRef?: (el: HTMLDivElement | null) => void;
}

export const MoleculeGalleryCard: React.FC<MoleculeGalleryCardProps> = React.memo(({
  item,
  layout,
  isFavorite,
  isCompleted,
  isDark,
  adaptiveDark,
  useSvg = false,
  isHighlighted = false,
  reactionLevel,
  trailingBadge = null,
  trailingBadgeColor,
  onToggleFavorite,
  onToggleCompleted,
  onOpen,
  cardRef,
}) => {
  const [preview, setPreview] = useState<ChemBitmap | undefined>(() =>
    repository.getCachedPreview(item.path),
  );
  const [svgTuple, setSvgTuple] = useState<SvgMoleculeTuple | undefined>(() =>
    useSvg ? svgRepository.getCachedTargetSvg(item.path) : undefined,
  );

  useEffect(() => {
    if (!useSvg) {
      setSvgTuple(undefined);
      return;
    }
    const cached = svgRepository.getCachedTargetSvg(item.path);
    if (cached) {
      setSvgTuple(cached);
      return;
    }
    const controller = new AbortController();
    svgRepository
      .loadTargetSvg(item.path, { signal: controller.signal })
      .then((tup) => {
        if (!controller.signal.aborted && tup) {
          setSvgTuple(tup);
        }
      });
    return () => {
      controller.abort();
    };
  }, [item.path, useSvg]);

  useEffect(() => {
    const cached = repository.getCachedPreview(item.path);
    if (cached) {
      setPreview(cached);
      return;
    }

    const controller = new AbortController();
    repository
      .loadTargetPreview(item.path, {
        signal: controller.signal,
        priority: isHighlighted ? 'high' : 'normal',
      })
      .then((bmp) => {
        if (!controller.signal.aborted && bmp) {
          setPreview(bmp);
        }
      });

    return () => {
      controller.abort();
    };
  }, [item.path, isHighlighted]);

  if (layout === 'list') {
    const subtitle = [item.author, item.year, `${item.stepCount} ${pluralSteps(item.stepCount)}`].filter(Boolean).join(' · ');
    return (
      <div
        ref={cardRef}
        role="button"
        tabIndex={0}
        onClick={() => {
          hapticLight();
          onOpen(item);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(item);
          }
        }}
        style={trailingBadgeColor ? { borderColor: trailingBadgeColor, boxShadow: 'none' } : undefined}
      className={`v2-mol-row ${isCompleted ? 'completed' : ''} ${isHighlighted ? 'highlighted' : ''}`}
      >
        <div className="v2-mol-row-thumb">
          {preview || (useSvg && svgTuple) ? (
            <ChemDiagramImage
              chem={preview}
              svgTuple={useSvg ? svgTuple : null}
              alt={item.displayTitle}
              isDark={isDark}
              adaptiveDark={adaptiveDark}
            />
          ) : (
            <FlaskConical size={20} style={{ opacity: 0.28 }} />
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div className="v2-mol-title" style={{ fontSize: 14.5, WebkitLineClamp: 1 }}>
            {item.displayTitle}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {subtitle && (
              <span style={{ fontSize: 12, color: 'var(--v2-ink-muted)' }}>{subtitle}</span>
            )}
            {trailingBadge && (
              <span
                title={trailingBadge}
                className="v2-stage-badge rxn-badge"
                style={{
                  ...(trailingBadgeColor
                    ? {
                        color: trailingBadgeColor,
                        border: `1px solid ${trailingBadgeColor}66`,
                        background: `${trailingBadgeColor}${isDark ? '22' : '12'}`,
                      }
                    : {}),
                  padding: '1px 7px',
                  fontSize: 10.5,
                }}
              >
                {trailingBadge}
              </span>
            )}
            {item.isDrug && (
              <span className="v2-tag-drug">
                <Pill size={11} style={{ flexShrink: 0 }} />
                <span>{item.drug}</span>
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="v2-mini-action"
            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            onClick={(e) => {
              e.stopPropagation();
              hapticLight();
              onToggleFavorite(item.path);
            }}
          >
            <Heart
              size={16}
              color={isFavorite ? 'var(--v2-rose)' : 'currentColor'}
              fill={isFavorite ? 'var(--v2-rose)' : 'none'}
            />
          </button>
          <button
            type="button"
            className="v2-mini-action"
            aria-label={isCompleted ? 'Снять отметку' : 'Отметить изученным'}
            onClick={(e) => {
              e.stopPropagation();
              hapticLight();
              onToggleCompleted(item.path);
            }}
          >
            {isCompleted ? (
              <CheckCircle2 size={16} color="var(--v2-teal)" />
            ) : (
              <Circle size={16} />
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      onClick={() => {
        hapticLight();
        onOpen(item);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      style={trailingBadgeColor ? { borderColor: trailingBadgeColor, boxShadow: 'none' } : undefined}
      className={`v2-mol-card ${isCompleted ? 'completed' : ''} ${isHighlighted ? 'highlighted' : ''}`}
    >
      <div className="v2-mol-plate">
        <div className="v2-mol-floating-badges">
          {item.isDrug && (
            <span className="v2-tag-drug">
              <Pill size={11} style={{ flexShrink: 0 }} />
              <span>{item.drug}</span>
            </span>
          )}
          {trailingBadge && (
            <span
              title={trailingBadge}
              className="v2-stage-badge rxn-badge"
              style={{
                ...(trailingBadgeColor
                  ? {
                      color: trailingBadgeColor,
                      border: `1px solid ${trailingBadgeColor}66`,
                      background: `${trailingBadgeColor}${isDark ? '22' : '12'}`,
                    }
                  : {}),
                padding: '2px 7px',
                fontSize: 10.5,
              }}
            >
              {trailingBadge}
            </span>
          )}
        </div>

        <div className="v2-mol-floating-actions">
          <button
            type="button"
            className="v2-mini-action"
            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            onClick={(e) => {
              e.stopPropagation();
              hapticLight();
              onToggleFavorite(item.path);
            }}
          >
            <Heart
              size={15}
              color={isFavorite ? 'var(--v2-rose)' : 'currentColor'}
              fill={isFavorite ? 'var(--v2-rose)' : 'none'}
            />
          </button>
          <button
            type="button"
            className="v2-mini-action"
            aria-label={isCompleted ? 'Снять отметку' : 'Отметить изученным'}
            onClick={(e) => {
              e.stopPropagation();
              hapticLight();
              onToggleCompleted(item.path);
            }}
          >
            {isCompleted ? (
              <CheckCircle2 size={15} color="var(--v2-teal)" />
            ) : (
              <Circle size={15} />
            )}
          </button>
        </div>

        {preview || (useSvg && svgTuple) ? (
          <ChemDiagramImage
            chem={preview}
            svgTuple={useSvg ? svgTuple : null}
            alt={item.displayTitle}
            isDark={isDark}
            adaptiveDark={adaptiveDark}
          />
        ) : (
          <FlaskConical size={28} style={{ opacity: 0.22 }} />
        )}
      </div>

      <div className="v2-mol-body">
        <div className="v2-mol-title">{item.displayTitle}</div>
        <div className="v2-mol-sub">
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.author || 'Полный синтез'}
          </span>
          <span className="v2-mol-steps">{item.stepCount} {pluralSteps(item.stepCount)}</span>
          {item.year && <span className="v2-tag-year">{item.year}</span>}
        </div>
      </div>
    </div>
  );
});
