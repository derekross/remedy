import { describe, expect, it } from 'vitest';

import type { StoredNeed } from '@/lib/remedy/throwawayKeys';

import { REPOST_WINDOW_S, sameRecentNeed } from './useMyNeeds';

const base = { ingredient: 'caffeine + codeine + paracetamol', nameEn: 'Solpadeine', strength: '', form: 'tablet', area: 'San Francisco', geohash: '9q8y' };
const stored = (over: Partial<StoredNeed> = {}): StoredNeed => ({ ...base, d: 'd1', status: 'active', sk: 'aa', pubkey: 'bb', createdAt: 1000, ...over });

describe('sameRecentNeed (no double posts)', () => {
  it('finds the request just posted for the same medicine and area', () => {
    expect(sameRecentNeed([stored()], base, 1005)?.d).toBe('d1');
  });
  it('ignores closed, old, or different requests', () => {
    expect(sameRecentNeed([stored({ status: 'sold' })], base, 1005)).toBeUndefined();
    expect(sameRecentNeed([stored()], base, 1000 + REPOST_WINDOW_S)).toBeUndefined();
    expect(sameRecentNeed([stored()], { ...base, area: 'Paris' }, 1005)).toBeUndefined();
    expect(sameRecentNeed([stored()], { ...base, form: 'syrup' }, 1005)).toBeUndefined();
    expect(sameRecentNeed([stored()], { ...base, brand: 'solpadeine' }, 1005)).toBeUndefined();
  });
});
