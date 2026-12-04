import { AREAS, areaGeohash, findArea, type Area } from './areas';
import { GEOHASH_PRECISION } from './constants';
import type { Listing } from './listings';

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export interface Bounds { south: number; west: number; north: number; east: number }

/**
 * Bounds of a geohash cell, cut to GEOHASH_PRECISION first so a too-precise tag
 * can never become a precise square on the map. Undefined for invalid input.
 */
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

export interface AreaCell {
  geohash: string;
  bounds: Bounds;
  /** A preset area inside the cell, for its label. */
  area?: Area;
  /** Otherwise the first listing's area name (a searched town), for its label. */
  name?: string;
  offers: number;
  needs: number;
}

/** The (coarse) cell a listing belongs to: its g tag, or its preset area's. */
export function listingCell(l: Listing): string | undefined {
  const g = l.geohash?.toLowerCase().slice(0, GEOHASH_PRECISION);
  if (g && geohashBounds(g)) return g;
  const area = l.area ? findArea(l.area) : undefined;
  return area ? areaGeohash(area) : undefined;
}

/** Count offers and needs per coarse cell. Listings without a usable location are left off the map. */
export function areaCells(offers: Listing[], needs: Listing[]): AreaCell[] {
  const cells = new Map<string, AreaCell>();
  const add = (l: Listing, key: 'offers' | 'needs') => {
    const geohash = listingCell(l);
    if (!geohash) return;
    let cell = cells.get(geohash);
    if (!cell) {
      cell = { geohash, bounds: geohashBounds(geohash)!, area: AREAS.find((a) => areaGeohash(a) === geohash), offers: 0, needs: 0 };
      cells.set(geohash, cell);
    }
    if (!cell.area && !cell.name && l.area) cell.name = l.area;
    cell[key]++;
  };
  offers.forEach((l) => add(l, 'offers'));
  needs.forEach((l) => add(l, 'needs'));
  return [...cells.values()];
}
