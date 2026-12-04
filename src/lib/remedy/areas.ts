import { GEOHASH_PRECISION } from './protocol.ts';

/**
 * Preset areas. Listings carry only an area name and a 4-character geohash;
 * "use my location" snaps the device position to the nearest preset area, and
 * the precise position never leaves the device.
 */
export interface Area {
  name: string;
  nameAr?: string;
  /** French name, only where it differs from `name`. */
  nameFr?: string;
  country: string;
  lat: number;
  lon: number;
  /** Searched places only: "Achrafieh, Beirut, Lebanon", to tell same-named places apart. Shown, never published. */
  label?: string;
}

export const AREAS: Area[] = [
  { name: 'Beirut', nameAr: 'بيروت', nameFr: 'Beyrouth', country: 'LB', lat: 33.8938, lon: 35.5018 },
  { name: 'Tripoli', nameAr: 'طرابلس', country: 'LB', lat: 34.4367, lon: 35.8497 },
  { name: 'Sidon', nameAr: 'صيدا', nameFr: 'Saïda', country: 'LB', lat: 33.5631, lon: 35.3689 },
  { name: 'Tyre', nameAr: 'صور', nameFr: 'Tyr', country: 'LB', lat: 33.2705, lon: 35.2038 },
  { name: 'Zahle', nameAr: 'زحلة', nameFr: 'Zahlé', country: 'LB', lat: 33.8463, lon: 35.902 },
  { name: 'Jounieh', nameAr: 'جونية', country: 'LB', lat: 33.9808, lon: 35.6178 },
  { name: 'Byblos', nameAr: 'جبيل', country: 'LB', lat: 34.1236, lon: 35.6511 },
  { name: 'Baalbek', nameAr: 'بعلبك', country: 'LB', lat: 34.0047, lon: 36.2110 },
  { name: 'Nabatieh', nameAr: 'النبطية', nameFr: 'Nabatiyé', country: 'LB', lat: 33.3772, lon: 35.4836 },
  { name: 'San Francisco', country: 'US', lat: 37.7749, lon: -122.4194 },
];

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

/** Standard geohash encoding, capped at GEOHASH_PRECISION characters. */
export function encodeGeohash(lat: number, lon: number, precision = GEOHASH_PRECISION): string {
  const p = Math.min(precision, GEOHASH_PRECISION);
  let latMin = -90, latMax = 90, lonMin = -180, lonMax = 180;
  let hash = '';
  let bit = 0, ch = 0, even = true;
  while (hash.length < p) {
    if (even) {
      const mid = (lonMin + lonMax) / 2;
      if (lon >= mid) { ch = (ch << 1) | 1; lonMin = mid; } else { ch = ch << 1; lonMax = mid; }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) { ch = (ch << 1) | 1; latMin = mid; } else { ch = ch << 1; latMax = mid; }
    }
    even = !even;
    if (++bit === 5) { hash += BASE32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

/**
 * Bounds of a geohash cell, cut to GEOHASH_PRECISION first so a too-precise tag
 * can never become a precise square on the map. Undefined for invalid input.
 */
export interface Bounds { south: number; west: number; north: number; east: number }

export function geohashBounds(hash: string): Bounds | undefined {
  const h = hash.toLowerCase().slice(0, GEOHASH_PRECISION);
  if (!h || [...h].some((c) => !BASE32.includes(c))) return undefined;
  let south = -90, north = 90, west = -180, east = 180;
  let even = true;
  for (const c of h) {
    const v = BASE32.indexOf(c);
    for (let bit = 4; bit >= 0; bit--) {
      const on = (v >> bit) & 1;
      if (even) { const mid = (west + east) / 2; if (on) west = mid; else east = mid; }
      else { const mid = (south + north) / 2; if (on) south = mid; else north = mid; }
      even = !even;
    }
  }
  return { south, west, north, east };
}

export function areaGeohash(area: Area): string {
  return encodeGeohash(area.lat, area.lon);
}

export function findArea(name: string): Area | undefined {
  return AREAS.find((a) => a.name === name);
}

/**
 * A searched place as an Area. A listing publishes only `name` and `areaGeohash(area)`
 * (GEOHASH_PRECISION characters, ~20 km), exactly like a preset: never the coordinates.
 */
export function placeArea(p: { name: string; label?: string; country: string; lat: number; lon: number }): Area {
  return { name: p.name.trim().slice(0, 80), label: p.label, country: p.country, lat: p.lat, lon: p.lon };
}

/** Same area (presets by name; searched places by name and ~20 km cell). */
export function sameArea(a: Area | undefined, b: Area | undefined): boolean {
  return Boolean(a && b && a.name === b.name && areaGeohash(a) === areaGeohash(b));
}

/**
 * A position rounded to a ~5 km grid (0.05°): all that leaves the device for
 * "Use my location", to name the town. Listings still publish only the ~20 km cell.
 */
export function lookupPoint(lat: number, lon: number): { lat: number; lon: number } {
  const r = (x: number) => Number((Math.round(x / 0.05) * 0.05).toFixed(2));
  return { lat: r(lat), lon: r(lon) };
}

/** Kilometres between two positions (haversine). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** A preset area only if it's really close (same metro area); otherwise none. */
export function nearbyPreset(lat: number, lon: number, maxKm = 40): Area | undefined {
  const a = nearestArea(lat, lon);
  return distanceKm(a, { lat, lon }) <= maxKm ? a : undefined;
}

/** Nearest preset area to a position (haversine). */
export function nearestArea(lat: number, lon: number): Area {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dist = (a: Area) => {
    const dLat = rad(a.lat - lat);
    const dLon = rad(a.lon - lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(a.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  };
  return AREAS.reduce((best, a) => (dist(a) < dist(best) ? a : best), AREAS[0]);
}
