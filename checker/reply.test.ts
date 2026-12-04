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

import { packagingProblem, readCondition, realOpeningSigns } from './reply.ts';

describe('realOpeningSigns', () => {
  it('drops reassurances the model lists as signs', () => {
    expect(realOpeningSigns(['closing flap intact', 'no signs of opening', 'not opened', 'opening flap glued shut', 'none'])).toEqual([]);
  });
  it('keeps real opening evidence, even next to a reassurance', () => {
    expect(realOpeningSigns(['opening flap torn'])).toEqual(['opening flap torn']);
    expect(realOpeningSigns(['seal intact, but flap re-glued'])).toEqual(['seal intact, but flap re-glued']);
    expect(realOpeningSigns(['not opened, but two blister pockets empty'])).toHaveLength(1);
    expect(realOpeningSigns(['seal sticker broken'])).toEqual(['seal sticker broken']);
  });
  it('still drops wear', () => {
    expect(realOpeningSigns(['scuffed corner', 'creased box'])).toEqual([]);
  });
  it('ignores outer-box-only damage without hiding medication-seal evidence', () => {
    expect(realOpeningSigns(['outer box open', 'box flap torn', 'retail package tape cut'])).toEqual([]);
    expect(realOpeningSigns([
      'outer box open and bottle foil punctured',
      'box damaged and medication seal broken',
      'outer box open with loose pills',
      'blister pocket empty',
      'no bottle seal',
    ])).toEqual([
      'outer box open and bottle foil punctured',
      'box damaged and medication seal broken',
      'outer box open with loose pills',
      'blister pocket empty',
      'no bottle seal',
    ]);
  });
});

describe('packagingProblem', () => {
  const ok = { seal: 'intact' as const, contents: 'cannot_tell' as const, openingSigns: [] };
  it('approves an intact medication seal (contents unseen is fine)', () => {
    expect(packagingProblem(ok)).toBeNull();
  });
  it('requires a clearer medication-and-seal photo when the seal is unclear', () => {
    expect(packagingProblem({ ...ok, seal: 'cannot_tell' })).toMatch(/medication and its regular or foil seal visible together/);
  });
  it('rejects on evidence', () => {
    expect(packagingProblem({ ...ok, seal: 'opened' })).toMatch(/looks opened/);
    expect(packagingProblem({ ...ok, contents: 'used' })).toMatch(/used/);
    expect(packagingProblem({ ...ok, openingSigns: ['bottle foil torn'] })).toMatch(/bottle foil torn/);
  });
  it('reads new and legacy model keys', () => {
    expect(readCondition({ seal: 'Intact', contents: 'cannot_tell' })).toEqual({ seal: 'intact', contents: 'cannot_tell' });
    expect(readCondition({ sealed: true, unused: false })).toEqual({ seal: 'intact', contents: 'cannot_tell' });
    expect(readCondition({})).toEqual({ seal: 'cannot_tell', contents: 'cannot_tell' });
  });
});

describe('backpack wear', () => {
  it('treats torn or crushed corners and edges as wear', () => {
    expect(realOpeningSigns(['small tear on the top corner', 'torn corner', 'frayed edge, slightly ripped', 'crushed side of the box'])).toEqual([]);
  });
  it('still rejects damage to the flap, seal, tape or medicine', () => {
    expect(realOpeningSigns(['torn flap at the corner'])).toEqual(['torn flap at the corner']);
    expect(realOpeningSigns(['tape cut along the edge'])).toEqual(['tape cut along the edge']);
    expect(realOpeningSigns(['blister pocket empty'])).toEqual(['blister pocket empty']);
  });
});
