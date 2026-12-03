import type { Event } from 'nostr-tools';
import { ASSESSMENT_VERSION, PHOTO_SLOTS, type EvidenceHash, type ScreenedListing } from '../src/lib/remedy/assessment.ts';
import { expiryEnd } from './policy.ts';

export interface PendingCheck {
  pubkey: string;
  listing: ScreenedListing;
  evidence: EvidenceHash[];
  summary: string;
  expiresAt: number;
  attestation?: Event;
  eventId?: string;
}

/** Reject ambiguous/duplicate tags so every consumer sees the same checked medicine and evidence. */
export function listingMatchesCheck(event: Event, pending: PendingCheck, now: number): boolean {
  const { listing, evidence } = pending;
  if (pending.expiresAt <= now || (expiryEnd(listing.expiry) ?? 0) < Math.floor(now / 1000)
    || event.kind !== 30402 || event.pubkey !== pending.pubkey || event.content !== ''
    || Math.abs(event.created_at - Math.floor(now / 1000)) > 120) return false;
  const get = (name: string) => {
    const tags = event.tags.filter((t) => t[0] === name);
    return tags.length === 1 && tags[0].length === 2 ? tags[0][1] : undefined;
  };
  const allowed = new Set(['d', 'title', 't', 'L', 'l', 'strength', 'form', 'expiry', 'location', 'g', 'status', 'published_at', 'imeta', 'alt', 'assessment', 'condition', 'review', 'photo']);
  if (event.tags.some((t) => !allowed.has(t[0]))) return false;
  const labels = event.tags.filter((t) => t[0] === 'l');
  const topics = event.tags.filter((t) => t[0] === 't');
  if (labels.length !== 1 || JSON.stringify(labels[0]) !== JSON.stringify(['l', listing.ingredient, 'medex/ingredient'])
    || topics.length !== 2 || !topics.some((t) => t.length === 2 && t[1] === 'medex')
    || !topics.some((t) => t.length === 2 && t[1] === 'medex-have')) return false;
  if (get('L') !== 'medex/ingredient' || get('title') !== `${listing.nameEn} ${listing.strength} ${listing.form}`
    || get('strength') !== listing.strength || get('form') !== listing.form || get('expiry') !== listing.expiry
    || get('assessment') !== ASSESSMENT_VERSION || get('condition') !== 'appears_sealed' || get('review') !== 'pharmacist_required'
    || get('status') !== 'active' || !/^[0-9a-f-]{36}$/.test(get('d') ?? '')
    || !/^[0123456789bcdefghjkmnpqrstuvwxyz]{1,4}$/.test(get('g') ?? '')
    || !get('location') || (get('location')?.length ?? 0) > 100 || get('published_at') !== String(event.created_at)
    || get('alt') !== `Remedy medicine offer: ${listing.nameEn} ${listing.strength}`) return false;
  const photoTags = event.tags.filter((t) => t[0] === 'photo');
  if (photoTags.length !== evidence.length || evidence.some((e) =>
    photoTags.filter((t) => t.length === 3 && t[1] === e.slot && t[2] === e.sha256).length !== 1)) return false;
  if (photoTags.some((t) => !PHOTO_SLOTS.includes(t[1] as EvidenceHash['slot']))) return false;
  const imeta = event.tags.filter((t) => t[0] === 'imeta');
  const frontHash = evidence.find((e) => e.slot === 'front')?.sha256;
  if (imeta.length !== 1 || imeta[0].length !== 4 || !frontHash) return false;
  const entries = imeta[0].slice(1);
  if (!entries.includes(`x ${frontHash}`) || !entries.includes('m image/jpeg')) return false;
  const urlEntry = entries.find((e) => e.startsWith('url '));
  try {
    const url = new URL(urlEntry?.slice(4) ?? '');
    // Bind to the content-addressed Blossom object, not an arbitrary image URL claiming a matching x tag.
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
      && new RegExp(`/${frontHash}(?:\\.(?:jpg|jpeg))?$`).test(url.pathname);
  } catch { return false; }
}
