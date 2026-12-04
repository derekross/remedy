import { describe, expect, it } from 'vitest';

import { identiconSpec } from './identicon';

const A = 'a89690fd4269466a1ed1e9b40bec7ba9ee04955655eb0133788e843ed3d5982e';
const B = 'a89690fd4269466a1ed1e9b40bec7ba9ee04955655eb0133788e843ed3d5982f'; // one character apart

describe('identiconSpec', () => {
  it('is deterministic', () => {
    expect(identiconSpec(A)).toEqual(identiconSpec(A));
    expect(identiconSpec(A.toUpperCase())).toEqual(identiconSpec(A));
  });
  it('looks different for keys that look alike', () => {
    const a = identiconSpec(A), b = identiconSpec(B);
    expect(a.cells.join() === b.cells.join() && a.hue === b.hue).toBe(false);
  });
  it('gives many distinct patterns across keys', () => {
    const keys = Array.from({ length: 50 }, (_, i) => i.toString(16).padStart(64, 'c'));
    expect(new Set(keys.map((k) => identiconSpec(k).cells.join())).size).toBeGreaterThan(45);
  });
  it('is mirror-symmetric, 5×5, never nearly empty, colour in range', () => {
    for (const k of [A, B, 'f'.repeat(64), '0'.repeat(64)]) {
      const s = identiconSpec(k);
      expect(s.cells).toHaveLength(25);
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) expect(s.cells[r * 5 + c]).toBe(s.cells[r * 5 + (4 - c)]);
      expect(s.cells.filter(Boolean).length).toBeGreaterThanOrEqual(5);
      expect(s.hue).toBeGreaterThanOrEqual(0);
      expect(s.hue).toBeLessThan(360);
    }
  });
});
