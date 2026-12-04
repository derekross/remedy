import { describe, expect, it } from 'vitest';

import { allowedMedicine, brandChoice, keyForBrand } from './allow.ts';
import { REG } from './fixtures.test-helpers.ts';

const read = (o: Partial<Parameters<typeof allowedMedicine>[0]>) =>
  ({ brand: null, ingredient: null, ingredients: [], strength: null, form: null, ...o });

describe('allowedMedicine (the Ministry list is the only allow list)', () => {
  it('accepts a registered combination brand, keyed by its ingredients in any order', () => {
    const a = allowedMedicine(read({ brand: 'Nebilet Plus', ingredient: 'nebivolol', ingredients: ['Nebivolol hydrochloride', 'hydrochlorothiazide'], strength: '5 mg/12.5 mg', form: 'tablet' }), REG);
    expect(a).toMatchObject({ ok: true, key: 'hydrochlorothiazide + nebivolol', brand: 'nebilet plus', nameEn: 'Hydrochlorothiazide + Nebivolol' });
    const b = allowedMedicine(read({ brand: 'NEBILET PLUS', ingredients: ['hydrochlorothiazide', 'nebivolol'] }), REG);
    expect(b.ok && b.key).toBe('hydrochlorothiazide + nebivolol');
  });
  it('uses a seed card only for translations', () => {
    const a = allowedMedicine(read({ brand: 'Panadol', ingredient: 'paracetamol', ingredients: ['paracetamol'], strength: '500 mg' }), REG);
    expect(a).toMatchObject({ ok: true, key: 'paracetamol', nameAr: 'باراسيتامول' });
  });
  it('refuses a seed-card medicine whose brand is not on the Ministry lists', () => {
    expect(allowedMedicine(read({ brand: 'Tylenol', ingredient: 'paracetamol', ingredients: ['paracetamol'] }), REG))
      .toEqual({ ok: false, reason: 'not_listed', name: 'Tylenol' });
  });
  it('accepts a registered brand at another strength (the brand is on the list)', () => {
    expect(allowedMedicine(read({ brand: 'Nebilet', ingredients: ['nebivolol'], strength: '10 mg' }), REG)).toMatchObject({ ok: true, key: 'nebivolol' });
  });
  it('keys by brand when no ingredient was read, or by a seed card brand', () => {
    expect(allowedMedicine(read({ brand: 'Nebilet Plus' }), REG)).toMatchObject({ ok: true, key: 'brand:nebilet plus', nameEn: 'Nebilet Plus' });
    expect(allowedMedicine(read({ brand: 'Panadol' }), REG)).toMatchObject({ ok: true, key: 'paracetamol' });
  });
  it('blocks controlled medicines even when registered, by ingredient or brand words', () => {
    expect(allowedMedicine(read({ brand: 'Solpadeine', ingredients: ['paracetamol', 'codeine phosphate'] }), REG)).toMatchObject({ ok: false, reason: 'controlled' });
    expect(allowedMedicine(read({ brand: 'Paracetamol Codeine' }), REG)).toMatchObject({ ok: false, reason: 'controlled' });
  });
  it('fails closed without the list, and refuses unknown or nameless medicines', () => {
    expect(allowedMedicine(read({ brand: 'Nebilet Plus', ingredients: ['nebivolol'] }), undefined)).toEqual({ ok: false, reason: 'unavailable' });
    expect(allowedMedicine(read({ brand: 'Zzyzxol', ingredients: ['zzyzxamine'] }), REG)).toEqual({ ok: false, reason: 'not_listed', name: 'Zzyzxol' });
    expect(allowedMedicine(read({ ingredients: ['nebivolol'] }), REG)).toEqual({ ok: false, reason: 'not_listed', name: 'nebivolol' });
    expect(allowedMedicine(read({}), REG)).toEqual({ ok: false, reason: 'unreadable' });
  });
});

describe('keyForBrand', () => {
  it('maps a seed card brand to its ingredient, anything else to a brand key', () => {
    expect(keyForBrand('PANADOL').key).toBe('paracetamol');
    expect(keyForBrand('NEBILET PLUS').key).toBe('brand:nebilet plus');
  });
});

describe('brandChoice (a brand picked from the Ministry list for a need)', () => {
  it('keys the need by the ingredients the model knows for the brand', () => {
    expect(brandChoice(REG, 'NEBILET PLUS', ['nebivolol', 'hydrochlorothiazide'])).toMatchObject({
      ok: true, choice: { ingredient: 'hydrochlorothiazide + nebivolol', brand: 'NEBILET PLUS', brandKey: 'nebilet plus', products: [{ strength: '5mg/12.5mg', form: 'tablet' }, { strength: '5mg/25mg', form: 'tablet' }] },
    });
    expect(brandChoice(REG, 'PANADOL', ['paracetamol'])).toMatchObject({ ok: true, choice: { ingredient: 'paracetamol', nameAr: 'باراسيتامول' } });
  });
  it('refuses a registered brand whose ingredients are controlled', () => {
    expect(brandChoice(REG, 'SOLPADEINE', ['paracetamol', 'codeine phosphate', 'caffeine'])).toMatchObject({ ok: false, reason: 'controlled' });
  });
  it('falls back to the brand key when the model does not know the brand', () => {
    expect(brandChoice(REG, 'NEBILET', null)).toMatchObject({ ok: true, choice: { ingredient: 'brand:nebilet', nameEn: 'Nebilet' } });
  });
  it('refuses brands not on the list, and everything without the list', () => {
    expect(brandChoice(REG, 'ALEVE', ['naproxen'])).toEqual({ ok: false, reason: 'not_listed', name: 'ALEVE' });
    expect(brandChoice(undefined, 'NEBILET', ['nebivolol'])).toEqual({ ok: false, reason: 'unavailable' });
  });
});
