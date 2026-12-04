import { describe, expect, it } from 'vitest';

import { searchPlaces, toPlaces, validatePlaces } from './places.ts';

const r = (name: string, addresstype: string, lat: number, lon: number, address: Record<string, string> = {}) => ({
  name, addresstype, lat: String(lat), lon: String(lon), address: { country: 'Lebanon', country_code: 'lb', ...address },
});

describe('toPlaces', () => {
  it('lists Lebanon first, keeping the order within each group', () => {
    const ly = { country: 'Libya', country_code: 'ly' };
    const out = toPlaces([r('Tripoli', 'city', 32.88, 13.19, ly), r('Misrata', 'city', 32.37, 15.09, ly), r('Tripoli', 'city', 34.436, 35.849), r('Tyre', 'city', 33.27, 35.2)]);
    expect(out.map((p) => `${p.name}/${p.country}`)).toEqual(['Tripoli/LB', 'Tyre/LB', 'Tripoli/LY', 'Misrata/LY']);
  });
  it('keeps localities with a short label, rounded centre and ISO country', () => {
    expect(toPlaces([r('Achrafieh', 'suburb', 33.887612, 35.523456, { city: 'Beirut', road: 'Sassine Street', house_number: '12' })])).toEqual([
      { name: 'Achrafieh', label: 'Achrafieh, Beirut, Lebanon', country: 'LB', lat: 33.888, lon: 35.523 },
    ]);
  });
  it('drops streets, buildings and points of interest', () => {
    expect(toPlaces([
      r('Hamra Street', 'road', 33.89, 35.48),
      r('12', 'house', 33.89, 35.48),
      r('Some Pharmacy', 'amenity', 33.89, 35.48),
      r('Hamra', 'suburb', 33.896, 35.482, { city: 'Beirut' }),
    ]).map((p) => p.name)).toEqual(['Hamra']);
  });
  it('never puts a road or postcode in the label', () => {
    const [p] = toPlaces([r('Hamra', 'suburb', 33.89, 35.48, { road: 'Bliss Street', postcode: '1103', city: 'Beirut' })]);
    expect(p.label).not.toMatch(/Bliss|1103/);
  });
  it('dedupes the same place reported twice', () => {
    expect(toPlaces([r('Tripoli', 'city', 34.436, 35.849), r('Tripoli', 'municipality', 34.44, 35.85), r('Tripoli', 'city', 32.88, 13.19, { country: 'Libya', country_code: 'ly' })])).toHaveLength(2);
  });
  it('ignores junk', () => {
    expect(toPlaces(null)).toEqual([]);
    expect(toPlaces([{ addresstype: 'city', name: 'X', lat: 'nope', lon: '1' }])).toEqual([]);
  });
});

describe('validatePlaces', () => {
  it('trims and bounds the query, defaults the language', () => {
    expect(validatePlaces({ q: '  Oakland  ', lang: 'xx' })).toEqual({ q: 'Oakland', lang: 'en' });
    expect(validatePlaces({ q: 'طرابلس', lang: 'ar' })).toEqual({ q: 'طرابلس', lang: 'ar' });
    expect(validatePlaces({ q: 'a' })).toMatch(/2 to 80/);
  });
});

describe('searchPlaces', () => {
  it('sends no client data, caches, and spaces requests at least 1 s apart', async () => {
    const calls: { url: string; headers: Record<string, string>; at: number }[] = [];
    let clock = 1_000_000;
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string>, at: clock });
      return new Response(JSON.stringify([r('Zahle', 'city', 33.846, 35.902)]));
    }) as unknown as typeof fetch;
    const sleep = async (ms: number) => { clock += ms; };
    const now = () => clock;
    await searchPlaces('Zahle test', 'en', fake, now, sleep);
    await searchPlaces('zahle TEST', 'en', fake, now, sleep); // cached (case-insensitive)
    await searchPlaces('Zahle other', 'en', fake, now, sleep);
    expect(calls).toHaveLength(2);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(1100);
    expect(Object.keys(calls[0].headers).map((h) => h.toLowerCase()).sort()).toEqual(['accept', 'user-agent']);
    expect(calls[0].url).toContain('accept-language=en');
  });
});
