import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';

import { CHECKER_PUBKEYS, KIND_ATTESTATION, KIND_LISTING, NEED_TAG, OFFER_TAG } from '@/lib/remedy/constants';
import { latestActive, parseListing, type Listing } from '@/lib/remedy/listings';

export interface Offer extends Listing {
  /** True when an AI checker signed a `valid` attestation for this offer. */
  approved: boolean;
}

/** Active need listings. Needs don't require AI approval (they hold no stock). */
export function useNeeds() {
  const { nostr } = useNostr();
  return useQuery({
    queryKey: ['remedy', 'needs'],
    queryFn: async (c) => {
      const events = await nostr.query(
        [{ kinds: [KIND_LISTING], '#t': [NEED_TAG], limit: 300 }],
        { signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]) },
      );
      return latestActive(events.map(parseListing).filter((l): l is Listing => l?.type === 'need'));
    },
    refetchInterval: 15000,
  });
}

/**
 * Active offers, each marked approved / not approved by the AI checker.
 * With no checker configured (dev mode) nothing is approved and the UI says so.
 */
export function useOffers() {
  const { nostr } = useNostr();
  return useQuery({
    queryKey: ['remedy', 'offers', CHECKER_PUBKEYS],
    queryFn: async (c) => {
      const signal = AbortSignal.any([c.signal, AbortSignal.timeout(8000)]);
      const events = await nostr.query([{ kinds: [KIND_LISTING], '#t': [OFFER_TAG], limit: 300 }], { signal });
      const offers = latestActive(events.map(parseListing).filter((l): l is Listing => l?.type === 'offer'));

      let approvedCoords = new Set<string>();
      if (CHECKER_PUBKEYS.length > 0 && offers.length > 0) {
        // Trust boundary: only attestations signed by the configured checker keys count.
        const attestations = await nostr.query(
          [{ kinds: [KIND_ATTESTATION], authors: CHECKER_PUBKEYS, '#a': offers.map((o) => o.coordinate), limit: 1000 }],
          { signal },
        );
        approvedCoords = latestApprovals(attestations);
      }

      return offers.map<Offer>((o) => ({ ...o, approved: approvedCoords.has(o.coordinate) }));
    },
    refetchInterval: 15000,
  });
}

/** Coordinates whose latest checker attestation (per signer + d) is `valid` and not expired. */
function latestApprovals(events: { pubkey: string; created_at: number; tags: string[][] }[]): Set<string> {
  const now = Math.floor(Date.now() / 1000);
  const latest = new Map<string, (typeof events)[number]>();
  for (const e of events) {
    const d = e.tags.find(([n]) => n === 'd')?.[1] ?? '';
    const key = `${e.pubkey}:${d}`;
    const prev = latest.get(key);
    if (!prev || e.created_at > prev.created_at) latest.set(key, e);
  }
  const approved = new Set<string>();
  for (const e of latest.values()) {
    const get = (n: string) => e.tags.find(([t]) => t === n)?.[1];
    const a = get('a');
    const validTo = Number(get('valid_to') ?? get('expiration') ?? Infinity);
    if (a && get('s') === 'valid' && validTo >= now) approved.add(a);
  }
  return approved;
}
