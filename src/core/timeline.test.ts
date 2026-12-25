import { expect, test } from 'vitest';
import { dragEnd, dragStart, visibleThumbs } from './timeline';

test('the start handle keeps the end in place', () => {
  expect(dragStart({ start: 10, length: 4 }, 11.5, 9)).toEqual({ start: 11.5, length: 2.5 });
  expect(dragStart({ start: 10, length: 4 }, 99, 9)).toEqual({ start: 13.5, length: 0.5 });
  expect(dragStart({ start: 10, length: 4 }, 2, 9.5)).toEqual({ start: 9.5, length: 4.5 });
});

test('the end handle stays within five seconds and the video', () => {
  expect(dragEnd({ start: 10, length: 2 }, 99, 10, 60)).toEqual({ start: 10, length: 5 });
  expect(dragEnd({ start: 10, length: 2 }, 0, 10, 60)).toEqual({ start: 10, length: 0.5 });
  expect(dragEnd({ start: 1, length: 1 }, 99, 0, 3)).toEqual({ start: 1, length: 2 });
});

test('a clip shorter than the minimum can not be trimmed', () => {
  expect(dragStart({ start: 0, length: 0.3 }, 0.2, 0)).toEqual({ start: 0, length: 0.3 });
  expect(dragEnd({ start: 0, length: 0.3 }, 0.1, 0, 0.3)).toEqual({ start: 0, length: 0.3 });
});

test('only nearby thumbnails are requested', () => {
  expect(visibleThumbs(0, 5, 1, 60)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(visibleThumbs(57, 5, 1, 60).at(-1)).toBe(59);
  expect(visibleThumbs(1000, 5, 1, 3600)).toHaveLength(16);
});
