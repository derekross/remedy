import { describe, expect, it } from 'vitest';

import { allowedMedicine, brandChoice, genericChoices, type Lists } from './allow.ts';
import { buildIndex } from './ingredients.ts';
import { parseLaw673, parseOtc } from './rules.ts';
import { buildRegistry } from './registry.ts';
import { INNS, LAW673_CSV, OTC_CSV, REG_INN, row } from './fixtures.test-helpers.ts';

const L: Lists = { reg: REG_INN, index: buildIndex(REG_INN, INNS), otc: parseOtc(OTC_CSV, '2018'), law673: parseLaw673(LAW673_CSV, '2019') };
/** Plus plain codeine (CODEINUM) and a listed brand nobody knew the ingredients of (123 COLD AND FLU). */
const REG_C = buildRegistry('2026-11-11', [...[...REG_INN.byBrand.values()].flat(), row('CODEINUM', '15mg', 'Tablet'), row('123 COLD AND FLU', '', 'Tablet')]);
const INNS_C = new Map([...INNS, ['CODEINUM', ['codeine']], ['123 COLD AND FLU', null]] as [string, string[] | null][]);
const LC: Lists = { ...L, reg: REG_C, index: buildIndex(REG_C, INNS_C) };
const read = (o: Partial<Parameters<typeof allowedMedicine>[0]>) =>
  ({ brand: null, ingredient: null, ingredients: [], strength: null, form: null, ...o });

describe('allowedMedicine (Marcel tiers 1 and 2, by active ingredient)', () => {
  it('accepts a US store brand by its ingredient: CVS acetaminophen is paracetamol, which is OTC', () => {
    const a = allowedMedicine(read({ brand: 'CVS Health', ingredient: 'acetaminophen', ingredients: ['acetaminophen'], strength: '500 mg', form: 'tablet' }), L);
    expect(a).toMatchObject({ ok: true, key: 'paracetamol', tier: 'otc', brand: '', nameAr: 'باراسيتامول' });
    expect(a.ok && a.registry).toBeUndefined();
    expect(a.ok && a.products).toEqual([{ strength: '500mg', form: 'tablet' }]);
  });
  it('accepts a prescription medicine whose ingredients match a marketed product, in any order', () => {
    const a = allowedMedicine(read({ brand: 'Nebilet Plus', ingredients: ['Nebivolol hydrochloride', 'hydrochlorothiazide'], strength: '5 mg/12.5 mg', form: 'tablet' }), L);
    expect(a).toMatchObject({ ok: true, key: 'hydrochlorothiazide + nebivolol', tier: 'rx', brand: 'nebilet plus', registry: { status: 'registered' } });
    expect(allowedMedicine(read({ brand: 'Generic Pharma', ingredients: ['nebivolol'] }), L)).toMatchObject({ ok: true, key: 'nebivolol', tier: 'rx' });
  });
  it('needs the exact combination, not each part listed separately', () => {
    // Ibuprofen and paracetamol are each listed; together they are not.
    expect(allowedMedicine(read({ brand: 'Combogesic', ingredients: ['paracetamol', 'ibuprofen'] }), L))
      .toEqual({ ok: false, reason: 'not_listed', name: 'Ibuprofen + Paracetamol' });
  });
  it('allows registered-but-not-marketed medicines as prescription (Derek, 2026-12-04)', () => {
    expect(allowedMedicine(read({ brand: 'Somebrand', ingredients: ['oldamine'] }), L)).toMatchObject({ ok: true, tier: 'rx', key: 'oldamine' });
    expect(allowedMedicine(read({ brand: 'Onlyold' }), L)).toMatchObject({ ok: true, tier: 'rx', registry: { marketed: false } });
    // Still refused: not on any Ministry list.
    expect(allowedMedicine(read({ brand: 'Zorvex', ingredients: ['zorvexamide'] }), L)).toMatchObject({ ok: false, reason: 'not_listed' });
  });
  it('uses the OTC list as the authority for OTC combinations ("Vitamin C" is ascorbic acid)', () => {
    expect(allowedMedicine(read({ brand: 'Any', ingredients: ['acetylcysteine', 'ascorbic acid'] }), L)).toMatchObject({ ok: true, tier: 'otc', key: 'acetylcysteine + ascorbic acid' });
  });
  it('blocks controlled medicines from Law 673 tables 1–3, and from Remedy’s own list as a safety net', () => {
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['codeine phosphate'] }), L)).toMatchObject({ ok: false, reason: 'controlled', controlled: ['codeine'] });
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['methylphenidate'] }), L)).toMatchObject({ ok: false, reason: 'controlled' });
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['chlordiazepoxide'] }), L)).toMatchObject({ ok: false, reason: 'controlled' });
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['tramadol'] }), L)).toMatchObject({ ok: false, reason: 'controlled', controlled: ['tramadol'] });
    expect(allowedMedicine(read({ brand: 'Paracetamol Codeine' }), L)).toMatchObject({ ok: false, reason: 'controlled' });
    // A listed brand read without ingredients: its known ingredients are checked too.
    expect(allowedMedicine(read({ brand: 'Codeinum' }), LC)).toMatchObject({ ok: false, reason: 'controlled' });
    // ...except the exact OTC-list combination (Marcel: OTC list first).
    expect(allowedMedicine(read({ brand: 'Solpadeine' }), L)).toMatchObject({ ok: true, tier: 'otc' });
  });
  it('lets Law 673 table 4 precursors through, noting them', () => {
    expect(allowedMedicine(read({ brand: 'Sudafed', ingredients: ['pseudoephedrine hydrochloride'] }), L)).toMatchObject({ ok: true, tier: 'rx', precursors: ['pseudoephedrine'] });
  });
  it('uses a listed brand’s known ingredients when none were read, else asks for the ingredient panel', () => {
    expect(allowedMedicine(read({ brand: 'Nebilet Plus' }), L)).toMatchObject({ ok: true, key: 'hydrochlorothiazide + nebivolol' });
    expect(allowedMedicine(read({ brand: 'Adol' }), L)).toMatchObject({ ok: true, key: 'paracetamol', tier: 'otc' });
    expect(allowedMedicine(read({ brand: 'CVS Health' }), L)).toEqual({ ok: false, reason: 'no_ingredient', name: 'CVS Health' });
  });
  it('passes a marketed brand the index has not reached yet', () => {
    expect(allowedMedicine(read({ brand: 'Notyet', ingredients: ['newamine'] }), L)).toMatchObject({ ok: true, key: 'newamine', tier: 'rx' });
  });
  it('fails closed without the Ministry list or Law 673, and refuses unknowns', () => {
    expect(allowedMedicine(read({ ingredients: ['nebivolol'] }), { ...L, law673: undefined })).toEqual({ ok: false, reason: 'unavailable' });
    expect(allowedMedicine(read({ ingredients: ['nebivolol'] }), { ...L, reg: undefined })).toEqual({ ok: false, reason: 'unavailable' });
    expect(allowedMedicine(read({ brand: 'Zorvex', ingredients: ['zorvexamide'] }), L)).toEqual({ ok: false, reason: 'not_listed', name: 'Zorvexamide' });
    expect(allowedMedicine(read({}), L)).toEqual({ ok: false, reason: 'unreadable' });
  });
});

