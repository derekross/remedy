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

import { APP_TAG, KIND_APP_DATA, KIND_ATTESTATION, KIND_ATTESTOR_RECOMMENDATION, KIND_PROFICIENCY } from './constants';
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
  /** Old claims published it publicly; new claims send it privately. */
  publicLicense?: string;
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
    publicLicense: tag(e, 'license'),
  };
}

export type AttestationStatus = 'valid' | 'invalid' | 'revoked' | 'verifying';

/** Weight of a verifier's word by distance from the trust root. */
export const HOP_WEIGHTS: Record<number, number> = { 0: 1, 1: 1, 2: 0.5 };
/** Score needed to count as verified (or flagged). */
export const THRESHOLD = 1;

export interface Verdict {
  /**
   * verified: valid score ≥ 1 and invalid score < 1
   * flagged: invalid score ≥ 1 (negative beats positive)
   * disputed: some trusted "invalid", not enough to flag
   * pending: some trusted "valid", not enough to verify
   */
  status: 'verified' | 'flagged' | 'disputed' | 'pending';
  validScore: number;
  invalidScore: number;
  /** Signers whose latest attestation is valid / invalid. */
  validBy: string[];
  invalidBy: string[];
}

/**
 * Fold attestations into a verdict per target (`a` address or `e` id).
 *
 * - Only signers with a weight count (the trusted set); weight 0 = ignored.
 * - The latest attestation per (signer, d) wins, so revoked drops out.
 * - Expired (`valid_to` / `expiration` in the past) is ignored.
 * - Self-verification is ignored: a signer can't vouch for their own target.
 */
export function verdicts(
  attestations: NostrEvent[],
  weights: Map<string, number>,
  targetTag: 'a' | 'e',
  ownerOf: (target: string) => string | undefined,
): Map<string, Verdict> {
  const byTarget = new Map<string, { validBy: string[]; invalidBy: string[] }>();
  for (const e of latestByAuthorAndD(attestations)) {
    if (e.kind !== KIND_ATTESTATION) continue;
    const weight = weights.get(e.pubkey) ?? 0;
    if (weight <= 0) continue;
    const target = tag(e, targetTag);
    const s = tag(e, 's') as AttestationStatus | undefined;
    if (!target || !s) continue;
    if (ownerOf(target) === e.pubkey) continue;
    const validTo = Number(tag(e, 'valid_to') ?? tag(e, 'expiration') ?? Infinity);
    if (validTo < now()) continue;
    const entry = byTarget.get(target) ?? { validBy: [], invalidBy: [] };
    if (s === 'valid' && !entry.validBy.includes(e.pubkey)) entry.validBy.push(e.pubkey);
    if (s === 'invalid' && !entry.invalidBy.includes(e.pubkey)) entry.invalidBy.push(e.pubkey);
    byTarget.set(target, entry);
  }
  const score = (pks: string[]) => pks.reduce((sum, pk) => sum + (weights.get(pk) ?? 0), 0);
  const out = new Map<string, Verdict>();
  for (const [target, { validBy, invalidBy }] of byTarget) {
    if (validBy.length === 0 && invalidBy.length === 0) continue;
    const validScore = score(validBy);
    const invalidScore = score(invalidBy);
    const status: Verdict['status'] =
      invalidScore >= THRESHOLD ? 'flagged' : validScore >= THRESHOLD ? 'verified' : invalidScore > 0 ? 'disputed' : 'pending';
    out.set(target, { status, validScore, invalidScore, validBy, invalidBy });
  }
  return out;
}

/** Verifier weights from hop distances. */
export function hopWeights(verifiers: Map<string, number>): Map<string, number> {
  return new Map([...verifiers].map(([pk, hop]) => [pk, HOP_WEIGHTS[hop] ?? 0]));
}

/** The pubkey inside an `a` address (`kind:pubkey:d`). */
export const addressOwner = (address: string) => address.split(':')[1];

/** d tag for a verifier's attestation of someone's claim (one per verifier + person + role). */
export function claimAttestationD(verifier: string, claim: Claim): string {
  return `${verifier}:medex-verify:${claim.role}:${claim.pubkey}`;
}

/** d tag for a pharmacist's batch check of an offer event. */
export function batchCheckD(pharmacist: string, offerEventId: string): string {
  return `${pharmacist}:medex-batch:${offerEventId}`;
}

/** Latest non-empty "how I verify" statement (kind 11871) per author in `authors`. */
export function latestStatements(events: NostrEvent[], authors: Set<string>): Map<string, string> {
  const latest = new Map<string, NostrEvent>();
  for (const e of events) {
    if (e.kind !== KIND_PROFICIENCY || !authors.has(e.pubkey)) continue;
    const prev = latest.get(e.pubkey);
    if (!prev || e.created_at > prev.created_at) latest.set(e.pubkey, e);
  }
  const out = new Map<string, string>();
  for (const [pk, e] of latest) if (e.content.trim()) out.set(pk, e.content.trim());
  return out;
}

/** d tag of a user's published trust-roots list (kind 30078). */
export const TRUST_ROOTS_D = 'medex:trust-roots';

/** Roots from a published list: public `p` tags, or a NIP-44 JSON array decrypted from content. */
export function parseRootsList(event: NostrEvent, decrypted?: string): string[] {
  const out: string[] = event.tags.filter(([n, v]) => n === 'p' && /^[0-9a-f]{64}$/.test(v ?? '')).map(([, v]) => v);
  if (decrypted) {
    try {
      const arr = JSON.parse(decrypted) as unknown;
      if (Array.isArray(arr)) for (const v of arr) if (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v)) out.push(v);
    } catch {
      // unreadable private list: ignore
    }
  }
  return [...new Set(out)];
}
