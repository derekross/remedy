import type { NostrEvent } from '@nostrify/nostrify';

import { geohashBounds, listingCell, type AreaCell } from './geo';
import { AREAS, areaGeohash } from './areas';
import { latestByCoordinate, parseListing, type Listing } from './listings';

/**
 * The Impact page's numbers, computed from public Remedy events only: listings
 * (kind 30402) and the AI checker's approvals (kind 31871). Nothing here is
 * estimated or seeded; every count can be checked against any relay. No pubkeys
 * leave this module, and places stay at the 4-character geohash cell.
 */

export interface ImpactItem {
  /** `posted` = a listing went up; `closed` = an offer was given or a need received. */
  kind: 'posted' | 'closed';
  type: Listing['type'];
  ingredient: string;
  name?: string;
  area?: string;
  cell?: string;
  at: number;
  /** Stable key for React lists and the "new" highlight. */
  key: string;
}

export interface ImpactBucket {
  /** Unix seconds at the start of the bucket. */
  at: number;
  /** Running totals up to the end of this bucket. */
  offers: number;
  needs: number;
}

export interface ImpactStats {
  /** Offers the AI checker approved, open or already given. */
  offers: number;
  needs: number;
  /** Offers marked given plus needs marked received. */
  closed: number;
  /** Approved offers whose approval names a Lebanon MoPH registration. */
  registered: number;
  /** Distinct ~30 km areas with any listing. */
  areas: number;
  /** Listings inside Lebanon, and elsewhere. */
  lebanon: number;
  elsewhere: number;
  cells: AreaCell[];
  medicines: { ingredient: string; name?: string; count: number }[];
  timeline: { unit: 'hour' | 'day'; buckets: ImpactBucket[] };
  recent: ImpactItem[];
  /** Unix seconds of the first listing, if any. */
  since?: number;
}

/** Lebanon, padded by half a geohash cell so border cells' centres still count. */
const LEBANON = { south: 32.9, north: 34.8, west: 34.9, east: 36.7 };

export function inLebanon(geohash: string): boolean {
  const b = geohashBounds(geohash);
  if (!b) return false;
  const lat = (b.south + b.north) / 2;
  const lon = (b.west + b.east) / 2;
  return lat >= LEBANON.south && lat <= LEBANON.north && lon >= LEBANON.west && lon <= LEBANON.east;
}

/**
 * Offers the checker approved, by listing coordinate. The checker's attestation
 * d tag is `<checker>:medex-approval:<listing d>` and its p tag is the offerer, so
 * the approval still identifies the offer after the offerer republishes it as
 * given (which changes the event id). The latest attestation per checker + d wins.
 */
export function approvedCoordinates(attestations: NostrEvent[], checkers: string[]): Map<string, { registered: boolean }> {
  const trusted = new Set(checkers);
  const latest = new Map<string, NostrEvent>();
  for (const e of attestations) {
    if (e.kind !== 31871 || !trusted.has(e.pubkey)) continue;
    const d = e.tags.find(([n]) => n === 'd')?.[1];
    if (!d) continue;
    const key = `${e.pubkey}:${d}`;
    const prev = latest.get(key);
    if (!prev || e.created_at > prev.created_at) latest.set(key, e);
  }
  const out = new Map<string, { registered: boolean }>();
  for (const e of latest.values()) {
    const get = (n: string) => e.tags.find(([t]) => t === n)?.[1];
    const prefix = `${e.pubkey}:medex-approval:`;
    const d = get('d');
    const offerer = get('p');
    if (get('s') !== 'valid' || !d?.startsWith(prefix) || !offerer || !/^[0-9a-f]{64}$/.test(offerer)) continue;
    const coordinate = `30402:${offerer}:${d.slice(prefix.length)}`;
    const registered = e.tags.some(([t, scheme]) => t === 'registry' && scheme === 'lb-moph');
    out.set(coordinate, { registered: registered || out.get(coordinate)?.registered === true });
  }
  return out;
}

/** When the listing first went up: its NIP-99 published_at, else the event time. */
function publishedAt(l: Listing): number {
  const p = Number(l.event.tags.find(([n]) => n === 'published_at')?.[1]);
  return Number.isFinite(p) && p > 0 && p <= l.createdAt ? p : l.createdAt;
}

