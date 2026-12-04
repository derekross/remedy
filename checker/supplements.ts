/**
 * Safe supplements (Derek, 2026-12-04): testers' vitamin, mineral and probiotic
 * boxes were refused because their ingredient combination isn't a Ministry-listed
 * product (a CVS multivitamin never matches a Lebanese one exactly). A box passes as
 * a supplement when EVERY ingredient read is on this list, after the controlled
 * check (allow.ts). Anything else on the box (herbals, melatonin, potassium,
 * iodine, caffeine, weight-loss or "performance" ingredients) sends it back to the
 * normal rule.
 *
 * Deliberately conservative: everyday vitamins, dietary minerals, omega-3 and
 * probiotics. Left out on purpose, for the partner pharmacist to decide: melatonin
 * (prescription in parts of the world), herbal extracts (interactions, e.g. St John's
 * wort), potassium (hyperkalaemia) and iodine (thyroid).
 */

/** Ingredient names (as innList normalizes them: lowercase, INN, synonyms mapped). */
const SUPPLEMENTS = new Set([
  // Vitamins (INN names; medicineKey.ts maps "vitamin c" etc. to these).
  'retinol', 'beta-carotene', 'betacarotene', 'thiamine', 'riboflavin', 'nicotinamide', 'niacinamide', 'niacin', 'nicotinic acid',
  'pantothenic acid', 'calcium pantothenate', 'dexpanthenol', 'pyridoxine', 'biotin', 'folic acid', 'cyanocobalamin',
  'methylcobalamin', 'hydroxocobalamin', 'ascorbic acid', 'colecalciferol', 'ergocalciferol', 'tocopherol', 'alpha-tocopherol',
  'tocopheryl acetate', 'phytomenadione', 'menaquinone', 'vitamin k2', 'vitamin b complex', 'vitamin b5', 'vitamin b3',
  'vitamin b7', 'vitamin k',
  // Multivitamin labels the model sometimes reads as one ingredient.
  'multivitamin', 'multivitamins', 'multivitamin and minerals', 'multivitamins and minerals', 'multiminerals',
  // Omega-3 and other common supplements.
  'omega-3', 'omega 3', 'omega-3 fatty acids', 'omega 3 fatty acids', 'fish oil', 'cod liver oil', 'eicosapentaenoic acid',
  'docosahexaenoic acid', 'epa', 'dha', 'coenzyme q10', 'ubidecarenone', 'ubiquinone', 'glucosamine', 'chondroitin',
  'collagen', 'lutein', 'zeaxanthin', 'inositol', 'l-carnitine', 'levocarnitine',
  // Probiotics.
  'bacillus clausii', 'saccharomyces boulardii', 'streptococcus thermophilus', 'bacillus coagulans', 'probiotic', 'probiotics',
]);

/** Dietary minerals, matched by first word so salts count ("zinc gluconate", "calcium carbonate", "ferrous fumarate"). */
const MINERALS = new Set(['calcium', 'magnesium', 'zinc', 'iron', 'ferrous', 'ferric', 'selenium', 'copper', 'manganese', 'chromium']);

/** Probiotic genera, matched by first word ("lactobacillus rhamnosus gg"). */
const PROBIOTIC_GENERA = new Set(['lactobacillus', 'lacticaseibacillus', 'limosilactobacillus', 'bifidobacterium']);

export function isSupplementIngredient(inn: string): boolean {
  const name = inn.trim().toLowerCase();
  if (SUPPLEMENTS.has(name)) return true;
  const first = name.split(/[\s-]+/)[0];
  return MINERALS.has(first) || PROBIOTIC_GENERA.has(first);
}

/** True when the box has ingredients and every one is a safe supplement ingredient. */
export const isSupplement = (inns: readonly string[]): boolean => inns.length > 0 && inns.every(isSupplementIngredient);
