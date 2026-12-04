/**
 * Which medicines Remedy accepts: THE single allow rule, used by /check (offers),
 * /identify (photo search for needs), /medicines and /medicine (typed search for needs).
 *
 * Marcel's restriction tiers (brain: drugs/wiki/medication-restriction-tiers.md).
 * Derek: allow tier 1 and tier 2, i.e. OTC and normal prescription, by ACTIVE
 * INGREDIENT, not brand ("CVS or Walgreens isn't approved, but the Ministry
 * supports those active ingredients"):
 *
 *  0. Marcel's tiers check the OTC list FIRST ("brand name on the OTC list → OTC"):
 *     an ingredient combination that is exactly an OTC-list product is OTC even when
 *     one ingredient is under Law 673. Today that is only SOLPADEINE (paracetamol
 *     500 mg + caffeine 30 mg + codeine 8 mg), which Lebanon sells without a
 *     prescription. Any other combination with codeine (co-codamol, plain codeine)
 *     stays controlled.
 *  0b. Codeine combinations (Derek, 2026-12-04, "allow low-dose codeine combinations"):
 *     codeine mixed with at least one other active ingredient (cold and flu tablets,
 *     co-codamol type painkillers) is not refused for the codeine, as long as the
 *     combination is on the Ministry lists (rule 3). Plain codeine stays controlled,
 *     and so does any combination with another controlled substance. Strength is not
 *     checked: the label's per-ingredient doses aren't read reliably.
 *  1. Controlled → refused: Law 673 tables 1–3 from the brain (by substance),
 *     plus Remedy's own hard-coded list as a safety net. Table 4 precursors
 *     (pseudoephedrine) are not Marcel's controlled tier and pass.
 *  2. OTC: the ingredient combination is on the National OTC list → allowed, tier "otc".
 *  3. Prescription: the combination is that of a product on the Ministry lists,
 *     marketed OR registered-but-not-marketed (via the ingredient index,
 *     ingredients.ts) → allowed, tier "rx". Derek, 2026-12-04: "if the medication
 *     is not marketed and/or needs a prescription and/or is tier 1 and tier 2 it
 *     should be permitted". Marketed brands are still listed first.
 *  3b. Supplements (Derek, 2026-12-04: "supplements are NOT on the ministry data, but
 *     they should be accepted"): when every ingredient is a safe vitamin, mineral,
 *     omega-3 or probiotic (supplements.ts), the box is allowed, tier "supplement".
 *     Checked after the controlled check and the Ministry lists.
 *  4. Anything else → refused.
 *
 * Exact combination: a single-ingredient box needs a single-ingredient listed product;
 * a combination needs that same combination (each part being listed separately is
 * not enough). Brand and strength don't decide; the brand only adds a registry label.
 * Without Law 673 or the Ministry list loaded, nothing passes (fail closed).
 *
 * The 10 seed cards only supply Arabic/French names.
 */
import { findCard, SEED_CARDS, type MedicineCard } from '../src/lib/remedy/medicineCards.ts';
import { brandLabel, innKey, innList, prettyMedicineKey } from '../src/lib/remedy/medicineKey.ts';
import { searchIngredients, type IngredientIndex } from './ingredients.ts';
import { brandKey, brandProducts, matchBox, rowsForBrand, type Registry, type RegistryMatch, type RegistryProduct } from './registry.ts';
import { controlledBy, precursorsIn, type Law673, type OtcList } from './rules.ts';
import { isSupplement } from './supplements.ts';

/** Marcel's tier 1 (over the counter) or tier 2 (normal prescription), or a safe supplement (rule 3b). */
export type Tier = 'otc' | 'rx' | 'supplement';

/** Everything the rule reads, all from the brain. */
export interface Lists {
  reg?: Registry;
  index?: IngredientIndex;
  otc?: OtcList;
  law673?: Law673;
}

export interface MedicineRead {
  brand: string | null;
  ingredient: string | null;
  ingredients: readonly string[];
  strength: string | null;
  form: string | null;
}

