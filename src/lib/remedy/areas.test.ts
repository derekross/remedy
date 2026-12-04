import { describe, expect, it } from 'vitest';

import { GEOHASH_PRECISION } from './constants';
import { AREAS, areaGeohash, encodeGeohash, findArea, placeArea, sameArea, nearbyPreset } from './areas';

describe('searched places as areas', () => {
  const achrafieh = placeArea({ name: ' Achrafieh ', label: 'Achrafieh, Beirut, Lebanon', country: 'LB', lat: 33.888, lon: 35.523 });

  it('publishes only a name and a coarse cell, like a preset', () => {
    expect(achrafieh.name).toBe('Achrafieh');
    expect(areaGeohash(achrafieh)).toHaveLength(GEOHASH_PRECISION);
    // The cell is the place's own coarse cell: nothing finer than GEOHASH_PRECISION is ever published.
    expect(areaGeohash(achrafieh)).toBe(encodeGeohash(33.888, 35.523, GEOHASH_PRECISION));
    expect(Object.keys(achrafieh).sort()).toEqual(['country', 'label', 'lat', 'lon', 'name']);
  });

  it('caps the published name', () => {
    expect(placeArea({ name: 'x'.repeat(200), label: '', country: 'US', lat: 0, lon: 0 }).name).toHaveLength(80);
  });

  it('tells same-named places apart by cell', () => {
    const tripoliLibya = placeArea({ name: 'Tripoli', country: 'LY', lat: 32.88, lon: 13.19 });
    expect(sameArea(findArea('Tripoli'), tripoliLibya)).toBe(false);
    expect(sameArea(findArea('Tripoli'), AREAS.find((a) => a.name === 'Tripoli'))).toBe(true);
    expect(sameArea(undefined, tripoliLibya)).toBe(false);
  });
});

describe('nearbyPreset', () => {
  it('uses a preset only when it is genuinely close', () => {
    expect(nearbyPreset(37.78, -122.41)?.name).toBe('San Francisco');
    expect(nearbyPreset(32.75, -97.33)).toBeUndefined(); // Fort Worth is not "San Francisco"
    expect(nearbyPreset(48.85, 2.35)).toBeUndefined(); // nor is Paris "Beirut"
  });
});
