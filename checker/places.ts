/**
 * Place search for "Choose your area", proxied to OpenStreetMap's Nominatim.
 *
 * Privacy: the app sends the typed text here (signed, rate limited); this service
 * asks Nominatim with a generic User-Agent and its own IP, so OpenStreetMap never
 * sees who searched. The query text is never logged. Only town/neighbourhood-level
 * places come back (never a street or an address), and the app then publishes just
 * the place name and a 4-character geohash (~20 km), as with the preset areas.
 *
 * Nominatim usage policy (https://operations.osmfoundation.org/policies/nominatim/):
 * at most 1 request per second for the whole service, an identifying User-Agent,
 * and caching of repeated queries. All three are enforced here.
 */

export interface Place {
  /** The place's own name, e.g. "Achrafieh". This is what a listing publishes. */
  name: string;
  /** Short label to tell same-named places apart: "Achrafieh, Beirut, Lebanon". Shown, never published. */
  label: string;
  /** ISO 3166-1 alpha-2, upper case. */
  country: string;
  lat: number;
  lon: number;
}

/** Nominatim `addresstype`s at locality level or coarser. Anything else (road, house, shop, POI…) is dropped. */
const LOCALITY = new Set([
  'city', 'town', 'village', 'hamlet', 'suburb', 'quarter', 'neighbourhood', 'city_district',
  'borough', 'municipality', 'district', 'county', 'state_district', 'region', 'province', 'state',
]);

interface NominatimResult {
  lat?: string;
  lon?: string;
  name?: string;
  addresstype?: string;
  address?: Record<string, string | undefined>;
}

/** Country whose places are listed first. */
export const HOME_COUNTRY = 'LB';

/** Turn raw Nominatim results into locality-level places, deduped (same name + country within ~5 km). */
export function toPlaces(raw: unknown): Place[] {
  if (!Array.isArray(raw)) return [];
  const out: Place[] = [];
  for (const r of raw as NominatimResult[]) {
    if (!r || !LOCALITY.has(r.addresstype ?? '')) continue;
    const name = (r.name ?? '').trim();
    const lat = Number(r.lat);
    const lon = Number(r.lon);
    if (!name || name.length > 80 || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const a = r.address ?? {};
    const country = (a.country_code ?? '').toUpperCase().slice(0, 2);
    // Context only from coarser levels: never a road, house number or postcode.
    const parent = [a.city, a.town, a.state, a.region, a.county].find((p) => p && p !== name);
    const label = [name, parent, a.country].filter(Boolean).join(', ');
    const dupe = out.some((p) => p.name === name && p.country === country && Math.abs(p.lat - lat) < 0.05 && Math.abs(p.lon - lon) < 0.05);
    if (dupe) continue;
    out.push({ name, label, country, lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 });
  }
  // Remedy serves Lebanon first: an Arabic "طرابلس" should offer Lebanon's Tripoli before Libya's.
  // Stable sort, so OpenStreetMap's own ranking holds within each group.
  return out.sort((a, b) => Number(b.country === HOME_COUNTRY) - Number(a.country === HOME_COUNTRY)).slice(0, 6);
}

export const LANGS = new Set(['en', 'ar', 'fr']);

/** Validate the request body. Returns an error message, or the cleaned query. */
export function validatePlaces(body: Record<string, unknown>): { q: string; lang: string } | string {
  const q = typeof body.q === 'string' ? body.q.trim().replace(/\s+/g, ' ') : '';
  if (q.length < 2 || q.length > 80) return 'Type 2 to 80 characters';
  const lang = typeof body.lang === 'string' && LANGS.has(body.lang) ? body.lang : 'en';
  return { q, lang };
}

const USER_AGENT = 'Remedy/0.1 (+https://rxemedy.net)';
const CACHE_MAX = 500;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_GAP_MS = 1100;
const MAX_QUEUE = 8;

/** Small LRU (Map keeps insertion order). */
const cache = new Map<string, { at: number; places: Place[] }>();
let lastCall = 0;
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

export class PlacesBusy extends Error {}

/**
 * Search, with a cache and a global 1 request/second throttle. `fetchImpl` and
 * `now`/`sleep` are injectable for tests. Throws PlacesBusy when too many are queued.
 */
export async function searchPlaces(
  q: string,
  lang: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<Place[]> {
  const key = `${lang}\u0000${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && now() - hit.at < CACHE_TTL_MS) {
    cache.delete(key);
    cache.set(key, hit);
    return hit.places;
  }
  if (waiting >= MAX_QUEUE) throw new PlacesBusy('Place search is busy. Try again in a moment.');
  waiting++;
  const run = queue.then(async () => {
    const gap = lastCall + MIN_GAP_MS - now();
    if (gap > 0) await sleep(gap);
    lastCall = now();
    const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
      format: 'jsonv2', q, limit: '10', addressdetails: '1', 'accept-language': lang,
    })}`;
    // No client IP, no forwarded headers, no cookies: only this service's own request.
    const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Place search failed (${res.status})`);
    return toPlaces(await res.json());
  });
  queue = run.catch(() => undefined);
  try {
    const places = await run;
    cache.set(key, { at: now(), places });
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
    return places;
  } finally {
    waiting--;
  }
}