export type Allowed = {
  ok: true;
  /** The medicine key carried in the listing's ingredient label: the INN combination. */
  key: string;
  /** The box brand as a label value when it is a Ministry or OTC brand ("nebilet plus"), else "". */
  brand: string;
  nameEn: string;
  nameAr: string;
  nameFr?: string;
  tier: Tier;
  /** Precursors present (Law 673 table 4): allowed, flagged in the log for Marcel. */
  precursors: string[];
  /** The box's own brand on the Ministry lists, when it is (a label, not the gate). */
  registry?: Extract<RegistryMatch, { status: 'registered' }>;
  /** Strengths and forms listed for this medicine (this brand's if listed, else any listed brand's). */
  products: RegistryProduct[];
};
export type Refused =
  | { ok: false; reason: 'unreadable' }
  | { ok: false; reason: 'no_ingredient'; name: string | null }
  | { ok: false; reason: 'controlled'; controlled: string[] }
  | { ok: false; reason: 'unavailable' }
  | { ok: false; reason: 'not_listed'; name: string | null }
  /** The label's ingredients have nothing in common with the brand's known ones (a relabelled box). */
  | { ok: false; reason: 'label_mismatch'; name: string | null };

/** Display names: a seed card's translations when the ingredients are exactly that card's, else English everywhere. */
export function namesFor(key: string, card: MedicineCard | undefined): { nameEn: string; nameAr: string; nameFr?: string } {
  if (card) return { nameEn: card.nameEn, nameAr: card.nameAr, ...(card.nameFr ? { nameFr: card.nameFr } : {}) };
  const en = prettyMedicineKey(key);
  return { nameEn: en, nameAr: en };
}

const isMarketed = (reg: Registry, key: string) => (reg.byBrand.get(key) ?? []).some((r) => r.marketed);

/** Marketed Ministry brands (keys) whose ingredients are exactly this combination. */
/** Ministry brands (marketed or not) with this combination, marketed ones first. */
export function listedBrandsFor(l: Lists, combo: string): string[] {
  if (!l.reg || !l.index) return [];
  const brands = (l.index.combos.get(combo) ?? []).filter((k) => l.reg!.byBrand.has(k));
  return [...brands.filter((k) => isMarketed(l.reg!, k)), ...brands.filter((k) => !isMarketed(l.reg!, k))];
}

/** The tier of an ingredient combination, or undefined when it isn't OTC or on the Ministry lists. */
export function tierOf(l: Lists, combo: string): Tier | undefined {
  if (l.otc?.combos.has(combo)) return 'otc';
  if (listedBrandsFor(l, combo).length > 0) return 'rx';
  return undefined;
}

/** The OTC list entry for a box brand ("ADOL", "ADVIL COLD & SINUS"). */
function otcBrand(l: Lists, brand: string | null) {
  if (!brand || !l.otc) return undefined;
  return l.otc.byBrand.get(brandKey(brand));
}

/** Products listed for a combination: this brand's when it's on the lists, else up to 4 listed brands' (marketed first). */
function productsFor(l: Lists, combo: string, brandRows: ReturnType<typeof rowsForBrand>): RegistryProduct[] {
  if (brandRows.length) return brandProducts(brandRows);
  if (!l.reg) return [];
  const rows = listedBrandsFor(l, combo).slice(0, 4).flatMap((k) => l.reg!.byBrand.get(k) ?? []);
  return brandProducts(rows).slice(0, 12);
}

const controlledNames = (l: Lists, texts: readonly (string | null | undefined)[]) => controlledBy(l.law673!, texts).map((c) => c.substance);

/** Exactly the ingredient combination of an OTC-list product (rule 0 above). */
export const isOtcCombo = (l: Lists, inns: readonly string[]): boolean => inns.length > 0 && Boolean(l.otc?.combos.has(innKey(inns)));

/** Codeine plus at least one other active ingredient (rule 0b). */
export const isCodeineCombo = (inns: readonly string[]): boolean => inns.length >= 2 && inns.includes('codeine');