describe('brandChoice (a brand picked from the Ministry list for a need)', () => {
  it('keys the need by the indexed ingredients, with the tier', () => {
    expect(brandChoice(L, 'NEBILET PLUS', null)).toMatchObject({
      ok: true, choice: { ingredient: 'hydrochlorothiazide + nebivolol', brand: 'NEBILET PLUS', brandKey: 'nebilet plus', tier: 'rx', products: [{ strength: '5mg/12.5mg', form: 'tablet' }, { strength: '5mg/25mg', form: 'tablet' }] },
    });
    expect(brandChoice(L, 'ADOL', null)).toMatchObject({ ok: true, choice: { ingredient: 'paracetamol', tier: 'otc', nameAr: 'باراسيتامول' } });
  });
  it('refuses a registered brand whose ingredients are controlled', () => {
    expect(brandChoice(LC, 'CODEINUM', null)).toMatchObject({ ok: false, reason: 'controlled' });
    // A codeine combination is fine (Derek: low-dose codeine combinations).
    expect(brandChoice(L, 'CODAPAR', null)).toMatchObject({ ok: true, choice: { tier: 'rx' } });
  });
  it('uses the model’s answer only for a brand not indexed yet, and keys by brand when nobody knows it', () => {
    expect(brandChoice(L, 'NOTYET', ['newamine'])).toMatchObject({ ok: true, choice: { ingredient: 'newamine', tier: 'rx' } });
    expect(brandChoice(L, 'NOTYET', null)).toMatchObject({ ok: true, choice: { ingredient: 'brand:notyet', tier: 'rx' } });
  });
  it('refuses brands not on the list and everything without the lists; not marketed is fine', () => {
    expect(brandChoice(L, 'ALEVE', ['naproxen'])).toEqual({ ok: false, reason: 'not_listed', name: 'ALEVE' });
    expect(brandChoice(L, 'ONLYOLD', null)).toMatchObject({ ok: true, choice: { tier: 'rx' } });
    expect(brandChoice({}, 'NEBILET', ['nebivolol'])).toEqual({ ok: false, reason: 'unavailable' });
  });
});

