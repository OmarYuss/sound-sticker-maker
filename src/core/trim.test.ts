import { expect, test } from 'vitest';
import { frameTimes } from './export';
import { MAX_PICTURE_SECONDS, clampTrim } from './trim';

test('limits a clip to five seconds', () => {
  expect(clampTrim(60, { start: 10, length: 30 })).toEqual({ start: 10, length: 5 });
});

test('moves the start back when the clip would pass the end', () => {
  expect(clampTrim(12, { start: 11, length: 5 })).toEqual({ start: 7, length: 5 });
});

test('keeps values inside the video', () => {
  expect(clampTrim(12, { start: -3, length: 0 })).toEqual({ start: 0, length: 0.5 });
});

test('uses the whole video when it is very short', () => {
  expect(clampTrim(0.3, { start: 1, length: 5 })).toEqual({ start: 0, length: 0.3 });
});

test('frame times cover the trim at 30 fps', () => {
  const times = [...frameTimes({ start: 2, length: 5 })];
  expect(times).toHaveLength(150);
  expect(times[0]).toBe(2);
  expect(times[149]).toBeLessThan(7);
});

test('pictures can use a longer limit', () => {
  expect(clampTrim(30, { start: 0, length: 60 }, MAX_PICTURE_SECONDS)).toEqual({ start: 0, length: 10 });
  expect(clampTrim(3, { start: 0, length: 60 }, MAX_PICTURE_SECONDS)).toEqual({ start: 0, length: 3 });
});
