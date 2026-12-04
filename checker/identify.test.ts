import { describe, expect, it } from 'vitest';

import { cardFor, identifyResult, matchStrength } from './identify.ts';
import { SEED_CARDS } from '../src/lib/remedy/medicineCards.ts';

const para = SEED_CARDS.find((c) => c.ingredient === 'paracetamol')!;

describe('identifyResult', () => {
  it('fills the form from the medicine list, not the model', () => {
    const r = identifyResult({ readable: true, brand: 'Tylenol', ingredient: 'Paracetamol', ingredients: ['paracetamol'], strength: '500mg', form: 'Tablet' });
    expect(r).toMatchObject({ found: true, ingredient: 'paracetamol', nameEn: para.nameEn, brand: 'Tylenol', form: 'tablet' });
    expect(r.found && r.strength).toBe(para.strengths.find((s) => s.replace(/\s/g, '') === '500mg') ?? null);
  });
  it('maps a brand when the ingredient is missing', () => {
    expect(identifyResult({ readable: true, brand: para.brands[0], ingredient: null, ingredients: [] })).toMatchObject({ found: true, ingredient: 'paracetamol' });
  });
  it('leaves strength and form empty when the card has no such option', () => {
    const r = identifyResult({ readable: true, ingredient: 'paracetamol', strength: '9999 mg', form: 'spaceship' });
    expect(r).toMatchObject({ found: true, strength: null, form: null });
  });
  it('says unreadable when nothing could be read', () => {
    expect(identifyResult(undefined)).toEqual({ found: false, reason: 'unreadable' });
    expect(identifyResult({ readable: false, ingredient: 'paracetamol' })).toEqual({ found: false, reason: 'unreadable' });
    expect(identifyResult({ readable: true, ingredient: null, brand: null, ingredients: [] })).toEqual({ found: false, reason: 'unreadable' });
  });
  it('refuses controlled medicines, including combinations', () => {
    expect(identifyResult({ readable: true, ingredient: 'paracetamol', ingredients: ['paracetamol', 'codeine phosphate'] })).toEqual({ found: false, reason: 'controlled' });
  });
  it('names a medicine that is not on the list', () => {
    expect(identifyResult({ readable: true, brand: 'Zzyzxol', ingredient: 'zzyzxamine' })).toEqual({ found: false, reason: 'not_listed', name: 'Zzyzxol' });
  });
});

describe('matchStrength / cardFor', () => {
  it('normalises spacing and case', () => {
    const s = para.strengths[0];
    expect(matchStrength(s.replace(/\s/g, '').toUpperCase(), para)).toBe(s);
    expect(matchStrength(null, para)).toBeNull();
  });
  it('matches a brand case-insensitively', () => {
    expect(cardFor(null, para.brands[0].toUpperCase())?.ingredient).toBe('paracetamol');
    expect(cardFor(null, null)).toBeUndefined();
  });
});
