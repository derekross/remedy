import { describe, expect, it } from 'vitest';
import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools';
import type { NostrEvent } from '@nostrify/nostrify';

import { APP_TAG, KIND_APP_DATA, KIND_ATTESTATION, KIND_ATTESTOR_RECOMMENDATION, KIND_PROFICIENCY } from './constants';
import { addressOwner, deletedAddresses, hopWeights, latestStatements, parseRootsList, recommendationD, recommendedBy, verdicts } from './trust';

const now = () => Math.floor(Date.now() / 1000);

function person() {
  const sk = generateSecretKey();
  return { sk, pk: getPublicKey(sk) };
}

function sign(sk: Uint8Array, kind: number, tags: string[][], created_at = now()): NostrEvent {
  return finalizeEvent({ kind, tags, content: '', created_at }, sk) as NostrEvent;
}

const recommend = (from: { sk: Uint8Array }, to: string, at?: number) =>
  sign(from.sk, KIND_ATTESTOR_RECOMMENDATION, [['d', recommendationD(to)], ['p', to], ['t', APP_TAG]], at);

const attest = (from: { sk: Uint8Array }, target: ['a' | 'e', string], s: string, extra: string[][] = [], at?: number) =>
  sign(from.sk, KIND_ATTESTATION, [['d', `${target[1]}`], target, ['s', s], ['t', APP_TAG], ...extra], at);

const claimAddress = (pk: string) => `${KIND_APP_DATA}:${pk}:medex:pharmacist-claim`;

describe('recommendedBy (one hop of the walk)', () => {
  it('follows recommendations only from the current frontier', () => {
    const root = person();
    const stranger = person();
    const a = person();
    const b = person();
    const recs = recommendedBy([recommend(root, a.pk), recommend(stranger, b.pk)], new Set([root.pk]), new Set());
    expect([...recs.keys()]).toEqual([a.pk]);
  });

  it('honors a deletion only from the recommendation author', () => {
    const root = person();
    const other = person();
    const a = person();
    const rec = recommend(root, a.pk);
    const address = `${KIND_ATTESTOR_RECOMMENDATION}:${root.pk}:${recommendationD(a.pk)}`;
    const foreign = sign(other.sk, 5, [['a', address]]);
    const own = sign(root.sk, 5, [['a', address]]);

    expect(recommendedBy([rec], new Set([root.pk]), deletedAddresses([foreign])).has(a.pk)).toBe(true);
    expect(recommendedBy([rec], new Set([root.pk]), deletedAddresses([own])).has(a.pk)).toBe(false);
  });
});

describe('verdicts', () => {
  const root = person();
  const step1 = person();
  const step2a = person();
  const step2b = person();
  const stranger = person();
  const pharmacist = person();
  const weights = hopWeights(new Map([[root.pk, 0], [step1.pk, 1], [step2a.pk, 2], [step2b.pk, 2]]));
  const target: ['a', string] = ['a', claimAddress(pharmacist.pk)];
  const run = (events: NostrEvent[]) => verdicts(events, weights, 'a', addressOwner).get(target[1]);

  it('a root or step-1 verifier verifies alone', () => {
    expect(run([attest(step1, target, 'valid')])?.status).toBe('verified');
  });

  it('a step-2 verifier counts half; two are needed', () => {
    expect(run([attest(step2a, target, 'valid')])).toMatchObject({ status: 'pending', validScore: 0.5 });
    expect(run([attest(step2a, target, 'valid'), attest(step2b, target, 'valid')])?.status).toBe('verified');
  });

  it('ignores untrusted signers', () => {
    expect(run([attest(stranger, target, 'valid')])).toBeUndefined();
  });

  it('ignores self-verification', () => {
    const self = hopWeights(new Map([[pharmacist.pk, 1]]));
    const v = verdicts([attest(pharmacist, target, 'valid')], self, 'a', addressOwner);
    expect(v.get(target[1])).toBeUndefined();
  });

  it('a root "invalid" flags even when others verified', () => {
    expect(run([attest(step1, target, 'valid'), attest(root, target, 'invalid')])?.status).toBe('flagged');
  });

  it('one step-2 "invalid" only disputes', () => {
    expect(run([attest(step2a, target, 'invalid')])?.status).toBe('disputed');
    expect(run([attest(step1, target, 'valid'), attest(step2a, target, 'invalid')])?.status).toBe('verified');
  });

  it('the latest attestation per verifier wins, so revoked drops out', () => {
    const t = now();
    const events = [attest(step1, target, 'valid', [], t - 10), attest(step1, target, 'revoked', [], t)];
    expect(run(events)).toBeUndefined();
  });

  it('expired attestations are ignored', () => {
    expect(run([attest(step1, target, 'valid', [['valid_to', String(now() - 60)]])])).toBeUndefined();
  });

  it('works for offers by event id, ignoring the poster batch-checking their own offer', () => {
    const offerId = 'f'.repeat(64);
    const w = new Map([[pharmacist.pk, 1], [step1.pk, 1]]);
    const owner = () => pharmacist.pk;
    const own = verdicts([attest(pharmacist, ['e', offerId], 'valid')], w, 'e', owner);
    expect(own.get(offerId)).toBeUndefined();
    const other = verdicts([attest(step1, ['e', offerId], 'valid')], w, 'e', owner);
    expect(other.get(offerId)?.validBy).toEqual([step1.pk]);
  });

  it('only counts kind 31871', () => {
    const wrongKind = sign(step1.sk, KIND_APP_DATA, [['d', 'x'], target, ['s', 'valid']]);
    expect(run([wrongKind])).toBeUndefined();
  });
});

describe('latestStatements', () => {
  it('keeps the latest statement from current verifiers; empty content withdraws', () => {
    const v = person();
    const outsider = person();
    const t = now();
    const st = (p: { sk: Uint8Array }, content: string, at: number) =>
      finalizeEvent({ kind: KIND_PROFICIENCY, tags: [['k', '30078']], content, created_at: at }, p.sk) as NostrEvent;
    const old = st(v, 'I check in person.', t - 10);
    expect(latestStatements([old, st(outsider, 'trust me', t)], new Set([v.pk])).get(v.pk)).toBe('I check in person.');
    expect(latestStatements([old, st(outsider, 'trust me', t)], new Set([v.pk])).has(outsider.pk)).toBe(false);
    expect(latestStatements([old, st(v, '', t)], new Set([v.pk])).has(v.pk)).toBe(false);
  });
});

describe('parseRootsList', () => {
  const a = 'a'.repeat(64);
  const b = 'b'.repeat(64);
  const list = (tags: string[][], content = '') =>
    finalizeEvent({ kind: KIND_APP_DATA, tags: [['d', 'medex:trust-roots'], ...tags], content, created_at: now() }, person().sk) as NostrEvent;
  it('reads public p tags and the decrypted private list, ignoring junk', () => {
    expect(parseRootsList(list([['p', a], ['p', 'nope']]))).toEqual([a]);
    expect(parseRootsList(list([], 'cipher'), JSON.stringify([b, 'x', 1]))).toEqual([b]);
    expect(parseRootsList(list([['p', a]], 'cipher'), 'not json')).toEqual([a]);
  });
});

describe('KIND constants', () => {
  it('uses the Attestations NIP kinds', () => {
    expect(KIND_ATTESTATION).toBe(31871);
    expect(KIND_ATTESTOR_RECOMMENDATION).toBe(31873);
  });
});
