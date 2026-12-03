import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DirectionProvider } from '@radix-ui/react-direction';

import { detectLanguage, isLang, LANG_STORAGE_KEY, LANGUAGES, pickLang, translate, type Key, type Lang, type PerLanguage, type Vars } from './core';
import { LanguageContext } from './context';

function initialChoice(): Lang | 'auto' {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {
    // storage blocked: use the phone's language
  }
  return 'auto';
}

const phoneLanguage = () => detectLanguage(typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]));

/** Picks the language (saved choice, else the phone's), sets <html lang/dir>, and provides t(). */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<Lang | 'auto'>(initialChoice);
  const [detected, setDetected] = useState<Lang>(phoneLanguage);
  const lang = choice === 'auto' ? detected : choice;
  const dir = LANGUAGES[lang].dir;

  useEffect(() => {
    const onChange = () => setDetected(phoneLanguage());
    window.addEventListener('languagechange', onChange);
    return () => window.removeEventListener('languagechange', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLanguage = useCallback((next: Lang | 'auto') => {
    setChoice(next);
    try {
      if (next === 'auto') localStorage.removeItem(LANG_STORAGE_KEY);
      else localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // not saved; still applies for this visit
    }
  }, []);

  const value = useMemo(
    () => ({
      lang,
      dir,
      choice,
      setLanguage,
      t: (key: Key, vars?: Vars) => translate(lang, key, vars),
      pick: <T,>(values: PerLanguage<T>) => pickLang(values, lang),
      formatDate: (date: Date | number, opts?: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(LANGUAGES[lang].locale, opts).format(date),
      formatNumber: (n: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat(LANGUAGES[lang].locale, opts).format(n),
    }),
    [lang, dir, choice, setLanguage],
  );

  return (
    <LanguageContext.Provider value={value}>
      <DirectionProvider dir={dir}>{children}</DirectionProvider>
    </LanguageContext.Provider>
  );
}
