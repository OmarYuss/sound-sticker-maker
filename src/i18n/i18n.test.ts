import { expect, test } from 'vitest';
import { pickLanguage, strings } from '.';

const flatten = (value: object, prefix = ''): string[] =>
  Object.entries(value).flatMap(([key, item]) =>
    typeof item === 'object' ? flatten(item, `${prefix}${key}.`) : [`${prefix}${key}:${/\{n\}/.test(item)}`],
  );

test('all languages have the same strings and placeholders', () => {
  const expected = flatten(strings.en).sort();
  expect(flatten(strings.ar).sort()).toEqual(expected);
  expect(flatten(strings.he).sort()).toEqual(expected);
});

test('picks a saved language, then the browser language, then Arabic', () => {
  expect(pickLanguage('he', ['en-US'])).toBe('he');
  expect(pickLanguage(null, ['fr-FR', 'iw-IL'])).toBe('he');
  expect(pickLanguage('xx', ['fr-FR'])).toBe('ar');
});
