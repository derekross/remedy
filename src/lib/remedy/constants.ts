/** Shared Remedy protocol constants. See NIP.md at the repo root. */

/** NIP-99 classified listing (used for both offers and needs). */
export const KIND_LISTING = 30402;
/** NIP-78 app data (medicine cards, lessons, pharmacist claims). */
export const KIND_APP_DATA = 30078;
/** Attestation (Nathan Day's Attestations NIP). */
export const KIND_ATTESTATION = 31871;

/** App tag on every Remedy event, so relays can filter with `#t`. */
export const APP_TAG = 'medex';
export const OFFER_TAG = 'medex-have';
export const NEED_TAG = 'medex-need';

/** NIP-32 label namespace for the active ingredient (relay-filterable via `#l`). */
export const INGREDIENT_NAMESPACE = 'medex/ingredient';

/** Geohash precision allowed in public listings (about 20–40 km cells). Never finer. */
export const GEOHASH_PRECISION = 4;

/**
 * Pubkeys of AI checker services whose approvals Remedy trusts. Offers without a
 * `valid` attestation from one of these keys are hidden. Set with
 * VITE_REMEDY_CHECKER_PUBKEYS (comma-separated hex). Empty = no offers shown.
 */
export const CHECKER_PUBKEYS: string[] = (import.meta.env.VITE_REMEDY_CHECKER_PUBKEYS ?? '')
  .split(',')
  .map((s: string) => s.trim())
  .filter((s: string) => /^[0-9a-f]{64}$/.test(s));

/** URL of the AI checker service (HTTPS in production, e.g. via Tailscale Serve). */
export const CHECKER_URL: string = (import.meta.env.VITE_REMEDY_CHECKER_URL ?? 'http://localhost:8787').replace(/\/$/, '');

/** Attestor Recommendation (Attestations NIP): "I trust this person to verify". */
export const KIND_ATTESTOR_RECOMMENDATION = 31873;
/** Attestations NIP: Attestor Proficiency Declaration (replaceable), our "how I verify" statement. */
export const KIND_PROFICIENCY = 11871;

/**
 * Trust roots: the people at the top of the web of trust (the partner pharmacist).
 * Hex or npub, comma-separated, via VITE_REMEDY_TRUST_ROOTS. Can be overridden on
 * the Trust page for demos (stored on the device).
 */
export const DEFAULT_TRUST_ROOTS: string[] = (import.meta.env.VITE_REMEDY_TRUST_ROOTS ?? '')
  .split(',')
  .map((s: string) => s.trim())
  .filter(Boolean);
