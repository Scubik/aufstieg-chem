import React, { useEffect, useRef } from 'react';
import type { ElementShape, ElementVisualKind } from '../../data/galaxies';
import { getElementPixelSprite } from '../../components/pixelElementSprites';

interface ElementPixelIconProps {
  visualKind: ElementVisualKind;
  shape: ElementShape;
  colors: [string, string, string];
  isDark?: boolean;
  size?: number;
  className?: string;
}

export const ElementPixelIcon: React.FC<ElementPixelIconProps> = React.memo(({
  visualKind,
  shape,
  colors,
  isDark = false,
  size = 34,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const sprite = getElementPixelSprite(visualKind, shape, colors, false);
    c.width = sprite.width;
    c.height = sprite.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, 0, 0);
  }, [visualKind, shape, colors, isDark]);

  return (
    <canvas
      ref={canvasRef}
      className={`v2-pixel-sprite ${className}`}
      style={{
        width: size,
        height: size,
        imageRendering: 'pixelated',
      }}
      aria-hidden="true"
    />
  );
});
