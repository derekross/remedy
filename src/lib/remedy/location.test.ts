import { describe, expect, it } from 'vitest';

import { locate } from './location';

const geo = (outcome: { lat: number; lon: number } | { code: number }) => ({
  getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) =>
    'code' in outcome
      ? fail({ code: outcome.code } as GeolocationPositionError)
      : ok({ coords: { latitude: outcome.lat, longitude: outcome.lon } } as GeolocationPosition),
}) as unknown as Geolocation;

describe('locate', () => {
  it('returns the rough position', async () => {
    await expect(locate(geo({ lat: 33.9, lon: 35.5 }))).resolves.toEqual({ lat: 33.9, lon: 35.5 });
  });
  it('says "denied" when blocked (by the person or the site policy)', async () => {
    await expect(locate(geo({ code: 1 }))).rejects.toBe('denied');
  });
  it('says "unavailable" on timeout, no fix, or no geolocation at all', async () => {
    await expect(locate(geo({ code: 3 }))).rejects.toBe('unavailable');
    await expect(locate(undefined)).rejects.toBe('unavailable');
  });
});
