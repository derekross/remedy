import type { NostrEvent } from '@nostrify/nostrify';

import { CHECKER_URL } from './constants';

export interface ApprovedListing {
  ingredient: string;
  nameEn: string;
  nameAr: string;
  strength: string;
  form: string;
  expiry: string;
  brand: string | null;
}

export type CheckResult =
  | { approved: true; checkId: string; listing: ApprovedListing; summary: string; checker: string }
  | { approved: false; reason: string };

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${CHECKER_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(150_000),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Checker error ${res.status}`);
  return data;
}

/** Send the front and seal photos to the AI checker. */
export function checkPackage(pubkey: string, photos: [string, string]): Promise<CheckResult> {
  return post<CheckResult>('/check', { pubkey, photos });
}

/** Ask the checker to sign its approval of the exact listing event. */
export async function requestApproval(checkId: string, event: NostrEvent): Promise<NostrEvent> {
  const { attestation } = await post<{ attestation: NostrEvent }>('/attest', { checkId, event });
  return attestation;
}
