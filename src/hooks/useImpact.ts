import { useEffect, useMemo, useState } from 'react';
import { useNostr } from '@nostrify/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NostrEvent, NostrFilter } from '@nostrify/nostrify';

import { APP_TAG, CHECKER_PUBKEYS, KIND_ATTESTATION, KIND_LISTING, NEED_TAG, OFFER_TAG } from '@/lib/remedy/constants';
import { computeImpact } from '@/lib/remedy/impact';

const QUERY_KEY = ['remedy', 'impact', CHECKER_PUBKEYS] as const;

/** The public events behind the Impact page: every Remedy listing, and the checker's approvals. */
export function impactFilters(since?: number): NostrFilter[] {
  const s = since ? { since } : {};
  const filters: NostrFilter[] = [{ kinds: [KIND_LISTING], '#t': [OFFER_TAG, NEED_TAG], limit: 2000, ...s }];
  // Trust boundary: approvals count only from the configured checker keys.
  if (CHECKER_PUBKEYS.length > 0) filters.push({ kinds: [KIND_ATTESTATION], authors: CHECKER_PUBKEYS, '#t': [APP_TAG], limit: 4000, ...s });
  return filters;
}

/*
 * Every event seen this session, by id. A refetch is merged in, so a relay that
 * answers first without some event can't make a number drop (see feed.ts).
 */
const seen = new Map<string, NostrEvent>();
const remember = (events: NostrEvent[]) => {
  for (const e of events) seen.set(e.id, e);
  return [...seen.values()];
};

/**
 * Live impact numbers. Loads every listing and approval, then keeps a
 * subscription open so a new listing shows up within a second or two; a slow
 * refetch backs the subscription up. `fresh` holds the keys of feed items that
 * arrived live, for the page to highlight.
 */
export function useImpact() {
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [liveSince] = useState(() => Math.floor(Date.now() / 1000));
  const [live, setLive] = useState(false);

  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (c) => {
      const events = await nostr.query(impactFilters(), { signal: AbortSignal.any([c.signal, AbortSignal.timeout(10000)]) });
      return remember(events);
    },
    refetchInterval: 60000,
  });

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        for await (const msg of nostr.req(impactFilters(liveSince), { signal: controller.signal })) {
          if (msg[0] === 'EOSE') setLive(true);
          if (msg[0] === 'CLOSED') setLive(false);
          if (msg[0] !== 'EVENT') continue;
          const event = msg[2];
          if (seen.has(event.id)) continue;
          queryClient.setQueryData(QUERY_KEY, remember([event]));
          setNow(Math.floor(Date.now() / 1000));
        }
      } catch {
        // Aborted on unmount, or the relays dropped: the periodic refetch carries on.
      }
      setLive(false);
    })();
    return () => controller.abort();
  }, [nostr, queryClient, liveSince]);

  // "3 min ago" labels and the timeline's current hour move on without new events.
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30000);
    return () => clearInterval(id);
  }, []);

  const stats = useMemo(
    () => (query.data ? computeImpact(query.data, CHECKER_PUBKEYS, now) : undefined),
    [query.data, now],
  );

  /** Feed items newer than the page itself: they arrived while it was open. */
  const fresh = useMemo(() => new Set((stats?.recent ?? []).filter((i) => i.at >= liveSince).map((i) => i.key)), [stats, liveSince]);

  return { stats, isLoading: query.isLoading, isError: query.isError && !query.data, live, fresh, now, devMode: CHECKER_PUBKEYS.length === 0 };
}
