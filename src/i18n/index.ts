import { createContext, useContext } from 'react';
import type { ErrorCode } from '../core/errors';
import ar from './ar.json';
import en from './en.json';
import he from './he.json';

type Strings = typeof en;
export type Key = Exclude<keyof Strings, 'errors'>;
export type Lang = 'ar' | 'he' | 'en';

export const strings: Record<Lang, Strings> = { ar, he, en };
export const LANGUAGES: { code: Lang; name: string; dir: 'rtl' | 'ltr' }[] = [
  { code: 'ar', name: 'العربية', dir: 'rtl' },
  { code: 'he', name: 'עברית', dir: 'rtl' },
  { code: 'en', name: 'English', dir: 'ltr' },
];

const STORAGE_KEY = 'lang';
const isLang = (value: unknown): value is Lang => LANGUAGES.some(({ code }) => code === value);

export function pickLanguage(stored: string | null, preferred: readonly string[]): Lang {
  if (isLang(stored)) return stored;
  return preferred.map((tag) => tag.toLowerCase().split('-')[0].replace('iw', 'he')).find(isLang) ?? 'ar';
}

export function initialLanguage(): Lang {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {}
  return pickLanguage(stored, navigator.languages);
}

export function rememberLanguage(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
}

export function translator(lang: Lang) {
  const t = (key: Key, n?: number | string) => strings[lang][key].replace('{n}', String(n ?? ''));
  const error = (code: ErrorCode) => strings[lang].errors[code];
  return { t, error };
}

export const I18n = createContext(translator('ar'));
export const useI18n = () => useContext(I18n);
