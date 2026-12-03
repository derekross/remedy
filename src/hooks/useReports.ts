import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NostrEvent } from '@nostrify/nostrify';

import { APP_TAG } from '@/lib/remedy/constants';
import { KIND_REPORT, signReport, tallyReports, type ReportReason } from '@/lib/remedy/reports';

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

/** Publish an anonymous report (one-time key; nothing ties it to this device's accounts). */
export function useReportOffer() {
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ offer, reason }: { offer: Pick<NostrEvent, 'id' | 'pubkey'>; reason: ReportReason }) => {
      await nostr.event(signReport(offer, reason), { signal: AbortSignal.timeout(8000) });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['remedy', 'reports'] }),
  });
}
