import { catalogs, type Catalog } from './catalog';
import type { Message, MessageKey, Messages } from './types';

export const LANGUAGES = {
  en: { name: 'English', dir: 'ltr', locale: 'en' },
  ar: { name: 'العربية', dir: 'rtl', locale: 'ar-u-nu-latn' },
  fr: { name: 'Français', dir: 'ltr', locale: 'fr' },
} as const;

export type Lang = keyof typeof LANGUAGES;
export type Key = MessageKey<Catalog>;
export type Vars = Record<string, string | number>;

export const DEFAULT_LANG: Lang = 'en';
export const LANG_STORAGE_KEY = 'remedy:lang';

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && v in LANGUAGES;

/**
 * English unless the phone prefers a language we support: the first of the
 * user's preferred languages that we have wins ("ar-LB" → ar, "fr-CA" → fr).
 */
export function detectLanguage(preferred: readonly string[]): Lang {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return DEFAULT_LANG;
}

function lookup(messages: Messages, key: string): Message | undefined {
  let node: Message | Messages | undefined = messages;
  for (const part of key.split('.')) {
    if (!node || typeof node === 'string') return undefined;
    node = (node as Messages)[part];
  }
  if (typeof node === 'string') return node;
  if (node && typeof node === 'object' && typeof node.other === 'string') return node as Message;
  return undefined;
}

/** A value given per language in data (medicine names, areas): the current language's, else English. */
export type PerLanguage<T = string> = { en: T } & Partial<Record<Lang, T>>;
export const pickLang = <T,>(values: PerLanguage<T>, lang: Lang): T => values[lang] ?? values.en;

/** Translate `key` into `lang`, falling back to English, then to the key itself. */
export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const msg = lookup(catalogs[lang] as unknown as Messages, key) ?? lookup(catalogs.en as unknown as Messages, key);
  if (msg === undefined) return key;
  let text: string;
  if (typeof msg === 'string') {
    text = msg;
  } else {
    const n = Number(vars?.count ?? 0);
    const rule = new Intl.PluralRules(LANGUAGES[lang].locale).select(n) as keyof typeof msg;
    text = msg[rule] ?? msg.other;
  }
  return vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;
}
