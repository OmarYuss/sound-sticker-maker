export const MAX_SECONDS = 5;
export const MIN_SECONDS = 0.5;

export interface Trim {
  start: number;
  length: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function maxLength(duration: number): number {
  return Math.min(MAX_SECONDS, duration);
}

export function clampTrim(duration: number, trim: Trim): Trim {
  const longest = maxLength(duration);
  const length = clamp(trim.length, Math.min(MIN_SECONDS, longest), longest);
  return { start: clamp(trim.start, 0, Math.max(0, duration - length)), length };
}
