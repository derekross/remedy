import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUser } from '@/hooks/useCurrentUser';

import { CHECKER_PUBKEYS, KIND_ATTESTATION, KIND_LISTING, NEED_TAG, OFFER_TAG } from '@/lib/remedy/constants';
import { activeOf, approvalRecords, isApproved, mergeApprovals, mergeListings, type ApprovalRecord, type SeenListing } from '@/lib/remedy/feed';
import { parseListing, type Listing } from '@/lib/remedy/listings';
import { parseCoordinate } from '@/lib/remedy/messages';

import type { RegistryInfo } from '@/lib/remedy/feed';
export type { RegistryInfo };

export interface Offer extends Listing {
  /** True when an AI checker signed a `valid` attestation for this exact event (edits drop it). */
  approved: boolean;
  /** Set when that approval says the box is registered with Lebanon's MoPH. */
  registry?: RegistryInfo;
}

/*
 * What the feed has seen so far this session. A fetch is merged in rather than
 * replacing it, so a relay that answers first without some event can't make that
 * listing flicker out (see lib/remedy/feed.ts).
 */
let knownNeeds = new Map<string, SeenListing>();
let knownOffers = new Map<string, SeenListing>();
let knownApprovals = new Map<string, ApprovalRecord>();
/** Forget what the feed has seen: tests, and when the user drops relays (their events shouldn't linger). */
export function resetFeedMemory() {
  knownNeeds = new Map();
  knownOffers = new Map();
  knownApprovals = new Map();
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
      const fresh = events.map(parseListing).filter((l): l is Listing => l?.type === 'need');
      knownNeeds = mergeListings(knownNeeds, fresh, Date.now());
      return activeOf(knownNeeds);
    },
    refetchInterval: 15000,
  });
}

/**
 * Active offers, each marked approved / not approved by the AI checker.
 * With no checker configured (dev mode) nothing is approved and the UI says so.
 * The first answer already includes approvals, so nothing appears unapproved and
 * then pops in (or the reverse).
 */
export function useOffers() {
  const { nostr } = useNostr();
  return useQuery({
    queryKey: ['remedy', 'offers', CHECKER_PUBKEYS],
    queryFn: async (c) => {
      const events = await nostr.query(
        [{ kinds: [KIND_LISTING], '#t': [OFFER_TAG], limit: 300 }],
        { signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]) },
      );
      const fresh = events.map(parseListing).filter((l): l is Listing => l?.type === 'offer');
      knownOffers = mergeListings(knownOffers, fresh, Date.now());
      const offers = activeOf(knownOffers);

      if (CHECKER_PUBKEYS.length > 0 && offers.length > 0) {
        // Trust boundary: only attestations signed by the configured checker keys count.
        // Its own time budget: a slow listing fetch must not starve it.
        const attestations = await nostr.query(
          [{ kinds: [KIND_ATTESTATION], authors: CHECKER_PUBKEYS, '#e': offers.map((o) => o.event.id), limit: 1000 }],
          { signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]) },
        );
        knownApprovals = mergeApprovals(knownApprovals, approvalRecords(attestations));
      }

      const now = Math.floor(Date.now() / 1000);
      return offers.map<Offer>((o) => {
        const r = knownApprovals.get(o.event.id);
        const approved = isApproved(r, now);
        return { ...o, approved, registry: approved ? r?.registry : undefined };
      });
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
  const out = new Map<string, RegistryInfo | undefined>();
  for (const [id, r] of approvalRecords(events)) if (isApproved(r, now)) out.set(id, r.registry);
  return out;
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
