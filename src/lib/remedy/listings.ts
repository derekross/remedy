import type { NostrEvent } from '@nostrify/nostrify';

import { APP_TAG, GEOHASH_PRECISION, INGREDIENT_NAMESPACE, KIND_LISTING, NEED_TAG, OFFER_TAG } from './constants';
import { ASSESSMENT_VERSION, type EvidenceHash } from './assessment';

export type ListingType = 'offer' | 'need';

export interface Listing {
  event: NostrEvent;
  type: ListingType;
  d: string;
  /** `30402:<pubkey>:<d>`, used to match attestations. */
  coordinate: string;
  title: string;
  ingredient: string;
  strength?: string;
  form?: string;
  expiry?: string;
  area?: string;
  geohash?: string;
  /** Package photo (first imeta url), https only. */
  image?: string;
  status: 'active' | 'sold';
  createdAt: number;
}

const tag = (event: NostrEvent, name: string) => event.tags.find(([n]) => n === name)?.[1];

/** First NIP-92 imeta url, accepted only over https. */
function imageUrl(event: NostrEvent): string | undefined {
  for (const t of event.tags) {
    if (t[0] !== 'imeta') continue;
    const url = t.slice(1).find((p) => p.startsWith('url '))?.slice(4).trim();
    if (url && /^https:\/\/[^\s"'<>]+$/.test(url)) return url;
  }
  return undefined;
}

/** Parse and validate a Remedy listing. Returns undefined for anything malformed. */
export function parseListing(event: NostrEvent): Listing | undefined {
  if (event.kind !== KIND_LISTING) return undefined;
  const ts = event.tags.filter(([n]) => n === 't').map(([, v]) => v);
  if (!ts.includes(APP_TAG)) return undefined;
  const type: ListingType | undefined = ts.includes(OFFER_TAG) ? 'offer' : ts.includes(NEED_TAG) ? 'need' : undefined;
  if (!type) return undefined;

  const d = tag(event, 'd');
  const title = tag(event, 'title');
  const ingredient = event.tags.find(([n, , ns]) => n === 'l' && ns === INGREDIENT_NAMESPACE)?.[1];
  if (!d || !title || !ingredient) return undefined;

  // Privacy: never display location finer than the allowed precision.
  const g = tag(event, 'g');
  const geohash = g ? g.slice(0, GEOHASH_PRECISION) : undefined;

  return {
    event,
    type,
    d,
    coordinate: `${KIND_LISTING}:${event.pubkey}:${d}`,
    title,
    ingredient: ingredient.toLowerCase(),
    strength: tag(event, 'strength'),
    form: tag(event, 'form'),
    expiry: tag(event, 'expiry'),
    area: tag(event, 'location'),
    geohash,
    image: imageUrl(event),
    status: tag(event, 'status') === 'sold' ? 'sold' : 'active',
    createdAt: event.created_at,
  };
}

/** Keep only the newest version of each addressable listing, and drop closed ones. */
export function latestActive(listings: Listing[]): Listing[] {
  const byCoord = new Map<string, Listing>();
  for (const l of listings) {
    const prev = byCoord.get(l.coordinate);
    if (!prev || l.createdAt > prev.createdAt) byCoord.set(l.coordinate, l);
  }
  return [...byCoord.values()]
    .filter((l) => l.status === 'active')
    .sort((a, b) => b.createdAt - a.createdAt);
}

export interface NeedInput {
  d: string;
  ingredient: string;
  nameEn: string;
  strength: string;
  form: string;
  area: string;
  geohash: string;
  status: 'active' | 'sold';
}

/** Tags for a need listing. Public fields only: medicine, strength, form, rough area. */
export function needTags(input: NeedInput): string[][] {
  const now = Math.floor(Date.now() / 1000);
  return [
    ['d', input.d],
    ['title', `Need: ${input.nameEn} ${input.strength} ${input.form}`],
    ['t', APP_TAG],
    ['t', NEED_TAG],
    ['L', INGREDIENT_NAMESPACE],
    ['l', input.ingredient, INGREDIENT_NAMESPACE],
    ['strength', input.strength],
    ['form', input.form],
    ['location', input.area],
    ['g', input.geohash.slice(0, GEOHASH_PRECISION)],
    ['status', input.status],
    ['published_at', String(now)],
    ['alt', `Remedy medicine request: ${input.nameEn} ${input.strength}`],
  ];
}

export interface OfferInput {
  d: string;
  ingredient: string;
  nameEn: string;
  strength: string;
  form: string;
  expiry: string;
  area: string;
  geohash: string;
  /** NIP-92 imeta entries from the Blossom upload, e.g. ["url https://…", "x …"]. */
  imeta: string[];
  evidence: EvidenceHash[];
  /** Keep published_at equal to the signed event timestamp, including after an upload. */
  createdAt: number;
}

/** Tags for an offer. Fields come from the AI checker's approval, never typed by the user. */
export function offerTags(input: OfferInput): string[][] {
  const now = input.createdAt;
  return [
    ['d', input.d],
    ['title', `${input.nameEn} ${input.strength} ${input.form}`],
    ['t', APP_TAG],
    ['t', OFFER_TAG],
    ['L', INGREDIENT_NAMESPACE],
    ['l', input.ingredient, INGREDIENT_NAMESPACE],
    ['strength', input.strength],
    ['form', input.form],
    ['expiry', input.expiry],
    ['assessment', ASSESSMENT_VERSION],
    ['condition', 'appears_sealed'],
    ['review', 'pharmacist_required'],
    ...input.evidence.map((e) => ['photo', e.slot, e.sha256]),
    ['location', input.area],
    ['g', input.geohash.slice(0, GEOHASH_PRECISION)],
    ['status', 'active'],
    ['published_at', String(now)],
    ...(input.imeta.length > 0 ? [['imeta', ...input.imeta]] : []),
    ['alt', `Remedy medicine offer: ${input.nameEn} ${input.strength}`],
  ];
}

/** Create after the upload, keeping the signed timestamp and published_at exactly aligned. */
export function offerEventTemplate(input: Omit<OfferInput, 'd' | 'createdAt'>) {
  const createdAt = Math.floor(Date.now() / 1000);
  return {
    kind: KIND_LISTING, content: '', created_at: createdAt,
    tags: offerTags({ ...input, d: crypto.randomUUID(), createdAt }),
  };
}
