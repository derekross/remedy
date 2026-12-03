import { describe, expect, it } from 'vitest';

import { jsonObjectIn } from './reply.ts';

describe('jsonObjectIn', () => {
  it('reads a JSON object, also inside prose or a code fence', () => {
    expect(jsonObjectIn('{"sealed":true}')).toEqual({ sealed: true });
    expect(jsonObjectIn('Here you go:\n```json\n{"sealed":false}\n```')).toEqual({ sealed: false });
  });
  it('returns undefined instead of throwing on unusable replies', () => {
    expect(jsonObjectIn('')).toBeUndefined();
    expect(jsonObjectIn('I cannot read this box.')).toBeUndefined();
    expect(jsonObjectIn('{"sealed": tru')).toBeUndefined();
    expect(jsonObjectIn('[1,2]')).toBeUndefined();
  });
});

import { tamperSigns } from './reply.ts';

describe('tamperSigns', () => {
  it('drops cosmetic wear', () => {
    expect(tamperSigns(['minor scuffing/wear on bottom edge of box', 'crease on the front', 'dented corner', 'pharmacy price sticker', 'edges appear slightly worn'])).toEqual([]);
  });
  it('keeps real opening signs, also when wear words appear', () => {
    expect(tamperSigns(['torn flap', 'seal sticker broken', 'torn corner', 'empty blister', 'flap lifted and creased', 'cut tape'])).toHaveLength(6);
  });
  it('drops "no seal sticker visible": many boxes never had one', () => {
    expect(tamperSigns(['no visible factory seal or tamper band, edges appear slightly worn', 'no tamper band', 'No seal sticker visible'])).toEqual([]);
    expect(tamperSigns(['seal sticker missing, flap torn'])).toEqual(['seal sticker missing, flap torn']);
  });
  it('keeps signs it does not recognise (fail closed)', () => {
    expect(tamperSigns(['glue residue on the flap'])).toEqual(['glue residue on the flap']);
  });
});
