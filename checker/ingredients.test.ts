import { describe, expect, it, vi } from 'vitest';
import { mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { batchPrompt, buildIndex, buildMissing, indexComplete, indexCsv, loadBrandInns, parseBatch, searchIngredients } from './ingredients.ts';
import { INNS, REG_INN } from './fixtures.test-helpers.ts';

describe('ingredient index', () => {
  it('groups brands by ingredient combination and tracks completeness', () => {
    const ix = buildIndex(REG_INN, INNS);
    expect(ix.combos.get('paracetamol')).toEqual(['PANADOL', 'ADOL']);
    expect(ix.combos.get('hydrochlorothiazide + nebivolol')).toEqual(['NEBILET PLUS']);
    expect(ix.indexed).toBe(9);
    expect(indexComplete(ix)).toBe(false);
  });
  it('searches by ingredient, single-ingredient medicines first', () => {
    const ix = buildIndex(REG_INN, INNS);
    expect(searchIngredients(ix, 'nebi')).toEqual(['nebivolol', 'hydrochlorothiazide + nebivolol']);
    expect(searchIngredients(ix, 'acetaminophen')).toEqual(['paracetamol', 'codeine + paracetamol', 'caffeine + codeine + paracetamol']);
  });
  it('parses numbered batch answers, normalising names and leaving bad entries unanswered', () => {
    expect(parseBatch({ 1: ['Acetaminophen'], 2: null, 3: 'oops', 4: ['Nebivolol HCl', 'hydrochlorothiazide'] }, 4))
      .toEqual([['paracetamol'], null, undefined, ['nebivolol', 'hydrochlorothiazide']]);
    expect(batchPrompt([[REG_INN.byBrand.get('ADOL')![0]]])).toContain('1. "ADOL" | 500mg Tablet');
  });
  it('builds missing brands in batches, saves privately, and exports a review CSV', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'inn-'));
    const brands = new Map(INNS);
    const ask = vi.fn(async () => ({ 1: ['newamine'] }));
    const r = await buildMissing(brands, { stateDir: dir, registry: () => REG_INN, ask, batchSize: 50 });
    expect(r).toEqual({ calls: 1, failed: 0 });
    expect(brands.get('NOTYET')).toEqual(['newamine']);
    expect(loadBrandInns(dir).get('NOTYET')).toEqual(['newamine']);
    expect(statSync(join(dir, '.moph-ingredients.json')).mode & 0o777).toBe(0o600);
    expect(indexCsv(REG_INN, brands)).toContain('NEBILET PLUS,hydrochlorothiazide + nebivolol,marketed');
  });
});
