import { describe, expect, it } from 'vitest';
import { finalizeEvent, generateSecretKey } from 'nostr-tools';
import type { NostrEvent } from '@nostrify/nostrify';

import { APP_TAG, INGREDIENT_NAMESPACE, KIND_LISTING, OFFER_TAG } from './constants';
import { offerTags, parseListing } from './listings';

const offer = (extra: string[][]) =>
  parseListing(finalizeEvent({
    kind: KIND_LISTING, content: '', created_at: Math.floor(Date.now() / 1000),
    tags: [['d', 'x'], ['title', 'Paracetamol'], ['t', APP_TAG], ['t', OFFER_TAG], ['l', 'paracetamol', INGREDIENT_NAMESPACE], ...extra],
  }, generateSecretKey()) as NostrEvent)!;

describe('listing photo', () => {
  it('reads the first https imeta url', () => {
    expect(offer([['imeta', 'url https://blossom.example/abc.jpg', 'x abc']]).image).toBe('https://blossom.example/abc.jpg');
  });
  it('ignores non-https or malformed urls', () => {
    expect(offer([['imeta', 'url http://blossom.example/abc.jpg']]).image).toBeUndefined();
    expect(offer([['imeta', 'url javascript:alert(1)']]).image).toBeUndefined();
    expect(offer([['imeta', 'url https://x.example/a.jpg" onerror="x']]).image).toBeUndefined();
    expect(offer([]).image).toBeUndefined();
  });
});

describe('offerTags expiry (optional)', () => {
  const base = { d: 'd1', ingredient: 'ibuprofen', nameEn: 'Ibuprofen', strength: '200mg', form: 'tablet', area: 'San Francisco', geohash: '9q8yy', imeta: [] };
  it('omits the expiry tag when the checker read no date', () => {
    expect(offerTags({ ...base, expiry: null }).some(([n]) => n === 'expiry')).toBe(false);
  });
  it('keeps the expiry the checker read', () => {
    expect(offerTags({ ...base, expiry: '2028-06' })).toContainEqual(['expiry', '2028-06']);
  });
});

describe('offerTags strength (optional)', () => {
  const base = { d: 'd1', ingredient: 'ibuprofen', nameEn: 'Ibuprofen', form: 'tablet', area: 'San Francisco', geohash: '9q8yy', imeta: [] };
  it('omits an empty strength and keeps the title tidy', () => {
    const tags = offerTags({ ...base, strength: '' });
    expect(tags.some(([n]) => n === 'strength')).toBe(false);
    expect(tags).toContainEqual(['title', 'Ibuprofen tablet']);
  });
});
