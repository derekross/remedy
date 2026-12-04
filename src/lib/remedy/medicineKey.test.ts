import { describe, expect, it } from 'vitest';

import { innKey, innList, prettyMedicineKey, sameMedicine } from './medicineKey';

describe('medicine keys', () => {
  it('drops salts, splits combinations and ignores order', () => {
    expect(innList('Nebivolol hydrochloride / Hydrochlorothiazide')).toEqual(['nebivolol', 'hydrochlorothiazide']);
    expect(innKey(['nebivolol', 'hydrochlorothiazide'])).toBe(innKey(['Hydrochlorothiazide', 'nebivolol HCl']));
    expect(innList('losartan potassium', ['losartan'])).toEqual(['losartan']);
    expect(innList('sodium valproate')).toEqual(['valproic acid']);
  });
  it('maps US, British and French names to the INN, so store brands match Lebanese ones', () => {
    expect(innList('Acetaminophen 500 mg')).toEqual(['paracetamol']);
    expect(innList('albuterol sulfate')).toEqual(['salbutamol']);
    expect(innList('Vitamin C')).toEqual(['ascorbic acid']);
    expect(innKey(['acetaminophen', 'caffeine'])).toBe(innKey(['Caffeine', 'Paracetamol']));
    expect(innList('dextromethorphan HBr')).toEqual(['dextromethorphan']);
    expect(innList('Caffein')).toEqual(['caffeine']);
  });
  it('prints keys for people', () => {
    expect(prettyMedicineKey('hydrochlorothiazide + nebivolol')).toBe('Hydrochlorothiazide + Nebivolol');
    expect(prettyMedicineKey('brand:nebilet plus')).toBe('Nebilet Plus');
  });
  it('matches by key, or by brand when both carry one', () => {
    expect(sameMedicine({ ingredient: 'brand:nebilet plus', brand: 'nebilet plus' }, { ingredient: 'hydrochlorothiazide + nebivolol', brand: 'nebilet plus' })).toBe(true);
    expect(sameMedicine({ ingredient: 'paracetamol' }, { ingredient: 'paracetamol', brand: 'panadol' })).toBe(true);
    expect(sameMedicine({ ingredient: 'brand:a' }, { ingredient: 'brand:b' })).toBe(false);
  });
});
