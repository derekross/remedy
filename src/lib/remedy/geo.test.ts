import { describe, expect, it } from 'vitest';
import { finalizeEvent, generateSecretKey } from 'nostr-tools';
import type { NostrEvent } from '@nostrify/nostrify';

import { AREAS, areaGeohash } from './areas';
import { APP_TAG, GEOHASH_PRECISION, INGREDIENT_NAMESPACE, KIND_LISTING, OFFER_TAG } from './constants';
import { areaCells, geohashBounds, listingCell } from './geo';
import { parseListing } from './listings';

const listing = (tags: string[][]) =>
  parseListing(finalizeEvent({
    kind: KIND_LISTING, content: '', created_at: Math.floor(Date.now() / 1000),
    tags: [['d', crypto.randomUUID()], ['title', 'Paracetamol'], ['t', APP_TAG], ['t', OFFER_TAG], ['l', 'paracetamol', INGREDIENT_NAMESPACE], ...tags],
  }, generateSecretKey()) as NostrEvent)!;

const km = (b: { south: number; west: number; north: number; east: number }) => ({
  ns: (b.north - b.south) * 111,
  ew: (b.east - b.west) * 111 * Math.cos(((b.north + b.south) / 2) * Math.PI / 180),
});

describe('coarse locations only', () => {
  it('never uses more than 4 geohash characters', () => {
    expect(GEOHASH_PRECISION).toBe(4);
  });

  it('cuts a precise g tag (house level) down to a ~30 km cell when reading', () => {
    const l = listing([['g', 'sv9hcbx7k']]);
    expect(l.geohash).toBe('sv9h');
    expect(listingCell(l)).toBe('sv9h');
  });

  it('draws cells tens of kilometres across, never a point', () => {
    for (const a of AREAS) {
      const { ns, ew } = km(geohashBounds(areaGeohash(a))!);
      expect(ns).toBeGreaterThan(15);
      expect(ew).toBeGreaterThan(15);
    }
  });

  it('cuts a long hash passed straight to geohashBounds too', () => {
    expect(geohashBounds('sv9hcbx7k')).toEqual(geohashBounds('sv9h'));
  });

  it('puts each preset area inside its own cell', () => {
    for (const a of AREAS) {
      const b = geohashBounds(areaGeohash(a))!;
      expect(a.lat).toBeGreaterThanOrEqual(b.south);
      expect(a.lat).toBeLessThanOrEqual(b.north);
      expect(a.lon).toBeGreaterThanOrEqual(b.west);
      expect(a.lon).toBeLessThanOrEqual(b.east);
    }
  });

  it('rejects junk geohashes and falls back to the preset area', () => {
    expect(geohashBounds('a!')).toBeUndefined();
    expect(geohashBounds('')).toBeUndefined();
    expect(listingCell(listing([['g', 'ail!'], ['location', 'Beirut']]))).toBe(areaGeohash(AREAS[0]));
    expect(listingCell(listing([['location', 'My street 12']]))).toBeUndefined();
  });

  it('counts offers and needs per cell', () => {
    const beirut = areaGeohash(AREAS[0]);
    const cells = areaCells([listing([['g', beirut]]), listing([['location', 'Beirut']])], [listing([['g', beirut]])]);
    expect(cells).toHaveLength(1);
    expect(cells[0]).toMatchObject({ geohash: beirut, offers: 2, needs: 1, area: AREAS[0] });
  });
});