describe('genericChoices (typing an ingredient in the Need form)', () => {
  it('finds a medicine by its generic name, US names included, never a controlled one', () => {
    expect(genericChoices(L, 'paracetamol').map((m) => m.ingredient)).toEqual(['paracetamol', 'codeine + paracetamol', 'caffeine + codeine + paracetamol']);
    expect(genericChoices(L, 'acetaminophen')[0]).toMatchObject({ ingredient: 'paracetamol', generic: true, brandKey: '', tier: 'otc' });
    expect(genericChoices(L, 'nebiv').map((m) => m.ingredient)).toEqual(['nebivolol', 'hydrochlorothiazide + nebivolol']);
    // Codeine combinations only; plain codeine (CODEINUM) never.
    expect(genericChoices(L, 'codeine').map((m) => m.ingredient)).toEqual(['codeine + paracetamol', 'caffeine + codeine + paracetamol']);
    expect(genericChoices(LC, 'codeine').map((m) => m.ingredient)).not.toContain('codeine');
  });
});

describe('OTC list first (Marcel: Solpadeine is sold without prescription in Lebanon)', () => {
  it('allows exactly the OTC codeine combination, as OTC', () => {
    expect(allowedMedicine(read({ brand: 'Solpadeine', ingredients: ['paracetamol', 'codeine phosphate', 'caffeine'] }), L)).toMatchObject({ ok: true, tier: 'otc', key: 'caffeine + codeine + paracetamol' });
    // Any brand with that exact combination (a store brand abroad) counts too.
    expect(allowedMedicine(read({ brand: 'Store brand', ingredients: ['acetaminophen', 'caffeine', 'codeine'] }), L)).toMatchObject({ ok: true, tier: 'otc' });
    expect(brandChoice(L, 'SOLPADEINE', null)).toMatchObject({ ok: true, choice: { tier: 'otc' } });
  });
  it('allows Ministry-listed codeine combinations as prescription (Derek: low-dose codeine combinations)', () => {
    expect(allowedMedicine(read({ brand: 'Co-codamol', ingredients: ['paracetamol', 'codeine'] }), L)).toMatchObject({ ok: true, tier: 'rx', key: 'codeine + paracetamol' });
    // A listed brand whose ingredients nobody knew (123 COLD AND FLU) passes on the box's own reading.
    expect(allowedMedicine(read({ brand: '123 Cold and Flu', ingredients: ['paracetamol', 'pseudoephedrine', 'chlorphenamine', 'codeine'] }), LC)).toMatchObject({ ok: true, tier: 'rx', registry: { brand: '123 COLD AND FLU' } });
  });
  it('still refuses plain codeine, unlisted codeine combinations, and codeine with another controlled substance', () => {
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['codeine'] }), L)).toMatchObject({ ok: false, reason: 'controlled' });
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['paracetamol', 'caffeine', 'codeine', 'doxylamine'] }), L)).toMatchObject({ ok: false, reason: 'not_listed' });
    expect(allowedMedicine(read({ brand: 'X', ingredients: ['codeine', 'diazepam'] }), L)).toMatchObject({ ok: false, reason: 'controlled', controlled: ['diazepam'] });
  });
});

describe('label vs brand (security review H2, M4)', () => {
  it('refuses a listed brand whose label shares no ingredient with it (relabelled box)', () => {
    expect(allowedMedicine(read({ brand: 'Nebilet', ingredients: ['paracetamol'] }), L)).toMatchObject({ ok: false, reason: 'label_mismatch' });
  });
  it('keeps a real box whose label only partly matches an imperfect index entry', () => {
    expect(allowedMedicine(read({ brand: 'Nebilet Plus', ingredients: ['nebivolol', 'hydrochlorothiazide'] }), L)).toMatchObject({ ok: true });
    expect(allowedMedicine(read({ brand: 'Nebilet Plus', ingredients: ['nebivolol'] }), L)).toMatchObject({ ok: true });
  });
  it('refuses a controlled brand whatever its label claims', () => {
    expect(allowedMedicine(read({ brand: 'Codeinum', ingredients: ['paracetamol'] }), LC)).toMatchObject({ ok: false, reason: 'controlled' });
  });
  it('on a brand with unknown ingredients, needs 3+ actives for the codeine exemption', () => {
    expect(allowedMedicine(read({ brand: '123 Cold and Flu', ingredients: ['codeine', 'guaifenesin'] }), LC)).toMatchObject({ ok: false, reason: 'controlled' });
    expect(allowedMedicine(read({ brand: '123 Cold and Flu', ingredients: ['paracetamol', 'pseudoephedrine', 'chlorphenamine', 'codeine'] }), LC)).toMatchObject({ ok: true, tier: 'rx' });
  });
  it('foreign store brands (not on the lists) are still judged by ingredient alone', () => {
    expect(allowedMedicine(read({ brand: 'CVS Health', ingredients: ['acetaminophen'] }), L)).toMatchObject({ ok: true, tier: 'otc' });
  });
});
