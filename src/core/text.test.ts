import { expect, test } from 'vitest';
import { NO_TEXT, direction, layoutText, wrap } from './text';

const perLetter = (line: string, font: number) => line.length * font * 0.5;

test('finds the direction from the first letter', () => {
  expect(direction('مرحبا hello')).toBe('rtl');
  expect(direction('123 שלום')).toBe('rtl');
  expect(direction('hello مرحبا')).toBe('ltr');
  expect(direction('😂 !!')).toBe('ltr');
});

test('wraps between words and keeps typed line breaks', () => {
  expect(wrap('one two three', 7, (line) => line.length)).toEqual(['one two', 'three']);
  expect(wrap(' a\n\nb  c ', 9, (line) => line.length)).toEqual(['a', 'b c']);
});

test('shrinks a long word instead of splitting it', () => {
  const word = 'مستشفياتهمالكبيرة';
  const layout = layoutText({ ...NO_TEXT, value: word, size: 0.3 }, 512, perLetter)!;
  expect(layout.lines).toEqual([word]);
  expect(layout.width).toBeLessThanOrEqual(512 * 0.92);
});

test('keeps the text inside the sticker', () => {
  const layout = layoutText({ ...NO_TEXT, value: 'hello', x: 2, y: 2 }, 512, perLetter)!;
  expect(layout.x + layout.width / 2).toBeLessThanOrEqual(512);
  expect(layout.y + layout.height / 2).toBeLessThanOrEqual(512);
});

test('ignores blank text', () => {
  expect(layoutText({ ...NO_TEXT, value: '  \n ' }, 512, perLetter)).toBeNull();
});
