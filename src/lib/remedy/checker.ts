import { NIP98Client, type NostrEvent, type NostrSigner } from '@nostrify/nostrify';

import type { AskRequest, BrainAnswer } from './brain';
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

/** The box against Lebanon's MoPH lists (from Marcel's Finite brain). Never a reason to reject. */
export type RegistryMatch =
  | { status: 'registered'; marketed: boolean; regNo: string; brand: string; strength: string; form: string; manufacturer: string; release: string }
  | { status: 'not_found'; release: string }
  | { status: 'unavailable' };

export type CheckResult =
  | { approved: true; checkId: string; listing: ApprovedListing; summary: string; checker: string; registry?: RegistryMatch; /** false: approved from the front only, seal not seen. */ sealSeen?: boolean }
  | { approved: false; reason: string };

/**
 * POST to the checker, signed with NIP-98 by the user's own key. The app holds
 * no AI keys: the checker owns them and only answers signed, rate-limited requests.
 */
async function post<T>(signer: NostrSigner, path: string, body: unknown): Promise<T> {
  const client = new NIP98Client({ signer });
  const res = await client.fetch(`${CHECKER_URL.replace(/\/$/, '')}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(150_000),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Checker error ${res.status}`);
  return data;
}

/** Send one required front photo and an optional seal photo to the AI checker. */
export function checkPackage(signer: NostrSigner, photos: [string] | [string, string]): Promise<CheckResult> {
  return post<CheckResult>(signer, '/check', { photos });
}

/** Ask the brain. The checker refuses dose/diagnosis questions and only returns cited answers. */
export function askBrain(signer: NostrSigner, request: AskRequest): Promise<BrainAnswer> {
  return post<BrainAnswer>(signer, '/ask', request);
}

/** Ask the checker to sign its approval of the exact listing event. */
export async function requestApproval(signer: NostrSigner, checkId: string, event: NostrEvent): Promise<NostrEvent> {
  const { attestation } = await post<{ attestation: NostrEvent }>(signer, '/attest', { checkId, event });
  return attestation;
}

/** What the checker read from a "find this medicine" photo (see checker/identify.ts). */
export type IdentifyResult =
  | { found: true; ingredient: string; nameEn: string; nameAr: string; nameFr?: string; strength: string | null; form: string | null; brand: string | null }
  | { found: false; reason: 'unreadable' | 'controlled' }
  | { found: false; reason: 'not_listed'; name: string | null };

/** Ask the AI which medicine a photo shows (an empty bottle, a strip, a label). The photo is not stored or published. */
export function identifyMedicine(signer: NostrSigner, photo: string): Promise<IdentifyResult> {
  return post<IdentifyResult>(signer, '/identify', { photo });
}

/** A town or neighbourhood from place search (OpenStreetMap, via the checker so OSM never sees the user). */
export interface PlaceResult {
  name: string;
  label: string;
  country: string;
  lat: number;
  lon: number;
}

/** Search towns and neighbourhoods by name. Needs a login (NIP-98), like every checker call. */
export async function searchPlaces(signer: NostrSigner, q: string, lang: string): Promise<PlaceResult[]> {
  const { places } = await post<{ places: PlaceResult[] }>(signer, '/places', { q, lang });
  return places;
}
