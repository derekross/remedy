import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUser } from '@/hooks/useCurrentUser';

import { CHECKER_PUBKEYS, KIND_ATTESTATION, KIND_LISTING, NEED_TAG, OFFER_TAG } from '@/lib/remedy/constants';
import { latestActive, parseListing, type Listing } from '@/lib/remedy/listings';
import { parseCoordinate } from '@/lib/remedy/messages';
import { verifiedPhotoAttestation } from '@/lib/remedy/approval';

export interface Offer extends Listing {
  /** True when an AI checker signed a `valid` attestation for this exact event (edits drop it). */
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
 * With no checker configured nothing is approved. Signatures and exact event/owner bindings are checked locally.
 */
export function useOffers() {
  const { nostr } = useNostr();
  return useQuery({
    queryKey: ['remedy', 'offers', CHECKER_PUBKEYS],
    queryFn: async (c) => {
      const signal = AbortSignal.any([c.signal, AbortSignal.timeout(8000)]);
      const events = await nostr.query([{ kinds: [KIND_LISTING], '#t': [OFFER_TAG], limit: 300 }], { signal });
      const offers = latestActive(events.map(parseListing).filter((l): l is Listing => l?.type === 'offer'));

      let approvedIds = new Set<string>();
      if (CHECKER_PUBKEYS.length > 0 && offers.length > 0) {
        // Trust boundary: only attestations signed by the configured checker keys count.
        const attestations = await nostr.query(
          [{ kinds: [KIND_ATTESTATION], authors: CHECKER_PUBKEYS, '#e': offers.map((o) => o.event.id), limit: 1000 }],
          { signal },
        );
        approvedIds = latestApprovals(attestations, offers);
      }

      return offers.map<Offer>((o) => ({ ...o, approved: approvedIds.has(o.event.id) }));
    },
    refetchInterval: 15000,
  });
}

/** Event ids whose latest checker attestation (per signer + d) is `valid` and not expired. */
function latestApprovals(events: unknown[], offers: Listing[]): Set<string> {
  const latest = new Map<string, NonNullable<ReturnType<typeof verifiedPhotoAttestation>>>();
  for (const raw of events) {
    const approval = verifiedPhotoAttestation(raw, CHECKER_PUBKEYS);
    if (!approval) continue;
    const prev = latest.get(approval.key);
    if (!prev || approval.event.created_at > prev.event.created_at
      || (approval.event.created_at === prev.event.created_at && approval.event.id < prev.event.id)) latest.set(approval.key, approval);
  }
  const approved = new Set<string>();
  for (const approval of latest.values()) {
    if (approval.valid && offers.some((offer) => offer.event.id === approval.eventId && offer.event.pubkey === approval.owner)) approved.add(approval.eventId);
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
