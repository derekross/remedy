import { describe, expect, it } from 'vitest';

import { latestApprovals } from './useRemedyListings';

const now = Math.floor(Date.now() / 1000);
const att = (id: string, extra: string[][] = [], created_at = now, s = 'valid') =>
  ({ pubkey: 'c'.repeat(64), created_at, tags: [['d', `x:${id}`], ['e', id], ['s', s], ['valid_to', String(now + 86400)], ...extra] });

describe('latestApprovals', () => {
  it('reads the MoPH registry tag of an approval', () => {
    const m = latestApprovals([att('a', [['registry', 'lb-moph', '78846/98', '2026-11-11', 'marketed']]), att('b')]);
    expect(m.get('a')).toEqual({ regNo: '78846/98', release: '2026-11-11', marketed: true });
    expect(m.has('b')).toBe(true);
    expect(m.get('b')).toBeUndefined();
  });
  it('knows not-marketed, ignores other schemes, and the newest attestation wins', () => {
    expect(latestApprovals([att('a', [['registry', 'lb-moph', '1/1', '2026-11-11', 'not-marketed']])]).get('a')?.marketed).toBe(false);
    expect(latestApprovals([att('a', [['registry', 'other', '1/1']])]).get('a')).toBeUndefined();
    expect(latestApprovals([att('a', [], now - 10), att('a', [], now, 'invalid')]).has('a')).toBe(false);
  });
});