/**
 * Controlled substances that refuse a box: none for an OTC-list combination (Marcel:
 * OTC list first), and codeine doesn't count inside a codeine combination (rule 0b).
 */
const controlledUnlessOtc = (l: Lists, inns: readonly string[], texts: readonly (string | null | undefined)[]) => {
  if (isOtcCombo(l, inns)) return [];
  const found = controlledNames(l, texts);
  return isCodeineCombo(inns) ? found.filter((c) => c !== 'codeine') : found;
};

export function allowedMedicine(read: MedicineRead, l: Lists): Allowed | Refused {
  const brand = read.brand?.trim() || null;
  let inns = innList(read.ingredient, read.ingredients);
  if (!brand && inns.length === 0) return { ok: false, reason: 'unreadable' };
  if (!l.reg || !l.law673) return { ok: false, reason: 'unavailable' };
  // Controlled first: by what was read, and by brand words ("… CODEINE"), unless the
  // combination is exactly an OTC-list product (Marcel's tiers check the OTC list first).
  const controlled = controlledUnlessOtc(l, inns, [...inns, read.ingredient, ...read.ingredients, brand]);
  if (controlled.length > 0) return { ok: false, reason: 'controlled', controlled };

  const rows = brand ? rowsForBrand(l.reg, brand) : [];
  const otc = otcBrand(l, brand);
  // The brand's own known ingredients (the OTC list's are authoritative, else the index).
  const brandInns = otc?.inns ?? (rows.length ? l.index?.brands.get(brandKey(rows[0].brand)) ?? undefined : undefined);
  if (inns.length > 0 && brandInns?.length) {
    // A controlled brand stays controlled whatever its label claims (a "paracetamol" sticker
    // on a controlled brand's box).
    const cb = controlledUnlessOtc(l, innList(brandInns), [...brandInns, brand]);
    if (cb.length > 0) return { ok: false, reason: 'controlled', controlled: cb };
    // Label and brand must share at least one ingredient. Not an exact match: the index
    // misses ingredients of some combinations, and a partial miss must not refuse a real box.
    const known = new Set(innList(brandInns));
    if (!inns.some((i) => known.has(i))) return { ok: false, reason: 'label_mismatch', name: brand };
  }
  // No ingredient read: a listed brand's known ingredients stand in (the OTC list's are authoritative).
  if (inns.length === 0) {
    const known = otc?.inns ?? (rows.length ? l.index?.brands.get(brandKey(rows[0].brand)) ?? undefined : undefined);
    if (!known?.length) return { ok: false, reason: 'no_ingredient', name: brand };
    inns = [...known];
    const c2 = controlledUnlessOtc(l, inns, inns);
    if (c2.length > 0) return { ok: false, reason: 'controlled', controlled: c2 };
  }

  const key = innKey(inns);
  let tier = tierOf(l, key);
  // A box whose own brand is a Ministry brand with no known ingredients (not indexed yet, or
  // the model didn't know it, e.g. 123 COLD AND FLU) passes as prescription: its combination
  // is, by definition, the listed one.
  if (!tier && rows.length && !l.index?.brands.get(brandKey(rows[0].brand))?.length) {
    // On this path nothing confirms the label against the brand, so the codeine exemption
    // needs a multi-ingredient product (cold and flu style, 3+ actives): a codeine +
    // one-other "label" on an unknown brand stays controlled.
    if (inns.includes('codeine') && inns.length < 3) return { ok: false, reason: 'controlled', controlled: ['codeine'] };
    tier = 'rx';
  }
  if (!tier && otc) tier = 'otc';
  if (!tier && isSupplement(inns)) tier = 'supplement';
  if (!tier) return { ok: false, reason: 'not_listed', name: prettyMedicineKey(key) };

  let registry: Extract<RegistryMatch, { status: 'registered' }> | undefined;
  if (brand && rows.length) {
    const exact = matchBox(l.reg, brand, read.strength, read.form);
    const any = exact.status === 'registered' ? exact : matchBox(l.reg, brand, null, read.form);
    if (any.status === 'registered') registry = any;
  }
  const card = inns.length === 1 ? findCard(key) : undefined;
  return {
    ok: true,
    key,
    brand: registry ? brandLabel(registry.brand) : otc ? brandLabel(otc.brand) : '',
    ...namesFor(key, card),
    tier,
    precursors: precursorsIn(l.law673, inns),
    ...(registry ? { registry } : {}),
    products: productsFor(l, key, rows),
  };
}

