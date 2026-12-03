import { describe, expect, it } from 'vitest';
import { verifyEvent } from 'nostr-tools';

import { signReport, tallyReports } from './reports';

const offer = { id: 'a'.repeat(64), pubkey: 'b'.repeat(64) };

describe('reports', () => {
  it('signs each report with a fresh one-time key', () => {
    const r1 = signReport(offer, 'counterfeit');
    const r2 = signReport(offer, 'counterfeit');
    expect(verifyEvent(r1)).toBe(true);
    expect(r1.pubkey).not.toBe(r2.pubkey);
    expect(r1.tags).toContainEqual(['l', 'counterfeit', 'medex/report']);
  });

  it('tallies reasons and ignores reports naming the wrong poster', () => {
    const posters = new Map([[offer.id, offer.pubkey]]);
    const wrong = signReport({ id: offer.id, pubkey: 'c'.repeat(64) }, 'scam');
    const tally = tallyReports([signReport(offer, 'counterfeit'), signReport(offer, 'counterfeit'), signReport(offer, 'expired'), wrong], posters);
    expect(tally.get(offer.id)).toMatchObject({ total: 3, reasons: { counterfeit: 2, expired: 1 } });
  });
});
