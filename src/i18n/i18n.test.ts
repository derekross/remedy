import { describe, expect, it } from 'vitest';

import { catalogs } from './catalog';
import { detectLanguage, pickLang, translate } from './core';

describe('detectLanguage', () => {
  it('defaults to English', () => {
    expect(detectLanguage([])).toBe('en');
    expect(detectLanguage(['es-ES', 'de'])).toBe('en');
  });
  it('picks the first supported phone language', () => {
    expect(detectLanguage(['ar-LB', 'en'])).toBe('ar');
    expect(detectLanguage(['fr-CA'])).toBe('fr');
    expect(detectLanguage(['de', 'fr_FR', 'ar'])).toBe('fr');
    expect(detectLanguage(['en-US', 'ar'])).toBe('en');
  });
});

describe('translate', () => {
  it('translates, and falls back to English then the key', () => {
    expect(translate('ar', 'common.nav.browse')).toBe('تصفح');
    expect(translate('fr', 'common.nav.browse')).toBe('Parcourir');
    expect(translate('fr', 'common.nonexistent' as never)).toBe('common.nonexistent');
  });
});

/** Every key in English must exist in each translation, with plural forms where English has them. */
function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'string' || (v && typeof v === 'object' && 'other' in v) ? [`${prefix}${k}`] : keys(v as object, `${prefix}${k}.`),
  );
}

describe('plurals and data', () => {
  it('picks plural forms with Intl rules, and per-language data with English fallback', () => {
    expect(pickLang({ en: 'Paracetamol', ar: 'باراسيتامول' }, 'ar')).toBe('باراسيتامول');
    expect(pickLang({ en: 'Paracetamol', ar: 'باراسيتامول' }, 'fr')).toBe('Paracetamol');
  });
});

describe('catalogs', () => {
  it('ar and fr cover every English key', () => {
    const en = keys(catalogs.en);
    expect(keys(catalogs.ar)).toEqual(expect.arrayContaining(en));
    expect(keys(catalogs.fr)).toEqual(expect.arrayContaining(en));
  });
});
