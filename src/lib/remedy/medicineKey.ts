/**
 * Medicine keys: how a need and an offer recognise the same medicine. Pure, no
 * browser or Node dependencies: shared by the app and the checker.
 *
 * - From the active ingredients (INNs) when known: lowercase, salts dropped,
 *   sorted, joined " + " ("hydrochlorothiazide + nebivolol"), so the order on the
 *   box doesn't matter and Panadol = Tylenol = paracetamol.
 * - Otherwise from the Ministry brand: "brand:nebilet plus". The Ministry lists
 *   name brands, not ingredients, so a need picked from the list carries only the
 *   brand. Listings also carry the brand in its own label, and two listings match
 *   when either the key or the brand is the same (see sameMedicine).
 */

/** Salt and hydrate words that don't change which medicine it is ("losartan potassium" = losartan). */
const SALTS = new Set([
  'hydrochloride', 'hcl', 'dihydrochloride', 'sodium', 'potassium', 'calcium', 'magnesium', 'besylate', 'besilate',
  'maleate', 'phosphate', 'sulfate', 'sulphate', 'mesylate', 'mesilate', 'fumarate', 'succinate', 'tartrate',
  'citrate', 'acetate', 'bromide', 'hydrobromide', 'monohydrate', 'dihydrate', 'trihydrate', 'hemihydrate',
  'anhydrous', 'base', 'hyclate', 'disodium', 'axetil', 'dipropionate', 'propionate', 'valerate', 'medoxomil',
  'malate', 'oxalate', 'lactate', 'gluconate', 'carbonate',
]);

const clean = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();

/** One ingredient name, salts dropped from the end ("nebivolol hydrochloride" → "nebivolol"). */
export function innName(raw: string): string {
  const words = clean(raw).split(' ').filter(Boolean);
  while (words.length > 1 && SALTS.has(words[words.length - 1])) words.pop();
  return words.join(' ');
}

/** The ingredients read off a box, split on + / , "and", cleaned and de-duplicated. */
export function innList(...raws: (string | null | undefined | readonly (string | null | undefined)[])[]): string[] {
  const out = new Set<string>();
  for (const r of raws.flat()) {
    if (!r) continue;
    for (const part of String(r).split(/\s*(?:\+|\/|,|&|\band\b)\s*/i)) {
      const n = innName(part);
      if (n && !/^\d/.test(n)) out.add(n);
    }
  }
  return [...out];
}

/** Order-insensitive key for a set of ingredients. */
export const innKey = (inns: readonly string[]) => [...new Set(inns.map(innName).filter(Boolean))].sort().join(' + ');

/** A Ministry brand as a label value: lowercase letters, digits, single spaces. */
export const brandLabel = (brand: string) => clean(brand).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

export const BRAND_KEY_PREFIX = 'brand:';
export const brandMedicineKey = (brand: string) => `${BRAND_KEY_PREFIX}${brandLabel(brand)}`;

/** "hydrochlorothiazide + nebivolol" → "Hydrochlorothiazide + Nebivolol"; "brand:nebilet plus" → "Nebilet Plus". */
export function prettyMedicineKey(key: string): string {
  const k = key.startsWith(BRAND_KEY_PREFIX) ? key.slice(BRAND_KEY_PREFIX.length) : key;
  return k.replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

/** Same medicine: same key, or the same Ministry brand when both carry one. */
export function sameMedicine(a: { ingredient: string; brand?: string }, b: { ingredient: string; brand?: string }): boolean {
  if (a.ingredient === b.ingredient) return true;
  return Boolean(a.brand && b.brand && a.brand === b.brand);
}
