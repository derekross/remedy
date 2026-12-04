import type { Listing } from './listings';

/**
 * Keeping the Browse feed steady across refetches.
 *
 * A relay query is a race: the pool stops shortly after the first relay finishes,
 * and Remedy's relays don't all hold every event. So one fetch can miss an offer,
 * or miss the approval of an offer it did get. Taken alone, that answer would
 * hide the offer until the next fetch brings it back: the "shows, then
 * disappears" flicker. These helpers merge each fetch into what was already
 * seen. Something leaves the feed only on positive evidence: a newer version
 * (sold, edited), a newer non-valid attestation, or an expiry. A missing answer
 * is not evidence.
 */

/** Remedy's own relays. Remedy data is read from and written to these whatever the user's own relay list says. */
export const REMEDY_RELAYS = ['wss://relay.ditto.pub/', 'wss://relay.dreamith.to/', 'wss://relay.primal.net/', 'wss://nos.lol/'];

const norm = (url: string) => url.trim().replace(/\/+$/, '').toLowerCase();

/** The user's relays plus Remedy's, deduplicated (trailing slashes and case ignored). */
export function withRemedyRelays(userRelays: string[]): string[] {
  const out = new Map<string, string>();
  for (const url of [...REMEDY_RELAYS, ...userRelays]) if (url && !out.has(norm(url))) out.set(norm(url), url);
  return [...out.values()];
}

/** What the MoPH registry tag of an approval says (see useRemedyListings). */
export interface RegistryInfo { regNo: string; release: string; marketed: boolean }

/** The checker's latest word on one offer event. */
export interface ApprovalRecord {
  /** created_at of the newest attestation behind this record. */
  at: number;
  /** True when some signer's latest attestation for this event is `valid`. */
  valid: boolean;
  /** Unix seconds; Infinity when the attestation has no expiry. */
  validTo: number;
  registry?: RegistryInfo;
}

type Att = { pubkey: string; created_at: number; tags: string[][] };

/** Per offer event id, the latest attestation of each signer (+ d), folded into one record. */
export function approvalRecords(events: Att[]): Map<string, ApprovalRecord> {
  const latest = new Map<string, Att>();
  for (const e of events) {
    const d = e.tags.find(([n]) => n === 'd')?.[1] ?? '';
    const key = `${e.pubkey}:${d}`;
    const prev = latest.get(key);
    if (!prev || e.created_at > prev.created_at) latest.set(key, e);
  }
  const out = new Map<string, ApprovalRecord>();
  for (const e of latest.values()) {
    const get = (n: string) => e.tags.find(([t]) => t === n)?.[1];
    const id = get('e');
    if (!id) continue;
    const valid = get('s') === 'valid';
    const validTo = Number(get('valid_to') ?? get('expiration') ?? Infinity);
    const r = e.tags.find(([t, scheme]) => t === 'registry' && scheme === 'lb-moph');
    const registry = r?.[2] ? { regNo: r[2].slice(0, 40), release: (r[3] ?? '').slice(0, 10), marketed: r[4] !== 'not-marketed' } : undefined;
    const prev = out.get(id);
    // Any signer's valid approval counts (several checker keys may sign).
    if (!prev) out.set(id, { at: e.created_at, valid, validTo: Number.isFinite(validTo) ? validTo : Infinity, registry });
    else if (valid && !prev.valid) out.set(id, { at: Math.max(prev.at, e.created_at), valid, validTo, registry });
    else prev.at = Math.max(prev.at, e.created_at);
  }
  return out;
}

export const isApproved = (r: ApprovalRecord | undefined, now: number): boolean => Boolean(r?.valid && r.validTo >= now);

/** Merge a fetch's approval records into the known ones: newer evidence wins, absence changes nothing. */
export function mergeApprovals(known: Map<string, ApprovalRecord>, fresh: Map<string, ApprovalRecord>): Map<string, ApprovalRecord> {
  const out = new Map(known);
  for (const [id, r] of fresh) {
    const prev = out.get(id);
    if (!prev || r.at >= prev.at) out.set(id, r);
  }
  return out;
}

/** A listing as last seen, by coordinate. */
export interface SeenListing<L extends Listing = Listing> { listing: L; lastSeen: number }

/** How long an offer a fetch didn't return stays on screen (ms): about 8 refetches. */
export const KEEP_UNSEEN_MS = 2 * 60 * 1000;

/**
 * Merge a fetch's listings (every status, not just active) into the known ones.
 * The newest version of each coordinate wins, so a "sold" republish removes it.
 * A listing the fetch didn't return is kept for KEEP_UNSEEN_MS before it goes.
 */
export function mergeListings<L extends Listing>(known: Map<string, SeenListing<L>>, fresh: L[], nowMs: number): Map<string, SeenListing<L>> {
  const out = new Map(known);
  for (const l of fresh) {
    const prev = out.get(l.coordinate);
    if (!prev || l.createdAt >= prev.listing.createdAt) out.set(l.coordinate, { listing: l, lastSeen: nowMs });
    else out.set(l.coordinate, { ...prev, lastSeen: nowMs });
  }
  for (const [coord, s] of out) if (nowMs - s.lastSeen > KEEP_UNSEEN_MS) out.delete(coord);
  return out;
}

/** The active listings among the known ones, newest first. */
export const activeOf = <L extends Listing>(known: Map<string, SeenListing<L>>): L[] =>
  [...known.values()].map((s) => s.listing).filter((l) => l.status === 'active').sort((a, b) => b.createdAt - a.createdAt);
