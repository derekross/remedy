import { useNostr } from '@nostrify/react';
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useOffers } from '@/hooks/useRemedyListings';
import { REMEDY_RELAYS } from '@/lib/remedy/feed';
import { reportRelays } from '@/lib/relaySettings';
import { useAppContext } from '@/hooks/useAppContext';
import type { NostrEvent, NPool } from '@nostrify/nostrify';

import { APP_TAG } from '@/lib/remedy/constants';
import { DISMISSED_REPORTS_KEY, KIND_REPORT, openReports, signReport, tallyReports, type ReportReason } from '@/lib/remedy/reports';

/** Reports on these offers (for the verifier review queue). */
export function useReports(offers: Pick<NostrEvent, 'id' | 'pubkey'>[], enabled = true) {
  const { nostr } = useNostr();
  const ids = offers.map((o) => o.id).sort();
  return useQuery({
    queryKey: ['remedy', 'reports', ids],
    enabled: enabled && ids.length > 0,
    queryFn: async (c) => {
      const events = await nostr.query([{ kinds: [KIND_REPORT], '#e': ids, '#t': [APP_TAG], limit: 1000 }], {
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]),
      });
      return tallyReports(events, new Map(offers.map((o) => [o.id, o.pubkey])));
    },
    refetchInterval: 30000,
  });
}

/**
 * Send a signed report to Remedy's relays (where verified pharmacists read the
 * review queue), not to the user's own relays: it is anonymous and only matters
 * here. The pool resolves once ANY relay answers OK and rejects when every relay
 * refused or failed, so "Report sent" is only ever shown for a stored report.
 */
export async function publishReport(nostr: Pick<NPool, 'event'>, event: NostrEvent, relays: string[] = REMEDY_RELAYS): Promise<void> {
  await nostr.event(event, { relays, signal: AbortSignal.timeout(8000) });
}

/** Publish an anonymous report (one-time key; nothing ties it to this device's accounts). */
export function useReportOffer() {
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  const { config } = useAppContext();
  return useMutation({
    mutationFn: ({ offer, reason }: { offer: Pick<NostrEvent, 'id' | 'pubkey'>; reason: ReportReason }) =>
      // Remedy's relays (the review queue), or the user's own if they turned Remedy's off.
      publishReport(nostr, signReport(offer, reason), reportRelays(config.relayMetadata, config.useAppRelays)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['remedy', 'reports'] }),
  });
}

/**
 * How many reports wait in the review queue, for the Trust link's badge. Counted
 * only for verified pharmacists (`enabled`); everyone else makes no query.
 */
export function useOpenReportCount(me: string | undefined, enabled: boolean): number {
  const offers = useOffers();
  const active = useMemo(
    () => (offers.data ?? []).filter((o) => o.status === 'active' && o.event.pubkey !== me),
    [offers.data, me],
  );
  const reports = useReports(active.map((o) => o.event), enabled);
  const [dismissed] = useLocalStorage<Record<string, number>>(DISMISSED_REPORTS_KEY, {});
  return enabled ? openReports(active, reports.data, dismissed).length : 0;
}
