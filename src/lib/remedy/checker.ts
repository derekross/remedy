import { NIP98Client, type NostrEvent, type NostrSigner } from '@nostrify/nostrify';

import type { AskRequest, BrainAnswer } from './brain';
import { CHECKER_URL } from './constants';

export interface ApprovedListing {
  /** Medicine key (see medicineKey.ts). */
  ingredient: string;
  nameEn: string;
  nameAr: string;
  nameFr?: string;
  strength: string;
  form: string;
  /** null when the box shows no readable expiry date (optional). */
  expiry: string | null;
  /** The brand as read off the box. */
  brand: string | null;
  /** The Ministry brand label the box matched ("nebilet plus"). */
  brandKey?: string;
}

/** The box against Lebanon's MoPH lists (from Marcel's Finite brain): the allow list, shown as a label on approvals. */
export type RegistryMatch =
  | { status: 'registered'; marketed: boolean; regNo: string; brand: string; strength: string; form: string; manufacturer: string; release: string }
  | { status: 'not_found'; release: string }
  | { status: 'unavailable' };

export type CheckResult =
  | { approved: true; checkId: string; listing: ApprovedListing; summary: string; checker: string; registry?: RegistryMatch; /** Marcel's tier: over the counter or normal prescription. */ tier?: MedicineTier; /** false: approved from the front only, seal not seen. */ sealSeen?: boolean }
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
/** A strength and form a Ministry brand is registered in. */
export interface RegistryProduct { strength: string; form: string }

/** Marcel's restriction tiers Remedy allows: 1 over the counter, 2 normal prescription; plus safe supplements. */
export type MedicineTier = 'otc' | 'rx' | 'supplement';

/** The i18n key for a tier's label. */
export const tierKey = (tier: MedicineTier) =>
  tier === 'otc' ? 'common.tier.otc' as const : tier === 'rx' ? 'common.tier.rx' as const : 'common.tier.supplement' as const;

/** A medicine the Need form can ask for: an active ingredient (any brand) or a Ministry-listed brand, with its key and products. */
export interface MedicineChoice {
  /** Medicine key for the need's ingredient label (see medicineKey.ts). */
  ingredient: string;
  nameEn: string;
  nameAr: string;
  nameFr?: string;
  /** The brand as printed in the Ministry lists ("NEBILET PLUS"), as read off a box, or the generic name for a generic pick. */
  brand: string;
  /** The brand as a label value ("nebilet plus"); "" when any brand will do. */
  brandKey: string;
  products: RegistryProduct[];
  tier?: MedicineTier;
  /** Picked by active ingredient: any brand. */
  generic?: true;
}

export type IdentifyResult =
  | (MedicineChoice & { found: true; strength: string | null; form: string | null })
  | { found: false; reason: 'unreadable' | 'controlled' | 'unavailable' }
  | { found: false; reason: 'not_listed' | 'no_ingredient'; name: string | null };

/** Ask the AI which medicine a photo shows (an empty bottle, a strip, a label). The photo is not stored or published. */
export function identifyMedicine(signer: NostrSigner, photo: string): Promise<IdentifyResult> {
  return post<IdentifyResult>(signer, '/identify', { photo });
}

/** Type-to-search the Ministry of Health list for the Need form. Signed like every checker call; the query isn't logged. */
export async function searchMedicines(signer: NostrSigner, q: string): Promise<MedicineChoice[]> {
  const { medicines } = await post<{ medicines: MedicineChoice[] }>(signer, '/medicines', { q });
  return medicines;
}

/** What picking a brand from the search returns: the medicine with its ingredient key, or why it can't be requested. */
export type MedicineResolution =
  | (MedicineChoice & { found: true })
  | { found: false; reason: 'controlled' | 'unavailable' | 'unreadable' }
  | { found: false; reason: 'not_listed' | 'no_ingredient'; name: string | null };

/** Resolve a picked brand: the checker looks up its active ingredients and refuses controlled medicines. */
export function resolveMedicine(signer: NostrSigner, brand: string): Promise<MedicineResolution> {
  return post<MedicineResolution>(signer, '/medicine', { brand });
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

/** The town around a position ("Use my location"). Send only a point rounded to ~5 km (see lookupPoint). */
export async function locateTown(signer: NostrSigner, lat: number, lon: number, lang: string): Promise<PlaceResult | null> {
  const { place } = await post<{ place: PlaceResult | null }>(signer, '/locate', { lat, lon, lang });
  return place;
}
