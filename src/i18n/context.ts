import { createContext } from 'react';

import { DEFAULT_LANG, LANGUAGES, pickLang, translate, type Key, type Lang, type PerLanguage, type Vars } from './core';

export interface LanguageContextValue {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  /** 'auto' = follow the phone's language. */
  choice: Lang | 'auto';
  setLanguage: (lang: Lang | 'auto') => void;
  t: (key: Key, vars?: Vars) => string;
  /** For data with per-language values: `pick({ en: card.nameEn, ar: card.nameAr })`. */
  pick: <T>(values: PerLanguage<T>) => T;
  formatDate: (date: Date | number, opts?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (n: number, opts?: Intl.NumberFormatOptions) => string;
}

/** Default (no provider, e.g. isolated tests): English. */
export const LanguageContext = createContext<LanguageContextValue>({
  lang: DEFAULT_LANG,
  dir: LANGUAGES[DEFAULT_LANG].dir,
  choice: 'auto',
  setLanguage: () => {},
  t: (key, vars) => translate(DEFAULT_LANG, key, vars),
  pick: (values) => pickLang(values, DEFAULT_LANG),
  formatDate: (d, o) => new Intl.DateTimeFormat('en', o).format(d),
  formatNumber: (n, o) => new Intl.NumberFormat('en', o).format(n),
});
