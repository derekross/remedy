import { describe, expect, it } from 'vitest';

import { appForm, brandKey, brandsInQuestion, brandSummary, buildRegistry, entriesFromCsv, matchBox, parseCsv, strengthMg } from './registry.ts';

const MARKETED = `Code,Registration number,Brand name,Strength,Presentation,Form,Agent,Manufacturer,Country,Public Price LL
3740,78846/98,ADOL,500mg,24,Caplet,Pharmanet,Julphar,United Arab Emirates,81974.39
1341,208895/03,ADOL,250mg/5ml,135ml,"Suspension, alcohol free",Pharmanet,Julphar,United Arab Emirates,192169.48
11,11111/1,PANADOL EXTRA,500mg,24,Tablet,X,GSK,Ireland,1
12,22222/2,AUGMENTIN,1g,14,"Tablet, film coated",X,GSK,UK,1
`;
const NONMARKETED = `Code,Registration number,Brand name,Strength,Presentation,Form,Agent,Manufacturer,Country
9,99999/9,FOOBAR,10mg,30,Tablet,X,Acme,France
`;
const reg = buildRegistry('2026-11-11', [...entriesFromCsv(MARKETED, true), ...entriesFromCsv(NONMARKETED, false)]);

describe('parseCsv', () => {
  it('handles quotes, commas and doubled quotes', () => {
    expect(parseCsv('a,"b, c","d ""e"""\r\n1,2,3\n')).toEqual([['a', 'b, c', 'd "e"'], ['1', '2', '3']]);
  });
});

describe('strengths', () => {
  it('compares in mg', () => {
    expect(strengthMg('500 mg')).toBe(500);
    expect(strengthMg('1 g')).toBe(1000);
    expect(strengthMg('1g')).toBe(strengthMg('1000mg'));
    expect(strengthMg('250mg/5ml')).toBe(250);
    expect(strengthMg('100 mcg/dose')).toBeCloseTo(0.1);
    expect(strengthMg('tablets')).toBeUndefined();
  });
});

describe('matchBox', () => {
  it('finds a marketed brand at its strength, with the registration number', () => {
    expect(matchBox(reg, 'Adol', '500 mg')).toMatchObject({ status: 'registered', marketed: true, regNo: '78846/98' });
    expect(matchBox(reg, 'Adol', '500 mg', 'tablet')).toMatchObject({ regNo: '78846/98', form: 'Caplet' });
    expect(matchBox(reg, 'Adol', '250 mg', 'suspension')).toMatchObject({ regNo: '208895/03' });
    expect(matchBox(reg, 'Augmentin', '1000 mg')).toMatchObject({ status: 'registered', regNo: '22222/2' });
  });
  it('matches a brand with extra words either way', () => {
    expect(matchBox(reg, 'Panadol', '500mg')).toMatchObject({ status: 'registered', brand: 'PANADOL EXTRA' });
  });
  it('knows registered but not marketed', () => {
    expect(matchBox(reg, 'FOOBAR', '10 mg')).toMatchObject({ status: 'registered', marketed: false });
  });
  it('is not_found at another strength, for unknown brands, and unavailable without a registry', () => {
    expect(matchBox(reg, 'ADOL', '1000 mg').status).toBe('not_found');
    expect(matchBox(reg, 'Tylenol', '500 mg').status).toBe('not_found');
    expect(matchBox(reg, null, '500 mg').status).toBe('not_found');
    expect(matchBox(undefined, 'ADOL', '500 mg').status).toBe('unavailable');
  });
});

describe('Assistant sources', () => {
  it('finds brands a question names, as whole words', () => {
    expect(brandsInQuestion(reg, 'Is Adol sold in Lebanon?')).toEqual(['ADOL']);
    expect(brandsInQuestion(reg, 'is panadol extra the same as adol')).toEqual(['PANADOL EXTRA', 'ADOL']);
    expect(brandsInQuestion(reg, 'adolescent medicine')).toEqual([]);
  });
  it('summarises a brand without prices', () => {
    const text = brandSummary(reg, brandKey('ADOL'));
    expect(text).toContain('registered and marketed');
    expect(text).toContain('78846/98');
    expect(text).not.toMatch(/81974|LBP|price/i);
    expect(brandSummary(reg, 'FOOBAR')).toContain('NOT marketed');
  });
});

describe('appForm', () => {
  it('maps MoPH forms, abbreviations included, to the app’s forms', () => {
    expect(appForm('Tablet, film coated')).toBe('tablet');
    expect(appForm('FCT')).toBe('tablet');
    expect(appForm('Suppository')).toBe('suppository');
  });
});
