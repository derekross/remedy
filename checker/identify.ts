/**
 * "I need medicine" photo search: read what medicine a container is (an empty
 * bottle, a blister strip, a box, a label) so the Need form can be filled in.
 * Identification only: no seal, expiry or condition check, no attestation, and
 * the photo is neither stored nor logged.
 */
import { allowedMedicine, type Lists, type Tier } from './allow.ts';
import type { RegistryProduct } from './registry.ts';

export const IDENTIFY_PROMPT = `You identify a medicine from one photo for a medicine-sharing app.
The photo may show an empty or used bottle, a blister strip, a box, a tube, an inhaler, a prescription label or a pharmacy label. Being empty, used, opened or damaged does not matter: only identify what medicine it is.
Labels may be in Arabic, French or English. Report only what you can READ; never guess.

Return ONLY a JSON object with these keys:
- "readable": true if you can read which medicine this is
- "brand": the brand name, or null
- "ingredient": the main active ingredient as a lowercase international nonproprietary name (e.g. "paracetamol"), or null
- "ingredients": EVERY active ingredient printed, as lowercase international nonproprietary names, e.g. ["paracetamol", "codeine phosphate"]. Empty list if none readable
- "strength": e.g. "500 mg", or null if not readable
- "form": one of "tablet", "capsule", "syrup", "suspension", "inhaler", "pen", "vial", "cream", or null`;

export type IdentifyResult =
  | {
      found: true;
      /** The medicine key for the need's ingredient label (see medicineKey.ts). */
      ingredient: string;
      nameEn: string;
      nameAr: string;
      nameFr?: string;
      /** The brand: as printed in the Ministry lists ("NEBILET PLUS"), else as read off the box ("CVS Health"). */
      brand: string;
      /** The Ministry or OTC brand as a label value ("nebilet plus"); "" for a brand not on the lists (any brand of the ingredient will do). */
      brandKey: string;
      /** Strengths and forms listed for this medicine, for the Need form's choices. */
      products: RegistryProduct[];
      /** Marcel's tier: over the counter or normal prescription. */
      tier: Tier;
      /** The read strength when it is one of the brand's products, else null. */
      strength: string | null;
      form: string | null;
    }
  | { found: false; reason: 'unreadable' | 'controlled' | 'unavailable' }
  | { found: false; reason: 'not_listed' | 'no_ingredient'; name: string | null };

const compact = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Turn the model's raw JSON into what the Need form can use. The brain's lists decide (allow.ts), not the model. */
export function identifyResult(raw: Record<string, unknown> | undefined, lists: Lists): IdentifyResult {
  if (!raw || raw.readable !== true) return { found: false, reason: 'unreadable' };
  const ingredients = Array.isArray(raw.ingredients) ? raw.ingredients.map((x) => String(x)).slice(0, 10) : [];
  const read = { brand: str(raw.brand), ingredient: str(raw.ingredient), ingredients, strength: str(raw.strength), form: str(raw.form)?.toLowerCase() ?? null };
  const a = allowedMedicine(read, lists);
  if (!a.ok) {
    if (a.reason === 'label_mismatch') return { found: false, reason: 'unreadable' };
    return a.reason === 'not_listed' || a.reason === 'no_ingredient' ? { found: false, reason: a.reason, name: a.name } : { found: false, reason: a.reason };
  }
  const products = a.products;
  const strength = read.strength ? products.find((p) => compact(p.strength) === compact(read.strength!))?.strength ?? null : null;
  const form = read.form && products.some((p) => p.form === read.form) ? read.form : null;
  return {
    found: true,
    ingredient: a.key,
    nameEn: a.nameEn,
    nameAr: a.nameAr,
    ...(a.nameFr ? { nameFr: a.nameFr } : {}),
    brand: a.registry?.brand ?? read.brand ?? a.nameEn,
    brandKey: a.brand,
    products,
    tier: a.tier,
    strength,
    form,
  };
}
