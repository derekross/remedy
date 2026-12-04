import { describe, expect, it } from 'vitest';

import type { Lists } from './allow.ts';
import { identifyResult } from './identify.ts';
import { buildIndex } from './ingredients.ts';
import { parseLaw673, parseOtc } from './rules.ts';
import { INNS, LAW673_CSV, OTC_CSV, REG_INN } from './fixtures.test-helpers.ts';

const L: Lists = { reg: REG_INN, index: buildIndex(REG_INN, INNS), otc: parseOtc(OTC_CSV, '2018'), law673: parseLaw673(LAW673_CSV, '2019') };

describe('identifyResult', () => {
  it('fills the Need form: ingredient key, names, the brand’s listed strengths and forms, and the tier', () => {
    const r = identifyResult({ readable: true, brand: 'Nebilet Plus', ingredient: 'nebivolol', ingredients: ['nebivolol', 'hydrochlorothiazide'], strength: '5mg/12.5mg', form: 'tablet' }, L);
    expect(r).toMatchObject({ found: true, ingredient: 'hydrochlorothiazide + nebivolol', brand: 'NEBILET PLUS', brandKey: 'nebilet plus', strength: '5mg/12.5mg', form: 'tablet', tier: 'rx' });
    expect(r.found && r.products).toEqual([{ strength: '5mg/12.5mg', form: 'tablet' }, { strength: '5mg/25mg', form: 'tablet' }]);
  });
  it('finds a store brand by its active ingredient, with any listed brand’s strengths', () => {
    expect(identifyResult({ readable: true, brand: 'CVS Health', ingredient: 'acetaminophen', strength: '500mg', form: 'tablet' }, L))
      .toMatchObject({ found: true, ingredient: 'paracetamol', brand: 'CVS Health', brandKey: '', tier: 'otc', strength: '500mg', form: 'tablet' });
  });
  it('says unreadable when nothing could be read', () => {
    expect(identifyResult(undefined, L)).toEqual({ found: false, reason: 'unreadable' });
    expect(identifyResult({ readable: false, ingredient: 'paracetamol' }, L)).toEqual({ found: false, reason: 'unreadable' });
  });
  it('refuses controlled medicines', () => {
    expect(identifyResult({ readable: true, brand: 'Co-codamol', ingredient: 'paracetamol', ingredients: ['paracetamol', 'codeine phosphate'] }, L))
      .toEqual({ found: false, reason: 'controlled' });
  });
  it('names an ingredient that is not on the lists, asks for the panel when none was read, and fails closed', () => {
    expect(identifyResult({ readable: true, brand: 'Zorvex', ingredient: 'zorvexamide' }, L)).toEqual({ found: false, reason: 'not_listed', name: 'Zorvexamide' });
    expect(identifyResult({ readable: true, brand: 'CVS Health' }, L)).toEqual({ found: false, reason: 'no_ingredient', name: 'CVS Health' });
    expect(identifyResult({ readable: true, brand: 'Nebilet Plus', ingredient: 'nebivolol' }, {})).toEqual({ found: false, reason: 'unavailable' });
  });
});
