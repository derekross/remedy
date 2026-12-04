/**
 * Protocol values with no Vite or browser dependencies, shared by the app and
 * the checker (which runs in plain Node). Re-exported from constants.ts.
 */

/** NIP-78 app data (medicine cards, lessons, pharmacist claims). */
export const KIND_APP_DATA = 30078;

/** App tag on every Remedy event, so relays can filter with `#t`. */
export const APP_TAG = 'medex';

/** NIP-32 label namespace for the active ingredient (relay-filterable via `#l`). */
export const INGREDIENT_NAMESPACE = 'medex/ingredient';

/** NIP-32 label namespace for the Ministry-registered brand (lowercase), so needs and offers can match by brand. */
export const BRAND_NAMESPACE = 'medex/brand';

/** Geohash precision allowed in public listings (about 20–40 km cells). Never finer. */
export const GEOHASH_PRECISION = 4;