export interface MedicineOption {
  /** The INN combination key, or a brand key ("brand:…") for a brand the index doesn't know yet. */
  ingredient: string;
  nameEn: string;
  nameAr: string;
  nameFr?: string;
  /** The Ministry brand as printed ("NEBILET PLUS"), or the generic name for a generic pick. */
  brand: string;
  /** The brand as a label value, "" for a generic pick. */
  brandKey: string;
  products: RegistryProduct[];
  tier?: Tier;
  /** Picked by ingredient (any brand), not by brand. */
  generic?: true;
}

/**
 * A brand picked from the Ministry list in the Need form. `modelInns` is the model's
 * knowledge of the brand, used only when neither the OTC list nor the index has it.
 */
export function brandChoice(l: Lists, brand: string, modelInns: readonly string[] | null): { ok: true; choice: MedicineOption } | Refused {
  if (!l.reg || !l.law673) return { ok: false, reason: 'unavailable' };
  const rows = l.reg.byBrand.get(brandKey(brand));
  if (!rows?.length) return { ok: false, reason: 'not_listed', name: brand };
  const k = brandKey(rows[0].brand);
  const otc = l.otc?.byBrand.get(k);
  const inns = innList(otc?.inns ?? l.index?.brands.get(k) ?? modelInns ?? []);
  const controlled = controlledUnlessOtc(l, inns, [...inns, brand]);
  if (controlled.length > 0) return { ok: false, reason: 'controlled', controlled };
  const card = SEED_CARDS.find((c) => c.brands.some((b) => brandLabel(b) === brandLabel(rows[0].brand)));
  const key = inns.length ? innKey(inns) : card ? card.ingredient : `brand:${brandLabel(rows[0].brand)}`;
  const tier: Tier | undefined = (inns.length ? tierOf(l, key) : undefined) ?? (otc ? 'otc' : 'rx');
  if (!tier) return { ok: false, reason: 'not_listed', name: rows[0].brand };
  const named = inns.length === 1 ? findCard(key) : inns.length === 0 ? card : undefined;
  return {
    ok: true,
    choice: { ingredient: key, ...namesFor(key, named), brand: rows[0].brand, brandKey: brandLabel(rows[0].brand), products: brandProducts(rows), tier },
  };
}

/** Generic picks for a typed ingredient name ("paracetamol", "acetaminophen"): OTC or Ministry-listed combinations, never controlled. */
export function genericChoices(l: Lists, query: string, limit = 4): MedicineOption[] {
  if (!l.reg || !l.law673) return [];
  const q = innList(query)[0] ?? '';
  if (q.length < 3) return [];
  const combos = new Set<string>();
  if (l.index) for (const c of searchIngredients(l.index, query, limit * 3)) combos.add(c);
  if (l.otc) for (const c of l.otc.combos.keys()) if (c.split(' + ').some((inn) => inn.startsWith(q))) combos.add(c);
  const out: MedicineOption[] = [];
  const sorted = [...combos].sort((a, b) => Number(a.includes(' + ')) - Number(b.includes(' + ')) || a.length - b.length || a.localeCompare(b));
  for (const combo of sorted) {
    if (out.length >= limit) break;
    const tier = tierOf(l, combo);
    if (!tier || controlledUnlessOtc(l, combo.split(' + '), combo.split(' + ')).length > 0) continue;
    const names = namesFor(combo, combo.includes(' + ') ? undefined : findCard(combo));
    out.push({ ingredient: combo, ...names, brand: names.nameEn, brandKey: '', products: productsFor(l, combo, []), tier, generic: true });
  }
  return out;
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
