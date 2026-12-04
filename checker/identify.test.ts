import { describe, expect, it } from 'vitest';

import { identifyResult } from './identify.ts';
import { REG } from './fixtures.test-helpers.ts';

describe('identifyResult', () => {
  it('fills the Need form from the Ministry list: key, names, registered strengths and forms', () => {
    const r = identifyResult({ readable: true, brand: 'Nebilet Plus', ingredient: 'nebivolol', ingredients: ['nebivolol', 'hydrochlorothiazide'], strength: '5mg/12.5mg', form: 'tablet' }, REG);
    expect(r).toMatchObject({ found: true, ingredient: 'hydrochlorothiazide + nebivolol', brand: 'NEBILET PLUS', brandKey: 'nebilet plus', strength: '5mg/12.5mg', form: 'tablet' });
    expect(r.found && r.products).toEqual([{ strength: '5mg/12.5mg', form: 'tablet' }, { strength: '5mg/25mg', form: 'tablet' }]);
  });
  it('leaves strength and form empty when the brand has no such product', () => {
    expect(identifyResult({ readable: true, brand: 'Panadol', ingredient: 'paracetamol', strength: '9999 mg', form: 'spaceship' }, REG))
      .toMatchObject({ found: true, ingredient: 'paracetamol', strength: null, form: null });
  });
  it('says unreadable when nothing could be read', () => {
    expect(identifyResult(undefined, REG)).toEqual({ found: false, reason: 'unreadable' });
    expect(identifyResult({ readable: false, ingredient: 'paracetamol' }, REG)).toEqual({ found: false, reason: 'unreadable' });
  });
  it('refuses controlled medicines, including registered combinations', () => {
    expect(identifyResult({ readable: true, brand: 'Solpadeine', ingredient: 'paracetamol', ingredients: ['paracetamol', 'codeine phosphate'] }, REG))
      .toEqual({ found: false, reason: 'controlled' });
  });
  it('names a medicine that is not on the Ministry lists, and fails closed without them', () => {
    expect(identifyResult({ readable: true, brand: 'Zyrtec', ingredient: 'cetirizine' }, REG)).toEqual({ found: false, reason: 'not_listed', name: 'Zyrtec' });
    expect(identifyResult({ readable: true, brand: 'Nebilet Plus', ingredient: 'nebivolol' }, undefined)).toEqual({ found: false, reason: 'unavailable' });
  });
});
