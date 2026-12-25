export const MAX_SECONDS = 5;
export const MAX_PICTURE_SECONDS = 10;
export const MIN_SECONDS = 0.5;

export interface Trim {
  start: number;
  length: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function clampTrim(duration: number, trim: Trim, limit = MAX_SECONDS): Trim {
  const longest = Math.min(limit, duration);
  const length = clamp(trim.length, Math.min(MIN_SECONDS, longest), longest);
  return { start: clamp(trim.start, 0, Math.max(0, duration - length)), length };
}
