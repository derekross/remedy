import { AREAS, areaGeohash, findArea, geohashBounds, type Area, type Bounds } from './areas';
import { GEOHASH_PRECISION } from './constants';
import type { Listing } from './listings';

export { geohashBounds, type Bounds };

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
