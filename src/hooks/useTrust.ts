import { useMemo } from 'react';
import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';
import type { NostrEvent } from '@nostrify/nostrify';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useMyTrustRoots } from '@/hooks/useMyTrustRoots';
import { DEFAULT_TRUST_ROOTS, KIND_APP_DATA, KIND_ATTESTATION, KIND_ATTESTOR_RECOMMENDATION } from '@/lib/remedy/constants';
import {
  addressOwner,
  deletedAddresses,
  hopWeights,
  MAX_HOPS,
  parseClaim,
  recommendedBy,
  toHexPubkey,
  verdicts,
  type Claim,
  type Verdict,
} from '@/lib/remedy/trust';
import { CLAIM_D } from '@/lib/remedy/verification';

const ROOTS_OVERRIDE_KEY = 'remedy:trust-roots';

export type RootsSource = 'account' | 'device' | 'default';

/**
 * Trust roots, in order: the user's own published list (kind 30078
 * medex:trust-roots, public or private), else an on-device override, else the
 * app default (the partner pharmacist).
 */
export function useTrustRoots() {
  const [override, setOverride] = useLocalStorage<string[]>(ROOTS_OVERRIDE_KEY, []);
  const mine = useMyTrustRoots();
  const published = useMemo(() => mine.data?.roots ?? [], [mine.data]);
  const source: RootsSource = published.length > 0 ? 'account' : override.length > 0 ? 'device' : 'default';
  const roots = useMemo(() => {
    const list = source === 'account' ? published : source === 'device' ? override : DEFAULT_TRUST_ROOTS;
    return [...new Set(list.map(toHexPubkey).filter((p): p is string => Boolean(p)))];
  }, [source, published, override]);
  return { roots, source, isOverridden: source !== 'default', setOverride, myList: mine.data, myListLoading: mine.isLoading };
}

export interface TrustState {
  roots: string[];
  /** Verifier pubkey → hop (0 = root). */
  verifiers: Map<string, number>;
  /** Who recommended each hop-1/2 verifier. */
  recommendedBy: Map<string, string[]>;
  /** Latest claim per person and role. */
  claims: Claim[];
  /** Claim address → verdict from trusted verifiers. */
  claimVerdicts: Map<string, Verdict>;
  /** Verified pharmacists (roots with a pharmacist claim count as verified). */
  pharmacists: Set<string>;
  /** Verified members. */
  members: Set<string>;
  /** People flagged by a trusted verifier. */
  flagged: Set<string>;
  /** All raw 31873 events, for the verifier list UI. */
  recommendations: NostrEvent[];
}

