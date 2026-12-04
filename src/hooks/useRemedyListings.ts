import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUser } from '@/hooks/useCurrentUser';

import { CHECKER_PUBKEYS, KIND_ATTESTATION, KIND_LISTING, NEED_TAG, OFFER_TAG } from '@/lib/remedy/constants';
import { latestActive, parseListing, type Listing } from '@/lib/remedy/listings';
import { parseCoordinate } from '@/lib/remedy/messages';

/** What the checker's approval says about Lebanon's MoPH lists (its `registry` tag), when the box matched. */
export interface RegistryInfo { regNo: string; release: string; marketed: boolean }

export interface Offer extends Listing {
  /** True when an AI checker signed a `valid` attestation for this exact event (edits drop it). */
  approved: boolean;
  /** Set when that approval says the box is registered with Lebanon's MoPH. */
  registry?: RegistryInfo;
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

      let approvedIds = new Map<string, RegistryInfo | undefined>();
      if (CHECKER_PUBKEYS.length > 0 && offers.length > 0) {
        // Trust boundary: only attestations signed by the configured checker keys count.
        const attestations = await nostr.query(
          [{ kinds: [KIND_ATTESTATION], authors: CHECKER_PUBKEYS, '#e': offers.map((o) => o.event.id), limit: 1000 }],
          { signal },
        );
        approvedIds = latestApprovals(attestations);
      }

      return offers.map<Offer>((o) => ({ ...o, approved: approvedIds.has(o.event.id), registry: approvedIds.get(o.event.id) }));
    },
    refetchInterval: 15000,
  });
}

/**
 * Event ids whose latest checker attestation (per signer + d) is `valid` and not expired,
 * with its MoPH registry tag (`["registry", "lb-moph", <reg. no>, <date>, "marketed" | "not-marketed"]`) if any.
 */
export function latestApprovals(events: { pubkey: string; created_at: number; tags: string[][] }[]): Map<string, RegistryInfo | undefined> {
  const now = Math.floor(Date.now() / 1000);
  const latest = new Map<string, (typeof events)[number]>();
  for (const e of events) {
    const d = e.tags.find(([n]) => n === 'd')?.[1] ?? '';
    const key = `${e.pubkey}:${d}`;
    const prev = latest.get(key);
    if (!prev || e.created_at > prev.created_at) latest.set(key, e);
  }
  const approved = new Map<string, RegistryInfo | undefined>();
  for (const e of latest.values()) {
    const get = (n: string) => e.tags.find(([t]) => t === n)?.[1];
    const id = get('e');
    const validTo = Number(get('valid_to') ?? get('expiration') ?? Infinity);
    if (!id || get('s') !== 'valid' || validTo < now) continue;
    const r = e.tags.find(([t, scheme]) => t === 'registry' && scheme === 'lb-moph');
    approved.set(id, r?.[2] ? { regNo: r[2].slice(0, 40), release: (r[3] ?? '').slice(0, 10), marketed: r[4] !== 'not-marketed' } : undefined);
  }
  return approved;
}

/** One listing by its coordinate, including closed ones (a conversation can outlive its listing). */
export function useListing(coordinate: string | undefined) {
  const { nostr } = useNostr();
  return useQuery({
    queryKey: ['remedy', 'listing', coordinate],
    enabled: !!coordinate,
    queryFn: async (c) => {
      const coord = coordinate ? parseCoordinate(coordinate) : undefined;
      if (!coord) return null;
      const events = await nostr.query(
        [{ kinds: [KIND_LISTING], authors: [coord.pubkey], '#d': [coord.d], limit: 5 }],
        { signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]) },
      );
      const latest = events.sort((a, b) => b.created_at - a.created_at)[0];
      return (latest && parseListing(latest)) ?? null;
    },
  });
}

/** Mark the user's own offer as given: republish it with `status: sold`. */
export function useCloseOffer() {
  const { nostr } = useNostr();
  const { user } = useCurrentUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (listing: Listing) => {
      if (!user || listing.event.pubkey !== user.pubkey) throw new Error('Only the person who shared it can close this offer');
      const tags = listing.event.tags.map((t) => (t[0] === 'status' ? ['status', 'sold'] : t));
      const event = await user.signer.signEvent({
        kind: KIND_LISTING,
        content: listing.event.content,
        tags,
        created_at: Math.max(Math.floor(Date.now() / 1000), listing.event.created_at + 1),
      });
      await nostr.event(event, { signal: AbortSignal.timeout(8000) });
      await queryClient.invalidateQueries({ queryKey: ['remedy'] });
    },
  });
}
