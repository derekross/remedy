import type { NostrEvent, NostrSigner } from '@nostrify/nostrify';
import { z } from 'zod';
import { CheckRequestSchema, CheckResultSchema, type CheckRequest } from './assessment';
import { verifiedPhotoAttestation } from './approval';
import { CHECKER_PUBKEYS, CHECKER_URL } from './constants';
import { sha256 } from './photos';

export type { CheckResult } from './assessment';

export function isCheckExpired(expiresAt: number, now = Date.now()): boolean {
  return expiresAt <= now;
}

async function post(path: string, body: string, signal?: AbortSignal, authorization?: string): Promise<unknown> {
  const res = await fetch(`${CHECKER_URL}${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }, body,
    signal: AbortSignal.any([AbortSignal.timeout(240_000), ...(signal ? [signal] : [])]),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = z.object({ error: z.string().max(500) }).safeParse(data);
    throw new Error(error.success ? error.data.error : `Checker error ${res.status}`);
  }
  return data;
}

/** NIP-98 binds the authenticated donor to the exact bytes assessed, without exposing their private key. */
async function authorizationFor(signer: NostrSigner, path: string, body: string): Promise<string> {
  const auth = await signer.signEvent({ kind: 27235, content: '', created_at: Math.floor(Date.now() / 1000), tags: [
    ['u', `${CHECKER_URL}${path}`], ['method', 'POST'], ['payload', await sha256(new TextEncoder().encode(body).buffer)],
    // A fresh nonce permits immediate exact-event retries without replaying a prior authorization.
    ['nonce', crypto.randomUUID()],
  ] });
  return `Nostr ${btoa(JSON.stringify(auth))}`;
}

export async function checkPackage(signer: NostrSigner, request: CheckRequest, signal: AbortSignal) {
  const body = JSON.stringify(CheckRequestSchema.parse(request));
  const result = CheckResultSchema.parse(await post('/check', body, signal, await authorizationFor(signer, '/check', body)));
  if (result.approved && (result.assessment.status !== 'visually_eligible' || !CHECKER_PUBKEYS.includes(result.checker))) {
    throw new Error('The assessment was not signed by a configured trusted checker. Contact the app operator.');
  }
  return result;
}

export async function requestApproval(signer: NostrSigner, checkId: string, event: NostrEvent, checker: string): Promise<NostrEvent> {
  const body = JSON.stringify({ checkId, event });
  const response = z.object({ attestation: z.unknown() }).parse(await post('/attest', body, undefined, await authorizationFor(signer, '/attest', body)));
  const verified = verifiedPhotoAttestation(response.attestation, CHECKER_PUBKEYS);
  if (!verified || !verified.valid || verified.event.pubkey !== checker || verified.eventId !== event.id || verified.owner !== event.pubkey) {
    throw new Error('The checker returned an invalid or unrelated attestation. Nothing was published.');
  }
  return verified.event;
}
