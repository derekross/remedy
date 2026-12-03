/**
 * Remedy's web of trust, computed in the app from Attestations NIP events.
 *
 *   hop 0  trust roots (the partner pharmacist)
 *   hop 1  people the roots recommend as verifiers (kind 31873)
 *   hop 2  people hop-1 verifiers recommend (kind 31873)
 *
 * Verifiers (hops 0–2) verify claims (kind 31871 on a member/pharmacist claim).
 * A trusted "invalid" overrides any "valid". Verified pharmacists can then
 * "batch check" offers (kind 31871 on the offer event).
 */
import type { NostrEvent } from '@nostrify/nostrify';
import { nip19 } from 'nostr-tools';

import { APP_TAG, KIND_APP_DATA, KIND_ATTESTATION, KIND_ATTESTOR_RECOMMENDATION } from './constants';
import { CLAIM_D, type VerificationRole } from './verification';

export const MAX_HOPS = 2;

const tag = (e: NostrEvent, name: string) => e.tags.find(([n]) => n === name)?.[1];
const now = () => Math.floor(Date.now() / 1000);

/** Accept hex or npub; return hex or undefined. */
export function toHexPubkey(value: string): string | undefined {
  const v = value.trim();
  if (/^[0-9a-f]{64}$/.test(v)) return v;
  try {
    const d = nip19.decode(v);
    if (d.type === 'npub') return d.data;
    if (d.type === 'nprofile') return d.data.pubkey;
  } catch {
    /* not bech32 */
  }
  return undefined;
}

/** Latest event per (author, d), so replaced attestations and recommendations drop out. */
export function latestByAuthorAndD(events: NostrEvent[]): NostrEvent[] {
  const m = new Map<string, NostrEvent>();
  for (const e of events) {
    const k = `${e.kind}:${e.pubkey}:${tag(e, 'd') ?? ''}`;
    const prev = m.get(k);
    if (!prev || e.created_at > prev.created_at) m.set(k, e);
  }
  return [...m.values()];
}

/** Addresses deleted with NIP-09 (kind 5 `a` tags), keyed by the deleter. */
export function deletedAddresses(deletions: NostrEvent[]): Set<string> {
  const out = new Set<string>();
  for (const d of deletions) {
    for (const [n, v] of d.tags) if (n === 'a' && v.split(':')[1] === d.pubkey) out.add(v);
  }
  return out;
}

export function recommendationD(attestor: string): string {
  return `${attestor}:medex`;
}

/** Pubkeys recommended by `authors` (31873, Remedy-tagged, not deleted). */
export function recommendedBy(events: NostrEvent[], authors: Set<string>, deleted: Set<string>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const e of latestByAuthorAndD(events)) {
    if (e.kind !== KIND_ATTESTOR_RECOMMENDATION || !authors.has(e.pubkey)) continue;
    if (!e.tags.some(([n, v]) => n === 't' && v === APP_TAG)) continue;
    if (deleted.has(`${e.kind}:${e.pubkey}:${tag(e, 'd') ?? ''}`)) continue;
    const p = tag(e, 'p');
    if (!p || !/^[0-9a-f]{64}$/.test(p)) continue;
    out.set(p, [...(out.get(p) ?? []), e.pubkey]);
  }
  return out;
}

export interface Claim {
  event: NostrEvent;
  pubkey: string;
  role: VerificationRole;
  /** `30078:<pubkey>:<d>` */
  address: string;
  name: string;
  area?: string;
  pharmacy?: string;
  license?: string;
}

export function parseClaim(e: NostrEvent): Claim | undefined {
  if (e.kind !== KIND_APP_DATA) return undefined;
  const d = tag(e, 'd');
  const role = (Object.keys(CLAIM_D) as VerificationRole[]).find((r) => CLAIM_D[r] === d);
  const name = tag(e, 'name');
  if (!role || !name) return undefined;
  return {
    event: e,
    pubkey: e.pubkey,
    role,
    address: `${KIND_APP_DATA}:${e.pubkey}:${d}`,
    name,
    area: tag(e, 'location'),
    pharmacy: tag(e, 'pharmacy'),
    license: tag(e, 'license'),
  };
}

export type AttestationStatus = 'valid' | 'invalid' | 'revoked' | 'verifying';

export interface Verdict {
  status: 'verified' | 'flagged' | 'unverified';
  /** Verifiers whose latest attestation says valid (or invalid, when flagged). */
  by: string[];
}

/** Attestation status per target (`a` address or `e` id), from trusted signers only. */
export function verdicts(attestations: NostrEvent[], trusted: Set<string>, targetTag: 'a' | 'e'): Map<string, Verdict> {
  const byTarget = new Map<string, { valid: string[]; invalid: string[] }>();
  for (const e of latestByAuthorAndD(attestations)) {
    if (e.kind !== KIND_ATTESTATION || !trusted.has(e.pubkey)) continue;
    const target = tag(e, targetTag);
    const s = tag(e, 's') as AttestationStatus | undefined;
    if (!target || !s) continue;
    const validTo = Number(tag(e, 'valid_to') ?? tag(e, 'expiration') ?? Infinity);
    if (validTo < now()) continue;
    const entry = byTarget.get(target) ?? { valid: [], invalid: [] };
    if (s === 'valid') entry.valid.push(e.pubkey);
    if (s === 'invalid') entry.invalid.push(e.pubkey);
    byTarget.set(target, entry);
  }
  const out = new Map<string, Verdict>();
  for (const [target, { valid, invalid }] of byTarget) {
    if (invalid.length > 0) out.set(target, { status: 'flagged', by: invalid });
    else if (valid.length > 0) out.set(target, { status: 'verified', by: valid });
  }
  return out;
}

/** d tag for a verifier's attestation of someone's claim (one per verifier + person + role). */
export function claimAttestationD(verifier: string, claim: Claim): string {
  return `${verifier}:medex-verify:${claim.role}:${claim.pubkey}`;
}

/** d tag for a pharmacist's batch check of an offer event. */
export function batchCheckD(pharmacist: string, offerEventId: string): string {
  return `${pharmacist}:medex-batch:${offerEventId}`;
}
