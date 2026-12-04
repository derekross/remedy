import { describe, expect, it } from 'vitest';

import { activeOf, approvalRecords, isApproved, KEEP_UNSEEN_MS, mergeApprovals, mergeListings, REMEDY_RELAYS, withRemedyRelays, type SeenListing } from './feed';
import type { Listing } from './listings';

const CHECKER = 'c'.repeat(64);
const now = Math.floor(Date.now() / 1000);
const att = (offerId: string, at: number, s = 'valid', extra: string[][] = [], d = `d-${offerId}`) => ({
  pubkey: CHECKER,
  created_at: at,
  tags: [['d', d], ['e', offerId], ['s', s], ['valid_to', String(now + 3600)], ...extra],
});
const listing = (coordinate: string, createdAt: number, status = 'active', id = `${coordinate}-${createdAt}`) =>
  ({ coordinate, createdAt, status, event: { id } }) as unknown as Listing;

describe('withRemedyRelays', () => {
  it("always includes Remedy's relays, plus the user's, without duplicates", () => {
    const out = withRemedyRelays(['wss://relay.damus.io', 'wss://nos.lol', 'WSS://relay.ditto.pub']);
    expect(out.slice(0, REMEDY_RELAYS.length)).toEqual(REMEDY_RELAYS);
    expect(out).toContain('wss://relay.damus.io');
    expect(out).toHaveLength(REMEDY_RELAYS.length + 1);
  });
  it('still reaches Remedy data when the user lists none of its relays', () => {
    expect(withRemedyRelays([])).toEqual(REMEDY_RELAYS);
  });
});

describe('approvals across refetches', () => {
  it('keeps an approval a later partial fetch did not return (no flicker)', () => {
    const first = mergeApprovals(new Map(), approvalRecords([att('a', now - 60), att('b', now - 60)]));
    const partial = mergeApprovals(first, approvalRecords([att('a', now - 60)])); // relay without b's approval answered first
    expect(isApproved(partial.get('b'), now)).toBe(true);
  });
  it('drops it on a newer non-valid attestation', () => {
    const first = mergeApprovals(new Map(), approvalRecords([att('a', now - 60)]));
    const revoked = mergeApprovals(first, approvalRecords([att('a', now - 10, 'invalid')]));
    expect(isApproved(revoked.get('a'), now)).toBe(false);
  });
  it('ignores an older non-valid one arriving late', () => {
    const first = mergeApprovals(new Map(), approvalRecords([att('a', now - 10)]));
    const late = mergeApprovals(first, approvalRecords([att('a', now - 60, 'invalid')]));
    expect(isApproved(late.get('a'), now)).toBe(true);
  });
  it('drops it when it expires', () => {
    const r = approvalRecords([{ ...att('a', now - 60), tags: [['d', 'x'], ['e', 'a'], ['s', 'valid'], ['valid_to', String(now - 1)]] }]);
    expect(isApproved(mergeApprovals(new Map(), r).get('a'), now)).toBe(false);
  });
  it('keeps the registry tag', () => {
    const r = approvalRecords([att('a', now, 'valid', [['registry', 'lb-moph', '123/45', '2026-11-11', 'not-marketed']])]);
    expect(r.get('a')?.registry).toEqual({ regNo: '123/45', release: '2026-11-11', marketed: false });
  });
});

describe('listings across refetches', () => {
  const t0 = 1_000_000;
  it('keeps an offer a fetch missed, for a while', () => {
    let known = mergeListings(new Map<string, SeenListing>(), [listing('o1', 100), listing('o2', 100)], t0);
    known = mergeListings(known, [listing('o1', 100)], t0 + 15_000);
    expect(activeOf(known).map((l) => l.coordinate)).toEqual(['o1', 'o2']);
    known = mergeListings(known, [listing('o1', 100)], t0 + KEEP_UNSEEN_MS + 16_000);
    expect(activeOf(known).map((l) => l.coordinate)).toEqual(['o1']);
  });
  it('removes it at once when a newer version says sold', () => {
    let known = mergeListings(new Map<string, SeenListing>(), [listing('o1', 100)], t0);
    known = mergeListings(known, [listing('o1', 200, 'sold')], t0 + 15_000);
    expect(activeOf(known)).toEqual([]);
  });
  it('never goes back to an older version', () => {
    let known = mergeListings(new Map<string, SeenListing>(), [listing('o1', 200, 'sold')], t0);
    known = mergeListings(known, [listing('o1', 100)], t0 + 15_000);
    expect(activeOf(known)).toEqual([]);
  });
});
