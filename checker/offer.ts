/** What an approved offer must say, at /attest (checker/server.ts). */
import type { Event } from 'nostr-tools';

const INGREDIENT_NAMESPACE = 'medex/ingredient';

/** The fields the checker approved and the app puts on the card. */
export interface ApprovedOffer {
  ingredient: string;
  strength: string;
  form: string;
  expiry: string | null;
  nameEn: string;
  brandKey: string;
}

/** Tag names an approved offer may carry (anything else could show unchecked text). */
const OFFER_TAG_NAMES = new Set(['d', 'title', 't', 'L', 'l', 'name', 'strength', 'form', 'expiry', 'location', 'g', 'status', 'published_at', 'imeta', 'alt', 'client']);
const BRAND_NS = 'medex/brand';

/**
 * Why an offer event doesn't say exactly what the checker approved, or null. Everything the
 * card shows is bound: medicine key, name, title, brand label, strength, form, expiry; no
 * free-text content and no unknown tags; area and geohash only short and plain.
 */
export function offerMismatch(event: Pick<Event, 'content' | 'tags'>, p: ApprovedOffer): string | null {
  const tv = (n: string) => event.tags.filter(([k]) => k === n);
  const one = (n: string) => { const t = tv(n); return t.length === 1 ? t[0][1] : t.length === 0 ? undefined : null; };
  if (event.content !== '') return 'content';
  if (event.tags.some(([n]) => !OFFER_TAG_NAMES.has(n))) return 'unknown tag';
  const labels = event.tags.filter(([n]) => n === 'l');
  if (labels.some(([, , ns]) => ns !== INGREDIENT_NAMESPACE && ns !== BRAND_NS)) return 'label namespace';
  if (event.tags.some(([n, v]) => n === 'L' && v !== INGREDIENT_NAMESPACE && v !== BRAND_NS)) return 'label namespace';
  const ingredients = labels.filter(([, , ns]) => ns === INGREDIENT_NAMESPACE);
  if (ingredients.length !== 1 || ingredients[0][1] !== p.ingredient) return 'ingredient';
  const brands = labels.filter(([, , ns]) => ns === BRAND_NS).map(([, v]) => v);
  if (brands.length !== (p.brandKey ? 1 : 0) || (p.brandKey && brands[0] !== p.brandKey)) return 'brand';
  if (one('name') !== p.nameEn) return 'name';
  if (one('title') !== [p.nameEn, p.strength, p.form].filter(Boolean).join(' ')) return 'title';
  if ((one('strength') ?? '') !== p.strength) return 'strength';
  if (one('form') !== p.form) return 'form';
  if ((one('expiry') ?? null) !== p.expiry) return 'expiry';
  if (event.tags.some(([n, v]) => n === 't' && v !== 'medex' && v !== 'medex-have') || !event.tags.some(([n, v]) => n === 't' && v === 'medex-have')) return 't';
  const loc = one('location');
  if (typeof loc !== 'string' || loc.length > 80 || /[\n\r[\]<>]/.test(loc)) return 'location';
  const g = one('g');
  if (g !== undefined && (typeof g !== 'string' || !/^[0-9b-hjkmnp-z]{1,4}$/.test(g))) return 'geohash';
  if (tv('imeta').length > 1 || tv('alt').length > 1) return 'imeta/alt';
  return null;
}
