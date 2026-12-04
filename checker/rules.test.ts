import { describe, expect, it } from 'vitest';

import { controlledBy, controlledDiff, parseLaw673, parseOtc, parseOtcIngredients, precursorsIn } from './rules.ts';
import { LAW673_CSV, OTC_CSV } from './fixtures.test-helpers.ts';

const LAW = parseLaw673(LAW673_CSV, '2019');
const names = (xs: string[]) => controlledBy(LAW, xs).map((c) => c.substance);

describe('Law 673 (controlled tier)', () => {
  it('splits tables 1–3 from table 4, and maps printed names to INNs', () => {
    expect(LAW.controlled.map((s) => s.inn)).toEqual(['codeine', 'diazepam', 'methylphenidate', 'chlordiazepoxide']);
    expect(LAW.precursors.map((s) => s.inn)).toEqual(['pseudoephedrine']);
  });
  it('matches substances as whole words, with salts and in combinations', () => {
    expect(names(['codeine phosphate'])).toEqual(['codeine']);
    expect(names(['paracetamol + codeine'])).toEqual(['codeine']);
    expect(names(['Méthylphénidate'])).toEqual(['methylphenidate']);
    expect(names(['dihydrocodeine'])).toEqual(['dihydrocodeine']); // only via Remedy's own list here
    expect(controlledBy(LAW, ['dihydrocodeine'])[0].source).toBe('remedy');
    expect(names(['paracetamol', 'ibuprofen', 'nebivolol'])).toEqual([]);
  });
  it('keeps Remedy’s own list as a safety net (union): tramadol, zolpidem, pregabalin', () => {
    expect(names(['tramadol'])).toEqual(['tramadol']);
    expect(names(['zolpidem tartrate'])).toEqual(['zolpidem']);
    expect(names(['pregabalin'])).toEqual(['pregabalin']);
  });
  it('does not block precursors, but reports them', () => {
    expect(names(['pseudoephedrine'])).toEqual([]);
    expect(precursorsIn(LAW, ['pseudoephedrine'])).toEqual(['pseudoephedrine']);
  });
  it('diffs Remedy’s list against Law 673', () => {
    expect(controlledDiff(LAW).onlyRemedy).toContain('tramadol');
    expect(controlledDiff(LAW).onlyRemedy).not.toContain('codeine');
  });
});

describe('OTC list', () => {
  it('parses ingredients with strengths, line breaks and vitamin names', () => {
    expect(parseOtcIngredients('N-acetylcysteine - 600mg, Vitamin C -\n75mg')).toEqual(['acetylcysteine', 'ascorbic acid']);
    expect(parseOtcIngredients('Paracetamol 500mg, Caffeine 65mg')).toEqual(['paracetamol', 'caffeine']);
    expect(parseOtcIngredients('Vitamin B2 - 15mg, Vitamin B1 -')).toEqual(['riboflavin', 'thiamine']);
    expect(parseOtcIngredients('Diclofenac sodium (diethylamine) -\n10mg/g')).toEqual(['diclofenac']);
    expect(parseOtcIngredients('Diphenhydramine HCl - 13.5mg/5ml,\nSodium citrate - 57mg/5ml, Miconazole nitrate - 2%')).toEqual(['diphenhydramine', 'sodium citrate', 'miconazole']);
  });
  it('indexes OTC combinations and brands', () => {
    const otc = parseOtc(OTC_CSV, '2018');
    expect([...otc.combos.keys()]).toEqual(['paracetamol', 'ibuprofen', 'acetylcysteine + ascorbic acid', 'caffeine + codeine + paracetamol']);
    expect(otc.byBrand.get('ACC LONG')?.combo).toBe('acetylcysteine + ascorbic acid');
  });
});