function buildTimeline(listings: Listing[], now: number): ImpactStats['timeline'] {
  if (listings.length === 0) return { unit: 'hour', buckets: [] };
  const times = listings.map((l) => ({ at: publishedAt(l), type: l.type })).sort((a, b) => a.at - b.at);
  const first = times[0].at;
  const unit = now - first <= 3 * 86400 ? 'hour' : 'day';
  const size = unit === 'hour' ? 3600 : 86400;
  const start = Math.floor(first / size) * size;
  const count = Math.min(Math.floor((now - start) / size) + 1, unit === 'hour' ? 72 : 90);
  // With more buckets than the cap, keep the most recent ones; earlier listings still count in the totals.
  const firstBucket = Math.floor(now / size) * size - (count - 1) * size;
  const buckets: ImpactBucket[] = [];
  let i = 0;
  let offers = 0;
  let needs = 0;
  for (let b = 0; b < count; b++) {
    const end = firstBucket + (b + 1) * size;
    while (i < times.length && times[i].at < end) {
      if (times[i].type === 'offer') offers++;
      else needs++;
      i++;
    }
    buckets.push({ at: firstBucket + b * size, offers, needs });
  }
  return { unit, buckets };
}

/**
 * Everything the Impact page shows. Offers count only once approved (as on Browse);
 * with no checker configured (dev mode) every offer counts. `now` is unix seconds.
 */
export function computeImpact(events: NostrEvent[], checkers: string[], now: number): ImpactStats {
  const parsed = events.map(parseListing).filter((l): l is Listing => !!l);
  const latest = latestByCoordinate(parsed);
  const approvals = approvedCoordinates(events, checkers);
  const devMode = checkers.length === 0;

  const counted = latest.filter((l) => l.type === 'need' || devMode || approvals.has(l.coordinate));
  const offers = counted.filter((l) => l.type === 'offer');
  const needs = counted.filter((l) => l.type === 'need');

  const cellMap = new Map<string, AreaCell>();
  let lebanon = 0;
  let elsewhere = 0;
  for (const l of counted) {
    const g = listingCell(l);
    if (!g) continue;
    if (inLebanon(g)) lebanon++;
    else elsewhere++;
    let cell = cellMap.get(g);
    if (!cell) {
      cell = { geohash: g, bounds: geohashBounds(g)!, area: AREAS.find((a) => areaGeohash(a) === g), offers: 0, needs: 0 };
      cellMap.set(g, cell);
    }
    if (!cell.area && !cell.name && l.area) cell.name = l.area;
    if (l.type === 'offer') cell.offers++;
    else cell.needs++;
  }

  const meds = new Map<string, { ingredient: string; name?: string; count: number }>();
  for (const l of counted) {
    const m = meds.get(l.ingredient) ?? { ingredient: l.ingredient, name: l.name, count: 0 };
    m.count++;
    m.name ??= l.name;
    meds.set(l.ingredient, m);
  }

  const recent: ImpactItem[] = [];
  for (const l of counted) {
    const base = { type: l.type, ingredient: l.ingredient, name: l.name, area: l.area, cell: listingCell(l) };
    recent.push({ ...base, kind: 'posted', at: publishedAt(l), key: `${l.coordinate}:posted` });
    if (l.status === 'sold') recent.push({ ...base, kind: 'closed', at: l.createdAt, key: `${l.coordinate}:closed` });
  }
  recent.sort((a, b) => b.at - a.at);

  return {
    offers: offers.length,
    needs: needs.length,
    closed: counted.filter((l) => l.status === 'sold').length,
    registered: offers.filter((l) => approvals.get(l.coordinate)?.registered).length,
    areas: cellMap.size,
    lebanon,
    elsewhere,
    cells: [...cellMap.values()],
    medicines: [...meds.values()].sort((a, b) => b.count - a.count || a.ingredient.localeCompare(b.ingredient)).slice(0, 6),
    timeline: buildTimeline(counted, now),
    recent: recent.slice(0, 8),
    since: counted.length ? Math.min(...counted.map(publishedAt)) : undefined,
  };
}
