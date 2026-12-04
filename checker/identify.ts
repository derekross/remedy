/**
 * "I need medicine" photo search: read what medicine a container is (an empty
 * bottle, a blister strip, a box, a label) so the Need form can be filled in.
 * Identification only: no seal, expiry or condition check, no attestation, and
 * the photo is neither stored nor logged.
 */
import { controlledIngredients } from '../src/lib/remedy/controlled.ts';
import { SEED_CARDS, type MedicineCard } from '../src/lib/remedy/medicineCards.ts';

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
  | { found: true; ingredient: string; nameEn: string; nameAr: string; nameFr?: string; strength: string | null; form: string | null; brand: string | null }
  | { found: false; reason: 'unreadable' | 'controlled' }
  | { found: false; reason: 'not_listed'; name: string | null };

/** The medicine card for what the model read: the ingredient wins, then an exact brand match. */
export function cardFor(ingredient: string | null, brand: string | null, cards: MedicineCard[] = SEED_CARDS): MedicineCard | undefined {
  const byIngredient = cards.find((c) => c.ingredient === ingredient);
  if (byIngredient) return byIngredient;
  const b = brand?.toLowerCase();
  return b ? cards.find((c) => c.brands.some((x) => x.toLowerCase() === b)) : undefined;
}

const compact = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');

/** The card's own spelling of a strength the model read ("500mg" → "500 mg"), or null if the card has no such strength. */
export function matchStrength(strength: unknown, card: MedicineCard): string | null {
  if (typeof strength !== 'string' || !strength.trim()) return null;
  const s = compact(strength);
  return card.strengths.find((x) => compact(x) === s) ?? null;
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Turn the model's raw JSON into what the Need form can use. The medicine list decides, not the model. */
export function identifyResult(raw: Record<string, unknown> | undefined, cards: MedicineCard[] = SEED_CARDS): IdentifyResult {
  if (!raw || raw.readable !== true) return { found: false, reason: 'unreadable' };
  const ingredient = str(raw.ingredient)?.toLowerCase() ?? null;
  const ingredients = Array.isArray(raw.ingredients) ? raw.ingredients.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 10) : [];
  const brand = str(raw.brand);
  if (!ingredient && !brand && ingredients.length === 0) return { found: false, reason: 'unreadable' };
  const card = cardFor(ingredient, brand, cards);
  if (controlledIngredients([ingredient, ...ingredients]).length > 0 || card?.controlled) return { found: false, reason: 'controlled' };
  if (!card) return { found: false, reason: 'not_listed', name: brand ?? ingredient };
  const formRead = str(raw.form)?.toLowerCase();
  return {
    found: true,
    ingredient: card.ingredient,
    nameEn: card.nameEn,
    nameAr: card.nameAr,
    ...(card.nameFr ? { nameFr: card.nameFr } : {}),
    strength: matchStrength(raw.strength, card),
    form: formRead && card.forms.includes(formRead) ? formRead : null,
    brand,
  };
}