export function useTrust() {
  const { nostr } = useNostr();
  const { roots } = useTrustRoots();

  return useQuery({
    queryKey: ['remedy', 'trust', roots],
    queryFn: async (c): Promise<TrustState> => {
      const signal = AbortSignal.any([c.signal, AbortSignal.timeout(10000)]);
      const verifiers = new Map<string, number>(roots.map((r) => [r, 0]));
      const recBy = new Map<string, string[]>();
      const allRecs: NostrEvent[] = [];

      // Walk the recommendation graph, one hop per query.
      let frontier = new Set(roots);
      for (let hop = 1; hop <= MAX_HOPS && frontier.size > 0; hop++) {
        const events = await nostr.query(
          [{ kinds: [KIND_ATTESTOR_RECOMMENDATION, 5], authors: [...frontier], limit: 500 }],
          { signal },
        );
        allRecs.push(...events.filter((e) => e.kind === KIND_ATTESTOR_RECOMMENDATION));
        const recs = recommendedBy(events, frontier, deletedAddresses(events.filter((e) => e.kind === 5)));
        const next = new Set<string>();
        for (const [pk, by] of recs) {
          recBy.set(pk, [...new Set([...(recBy.get(pk) ?? []), ...by])]);
          if (!verifiers.has(pk)) {
            verifiers.set(pk, hop);
            next.add(pk);
          }
        }
        frontier = next;
      }

      // Claims from anyone, then attestations on them from trusted verifiers only.
      const claimEvents = await nostr.query(
        [{ kinds: [KIND_APP_DATA], '#d': Object.values(CLAIM_D), limit: 500 }],
        { signal },
      );
      const latest = new Map<string, Claim>();
      for (const e of claimEvents) {
        const claim = parseClaim(e);
        if (!claim) continue;
        const prev = latest.get(claim.address);
        if (!prev || e.created_at > prev.event.created_at) latest.set(claim.address, claim);
      }
      const claims = [...latest.values()].sort((a, b) => b.event.created_at - a.event.created_at);

      const trusted = new Set(verifiers.keys());
      const attestations =
        claims.length > 0 && trusted.size > 0
          ? await nostr.query(
              [{ kinds: [KIND_ATTESTATION], authors: [...trusted], '#a': claims.map((cl) => cl.address), limit: 2000 }],
              { signal },
            )
          : [];
      // Two passes: a verifier who is flagged themselves stops counting (roots excepted).
      const weights = hopWeights(verifiers);
      let claimVerdicts = verdicts(attestations, weights, 'a', addressOwner);
      const flaggedVerifiers = claims
        .filter((cl) => claimVerdicts.get(cl.address)?.status === 'flagged' && (verifiers.get(cl.pubkey) ?? 0) > 0)
        .map((cl) => cl.pubkey);
      if (flaggedVerifiers.length > 0) {
        for (const pk of flaggedVerifiers) weights.delete(pk);
        claimVerdicts = verdicts(attestations, weights, 'a', addressOwner);
      }

      const pharmacists = new Set<string>();
      const members = new Set<string>();
      const flagged = new Set<string>();
      for (const cl of claims) {
        const v = claimVerdicts.get(cl.address);
        if (v?.status === 'flagged') {
          flagged.add(cl.pubkey);
          continue;
        }
        const isRootPharmacist = cl.role === 'pharmacist' && verifiers.get(cl.pubkey) === 0;
        const verified = v?.status === 'verified' || isRootPharmacist;
        if (verified) (cl.role === 'pharmacist' ? pharmacists : members).add(cl.pubkey);
      }
      for (const pk of flagged) {
        pharmacists.delete(pk);
        members.delete(pk);
      }

      return { roots, verifiers, recommendedBy: recBy, claims, claimVerdicts, pharmacists, members, flagged, recommendations: allRecs };
    },
    refetchInterval: 15000,
  });
}

export interface OfferTrust {
  /** Verified pharmacists who batch checked this offer event. */
  batchCheckedBy: string[];
  /** Flagged by a verifier or verified pharmacist. */
  flagged: boolean;
}

export interface OfferRef {
  id: string;
  pubkey: string;
}

/**
 * Batch checks and flags on offers. Verified pharmacists weigh 1 (they can batch
 * check and flag); verifiers weigh by hop (they can flag). The poster's own
 * attestations are ignored.
 */
export function useOfferTrust(offers: OfferRef[], trust: TrustState | undefined) {
  const { nostr } = useNostr();
  const weights = useMemo(() => {
    if (!trust) return new Map<string, number>();
    const w = hopWeights(trust.verifiers);
    for (const pk of trust.pharmacists) w.set(pk, Math.max(w.get(pk) ?? 0, 1));
    for (const pk of trust.flagged) w.delete(pk);
    return w;
  }, [trust]);
  const signers = useMemo(() => [...weights.keys()].sort(), [weights]);
  const ids = useMemo(() => offers.map((o) => o.id).sort(), [offers]);

  return useQuery({
    queryKey: ['remedy', 'offer-trust', ids, signers],
    enabled: ids.length > 0 && signers.length > 0,
    queryFn: async (c) => {
      const events = await nostr.query(
        [{ kinds: [KIND_ATTESTATION], authors: signers, '#e': ids, limit: 2000 }],
        { signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]) },
      );
      const owners = new Map(offers.map((o) => [o.id, o.pubkey]));
      const v = verdicts(events, weights, 'e', (id) => owners.get(id));
      const out = new Map<string, OfferTrust>();
      for (const id of ids) {
        const verdict = v.get(id);
        out.set(id, {
          flagged: verdict?.status === 'flagged',
          batchCheckedBy:
            verdict && verdict.status !== 'flagged' ? verdict.validBy.filter((pk) => trust?.pharmacists.has(pk)) : [],
        });
      }
      return out;
    },
    refetchInterval: 15000,
  });
}
