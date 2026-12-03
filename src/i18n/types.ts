/**
 * A message is a string, or plural forms chosen with Intl.PluralRules
 * (Arabic uses zero/one/two/few/many/other; English and French one/other).
 * `{name}` placeholders are filled from the vars passed to t().
 */
export type PluralForms = { other: string } & Partial<Record<'zero' | 'one' | 'two' | 'few' | 'many', string>>;
export type Message = string | PluralForms;
export interface Messages {
  [key: string]: Message | Messages;
}

/** Same keys as the English source, any wording (and any plural forms). */
export type Translation<T> = {
  [K in keyof T]: T[K] extends string ? string : T[K] extends { other: string } ? PluralForms : Translation<T[K]>;
};

/** Dot paths to every message, e.g. "nav.browse". */
export type MessageKey<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string | { other: string } ? `${P}${K}` : MessageKey<T[K], `${P}${K}.`>;
}[keyof T & string];
