import type { CSSProperties } from 'react';
import { toSquare, type Crop, type Size } from '../core/crop';

/** Uses only a transform for movement, so dragging does not trigger layout. */
export function cropStyle(size: Size, crop: Crop): CSSProperties {
  const { left, top, side } = toSquare(size, crop);
  const base = Math.min(size.width, size.height);
  const zoom = base / side;
  return {
    width: `${(size.width / base) * 100}%`,
    height: `${(size.height / base) * 100}%`,
    transform: `translate(${((-left * zoom) / size.width) * 100}%, ${((-top * zoom) / size.height) * 100}%) scale(${zoom})`,
  };
}
