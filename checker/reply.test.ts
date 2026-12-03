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
