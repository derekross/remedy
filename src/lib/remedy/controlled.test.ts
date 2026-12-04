import { describe, expect, it } from 'vitest';

import { controlledIngredients } from './controlled.ts';

describe('controlledIngredients', () => {
  it('passes everyday medicines', () => {
    expect(controlledIngredients(['paracetamol'])).toEqual([]);
    expect(controlledIngredients(['ibuprofen', 'paracetamol', 'caffeine'])).toEqual([]);
    expect(controlledIngredients(['amoxicillin', 'clavulanic acid'])).toEqual([]);
    expect(controlledIngredients([null, undefined, ''])).toEqual([]);
  });
  it('catches controlled ingredients, salts and combinations', () => {
    expect(controlledIngredients(['paracetamol', 'codeine phosphate'])).toEqual(['codeine']);
    expect(controlledIngredients(['Paracetamol + Codeine'])).toEqual(['codeine']);
    expect(controlledIngredients(['TRAMADOL HYDROCHLORIDE'])).toEqual(['tramadol']);
    expect(controlledIngredients(['Alprazolam'])).toEqual(['alprazolam']);
    expect(controlledIngredients(['pregabalin'])).toEqual(['pregabalin']);
  });
  it('matches whole words only', () => {
    expect(controlledIngredients(['dihydrocodeine'])).toEqual(['dihydrocodeine']);
    expect(controlledIngredients(['methadone'])).toEqual(['methadone']);
    expect(controlledIngredients(['noscapine'])).toEqual([]);
  });
});
