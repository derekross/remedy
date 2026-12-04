import { describe, expect, it } from 'vitest';

import { innKey, innList, prettyMedicineKey, sameMedicine } from './medicineKey';

describe('medicine keys', () => {
  it('drops salts, splits combinations and ignores order', () => {
    expect(innList('Nebivolol hydrochloride / Hydrochlorothiazide')).toEqual(['nebivolol', 'hydrochlorothiazide']);
    expect(innKey(['nebivolol', 'hydrochlorothiazide'])).toBe(innKey(['Hydrochlorothiazide', 'nebivolol HCl']));
    expect(innList('losartan potassium', ['losartan'])).toEqual(['losartan']);
    expect(innList('sodium valproate')).toEqual(['sodium valproate']);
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
