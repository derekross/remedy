import { finalizeEvent, generateSecretKey } from 'nostr-tools';
import type { NostrEvent } from '@nostrify/nostrify';

import { APP_TAG } from './constants';

/**
 * Reports on offers: NIP-56 kind 1984, signed by a one-time key so reporting a
 * fake medicine can't be traced back to the reporter. Because anyone can make
 * unlimited one-time keys, reports never hide anything by themselves: they go
 * to a review queue, and only a trusted verifier's 31871 "invalid" flags an offer.
 */
export const KIND_REPORT = 1984;
export const REPORT_NAMESPACE = 'medex/report';

export const REPORT_REASONS = {
  counterfeit: { en: 'Looks fake or counterfeit', ar: 'يبدو مزيفاً', fr: 'Semble faux ou contrefait' },
  expired: { en: 'Expired', ar: 'منتهي الصلاحية', fr: 'Périmé' },
  opened: { en: 'Opened or used', ar: 'مفتوح أو مستعمل', fr: 'Ouvert ou utilisé' },
  wrong: { en: 'Not the medicine listed', ar: 'ليس الدواء المذكور', fr: 'Ce n’est pas le médicament indiqué' },
  scam: { en: 'Scam, or asked for money', ar: 'احتيال أو طلب مال', fr: 'Arnaque, ou demande d’argent' },
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export const isReportReason = (v: string | undefined): v is ReportReason => Boolean(v && v in REPORT_REASONS);

/** Sign a report on an offer with a fresh key that is thrown away afterwards. */
export function signReport(offer: Pick<NostrEvent, 'id' | 'pubkey'>, reason: ReportReason): NostrEvent {
  return finalizeEvent(
    {
      kind: KIND_REPORT,
      content: '',
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['e', offer.id, 'other'],
        ['p', offer.pubkey, 'other'],
        ['L', REPORT_NAMESPACE],
        ['l', reason, REPORT_NAMESPACE],
        ['t', APP_TAG],
        ['alt', `Remedy report on a medicine offer: ${REPORT_REASONS[reason].en}`],
      ],
    },
    generateSecretKey(),
  );
}

export interface OfferReports {
  total: number;
  reasons: Partial<Record<ReportReason, number>>;
  latestAt: number;
}

/** Count reports per offer id. Reports must name the offer's actual poster. */
export function tallyReports(events: NostrEvent[], posters: Map<string, string>): Map<string, OfferReports> {
  const out = new Map<string, OfferReports>();
  const seen = new Set<string>();
  for (const e of events) {
    if (e.kind !== KIND_REPORT || seen.has(e.id)) continue;
    seen.add(e.id);
    const offerId = e.tags.find(([n]) => n === 'e')?.[1];
    const poster = e.tags.find(([n]) => n === 'p')?.[1];
    const reason = e.tags.find(([n, , ns]) => n === 'l' && ns === REPORT_NAMESPACE)?.[1];
    if (!offerId || !isReportReason(reason) || posters.get(offerId) !== poster) continue;
    const r = out.get(offerId) ?? { total: 0, reasons: {}, latestAt: 0 };
    r.total++;
    r.reasons[reason] = (r.reasons[reason] ?? 0) + 1;
    r.latestAt = Math.max(r.latestAt, e.created_at);
    out.set(offerId, r);
  }
  return out;
}

/** localStorage key: offer id → report count when a reviewer dismissed it (new reports bring it back). */
export const DISMISSED_REPORTS_KEY = 'remedy:dismissed-reports';

/** The review queue: reported offers not dismissed at their current count, most reported first. */
export function openReports<O extends { event: Pick<NostrEvent, 'id'> }>(
  offers: O[],
  tally: Map<string, OfferReports> | undefined,
  dismissed: Record<string, number>,
): { offer: O; r: OfferReports }[] {
  return offers
    .map((offer) => ({ offer, r: tally?.get(offer.event.id) }))
    .filter((x): x is { offer: O; r: OfferReports } => Boolean(x.r) && (dismissed[x.offer.event.id] ?? 0) < x.r!.total)
    .sort((a, b) => b.r.total - a.r.total);
}
