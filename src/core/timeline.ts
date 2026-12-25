import { MAX_SECONDS, MIN_SECONDS, type Trim } from './trim';

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Seconds visible between the edges of the timeline. */
export const windowSpan = (duration: number) => Math.min(MAX_SECONDS, duration);

export function dragStart(trim: Trim, time: number, windowStart: number): Trim {
  const end = trim.start + trim.length;
  const start = clamp(time, Math.max(0, windowStart, end - MAX_SECONDS), Math.max(0, end - MIN_SECONDS));
  return { start, length: end - start };
}

export function dragEnd(trim: Trim, time: number, windowStart: number, duration: number): Trim {
  const limit = Math.min(duration, windowStart + windowSpan(duration), trim.start + MAX_SECONDS);
  const end = clamp(time, Math.min(limit, trim.start + MIN_SECONDS), limit);
  return { start: trim.start, length: end - trim.start };
}

/** Evenly spaced thumbnails that touch the visible range, with one screen of margin on each side. */
export function visibleThumbs(windowStart: number, span: number, step: number, duration: number): number[] {
  const first = Math.max(0, Math.floor((windowStart - span) / step));
  const last = Math.min(Math.ceil(duration / step) - 1, Math.floor((windowStart + span * 2) / step));
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}
