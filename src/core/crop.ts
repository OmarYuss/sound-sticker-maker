export const MAX_ZOOM = 4;

export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Square {
  left: number;
  top: number;
  side: number;
}

export const CENTERED: Crop = { zoom: 1, x: 0.5, y: 0.5 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function toSquare(size: Size, crop: Crop): Square {
  const side = Math.min(size.width, size.height) / clamp(crop.zoom, 1, MAX_ZOOM);
  return {
    left: clamp(crop.x, 0, 1) * (size.width - side),
    top: clamp(crop.y, 0, 1) * (size.height - side),
    side,
  };
}

function fromSquare(size: Size, zoom: number, { left, top, side }: Square): Crop {
  const position = (offset: number, slack: number) => (slack > 0 ? clamp(offset / slack, 0, 1) : 0.5);
  return { zoom, x: position(left, size.width - side), y: position(top, size.height - side) };
}

/** dx and dy are fractions of the square preview that the picture was dragged by. */
export function pan(size: Size, crop: Crop, dx: number, dy: number): Crop {
  const square = toSquare(size, crop);
  return fromSquare(size, crop.zoom, {
    ...square,
    left: square.left - dx * square.side,
    top: square.top - dy * square.side,
  });
}

/** focus is the point of the square, as fractions, that stays under the fingers. */
export function zoomTo(size: Size, crop: Crop, zoom: number, focus = { x: 0.5, y: 0.5 }): Crop {
  const next = clamp(zoom, 1, MAX_ZOOM);
  const before = toSquare(size, crop);
  const side = Math.min(size.width, size.height) / next;
  const shrink = before.side - side;
  return fromSquare(size, next, { left: before.left + shrink * focus.x, top: before.top + shrink * focus.y, side });
}

export function toPixels(size: Size, crop: Crop) {
  const square = toSquare(size, crop);
  const side = Math.max(1, Math.round(square.side));
  return {
    left: clamp(Math.round(square.left), 0, size.width - side),
    top: clamp(Math.round(square.top), 0, size.height - side),
    width: side,
    height: side,
  };
}
