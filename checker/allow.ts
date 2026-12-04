/**
 * Which medicines Remedy accepts: THE single allow rule, used by /check (offers),
 * /identify (photo search for needs) and /medicines (typed search for needs).
 *
 * Interim rule (Derek, 2026-12-04): a medicine is accepted if and only if its
 * brand is on Lebanon's Ministry of Public Health lists in Marcel's brain
 * (marketed, non-marketed or newly registered) and it is not controlled.
 * Controlled medicines are blocked always, registered or not. If the lists
 * aren't loaded, nothing is accepted (fail closed).
 *
 * When Marcel's drugs/wiki/medicine-tiers page is published in the brain, its
 * tier 1 / tier 2 test plugs in HERE (after the controlled check, before the
 * Ministry match), and nowhere else.
 *
 * The 10 seed cards no longer grant approval; they only supply Arabic/French
 * names when the medicine's ingredient matches one.
 */
import { controlledIngredients } from '../src/lib/remedy/controlled.ts';
import { findCard, SEED_CARDS, type MedicineCard } from '../src/lib/remedy/medicineCards.ts';
import { brandMedicineKey, innKey, innList, brandLabel, prettyMedicineKey } from '../src/lib/remedy/medicineKey.ts';
import { brandKey, brandProducts, matchBox, type Registry, type RegistryMatch, type RegistryProduct } from './registry.ts';

export interface MedicineRead {
  brand: string | null;
  ingredient: string | null;
  ingredients: readonly string[];
  strength: string | null;
  form: string | null;
}

export type Allowed = {
  ok: true;
  /** The medicine key carried in the listing's ingredient label (see medicineKey.ts). */
  key: string;
  /** The Ministry brand as a label value, e.g. "nebilet plus". */
  brand: string;
  nameEn: string;
  nameAr: string;
  nameFr?: string;
  /** A registered match: at this strength when the lists have it, else the brand at another strength. */
  registry: Extract<RegistryMatch, { status: 'registered' }>;
};
export type Refused =
  | { ok: false; reason: 'unreadable' }
  | { ok: false; reason: 'controlled'; controlled: string[] }
  | { ok: false; reason: 'unavailable' }
  | { ok: false; reason: 'not_listed'; name: string | null };

/** Display names: a seed card's translations when the ingredients are exactly that card's, else English everywhere. */
export function namesFor(key: string, card: MedicineCard | undefined): { nameEn: string; nameAr: string; nameFr?: string } {
  if (card) return { nameEn: card.nameEn, nameAr: card.nameAr, ...(card.nameFr ? { nameFr: card.nameFr } : {}) };
  const en = prettyMedicineKey(key);
  return { nameEn: en, nameAr: en };
}

export function allowedMedicine(read: MedicineRead, reg: Registry | undefined): Allowed | Refused {
  const inns = innList(read.ingredient, read.ingredients);
  const brand = read.brand?.trim() || null;
  if (!brand && inns.length === 0) return { ok: false, reason: 'unreadable' };
  // Controlled first, always: by ingredient, and by brand words ("… CODEINE").
  const controlled = controlledIngredients([...inns, read.ingredient, ...read.ingredients, brand]);
  if (controlled.length > 0) return { ok: false, reason: 'controlled', controlled };
  if (!reg) return { ok: false, reason: 'unavailable' };
  // The Ministry lists are by brand: without a brand there is nothing to look up.
  if (!brand) return { ok: false, reason: 'not_listed', name: inns.join(' + ') || null };
  const exact = matchBox(reg, brand, read.strength, read.form);
  const match = exact.status === 'registered' ? exact : matchBox(reg, brand, null, read.form);
  if (match.status !== 'registered') return { ok: false, reason: 'not_listed', name: brand };
  // A seed card supplies translations (and the ingredient, for a known brand read without one).
  const brandCard = inns.length === 0 ? SEED_CARDS.find((c) => c.brands.some((b) => b.toLowerCase() === brand.toLowerCase())) : undefined;
  const key = inns.length > 0 ? innKey(inns) : brandCard ? brandCard.ingredient : brandMedicineKey(match.brand);
  const card = brandCard ?? (inns.length === 1 ? findCard(key) : undefined);
  return { ok: true, key, brand: brandLabel(match.brand), ...namesFor(key, card), registry: match };
}

/** The brand → medicine key for a need picked from the Ministry list (no ingredient known): a seed card's brand maps to its ingredient. */
export function keyForBrand(brand: string): { key: string; card?: MedicineCard } {
  const card = SEED_CARDS.find((c) => c.brands.some((b) => brandLabel(b) === brandLabel(brand)));
  return card ? { key: card.ingredient, card } : { key: brandMedicineKey(brand) };
}

export interface BrandChoice {
  ingredient: string;
  nameEn: string;
  nameAr: string;
  nameFr?: string;
  brand: string;
  brandKey: string;
  products: RegistryProduct[];
}

/**
 * A brand picked from the Ministry list in the Need form. The lists carry no
 * ingredients, so `inns` comes from the model's knowledge of the brand (null when
 * it doesn't know it): it keys the need by ingredient and runs the controlled
 * check, so "ABSTRAL" (fentanyl) or "SOLPADEINE" (codeine) can't be requested.
 */
export function brandChoice(reg: Registry | undefined, brand: string, inns: readonly string[] | null): { ok: true; choice: BrandChoice } | Refused {
  if (!reg) return { ok: false, reason: 'unavailable' };
  const rows = reg.byBrand.get(brandKey(brand));
  if (!rows?.length) return { ok: false, reason: 'not_listed', name: brand };
  const ingredients = innList(inns ?? []);
  const controlled = controlledIngredients([...ingredients, brand]);
  if (controlled.length > 0) return { ok: false, reason: 'controlled', controlled };
  const fromBrand = keyForBrand(rows[0].brand);
  const key = ingredients.length > 0 ? innKey(ingredients) : fromBrand.key;
  const card = ingredients.length === 1 ? findCard(key) : ingredients.length === 0 ? fromBrand.card : undefined;
  return {
    ok: true,
    choice: { ingredient: key, ...namesFor(key, card), brand: rows[0].brand, brandKey: brandLabel(rows[0].brand), products: brandProducts(rows) },
  };
}

/** Prompt for a brand's active ingredients (text only, no photo). */
export function brandIngredientsPrompt(rows: { brand: string; strength: string; form: string; manufacturer: string; country: string }[]): string {
  const products = rows.slice(0, 8).map((r) => [r.strength, r.form].filter(Boolean).join(' ')).filter(Boolean).join('; ');
  const maker = [rows[0]?.manufacturer, rows[0]?.country].filter(Boolean).join(', ');
  return `You name the active ingredients of a medicine brand registered with Lebanon's Ministry of Public Health.
Brand: "${rows[0]?.brand ?? ''}". Registered products: ${products || 'unknown'}. Manufacturer: ${maker || 'unknown'}.
Return ONLY a JSON object: {"known": true or false, "ingredients": [every active ingredient as a lowercase international nonproprietary name]}.
Set "known" to false and "ingredients" to [] if you are not sure which medicine this brand is. Never guess.`;
}
