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
  'anhydrous', 'base', 'hbr', 'hyclate', 'disodium', 'axetil', 'dipropionate', 'propionate', 'valerate', 'medoxomil',
  'malate', 'oxalate', 'lactate', 'gluconate', 'carbonate', 'nitrate', 'diethylamine', 'digluconate', 'butyrate', 'micronised', 'micronized',
]);

const clean = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Other names for the same ingredient → the INN Remedy keys by. US/USAN names
 * (acetaminophen), British spellings, French spellings (as in Lebanon's lists)
 * and vitamin names, so a CVS box and a Lebanese box land on the same key.
 */
export const INN_SYNONYMS: Readonly<Record<string, string>> = {
  caffein: 'caffeine', carbocysteine: 'carbocisteine', 'alpha-amylase': 'amylase', 'aluminum hydroxide': 'aluminium hydroxide', 'magnesium hydroxyde': 'magnesium hydroxide', chlorbutanol: 'chlorobutanol', troxerutine: 'troxerutin', 'fusidic acid sodium salt': 'fusidic acid', 'sodium fusidate': 'fusidic acid', 'vitamin b2': 'riboflavin', dimethindene: 'dimetindene', 'l-cystine': 'cystine',
  acetaminophen: 'paracetamol', apap: 'paracetamol', paracetamolum: 'paracetamol',
  albuterol: 'salbutamol', levalbuterol: 'levosalbutamol',
  'acetylsalicylic acid': 'acetylsalicylic acid', aspirin: 'acetylsalicylic acid', asa: 'acetylsalicylic acid',
  'n-acetylcysteine': 'acetylcysteine', 'n acetylcysteine': 'acetylcysteine', nac: 'acetylcysteine',
  'vitamin c': 'ascorbic acid', 'vitamin b1': 'thiamine', 'vitamin b6': 'pyridoxine', 'vitamin b12': 'cyanocobalamin',
  'vitamin d3': 'colecalciferol', cholecalciferol: 'colecalciferol', 'vitamin d': 'colecalciferol',
  'vitamin a': 'retinol', 'vitamin e': 'tocopherol', 'vitamin k1': 'phytomenadione', phytonadione: 'phytomenadione',
  'folic acid': 'folic acid', 'vitamin b9': 'folic acid',
  glyburide: 'glibenclamide', meperidine: 'pethidine', lignocaine: 'lidocaine', frusemide: 'furosemide',
  amoxycillin: 'amoxicillin', cephalexin: 'cefalexin', cyclosporine: 'ciclosporin', rifampin: 'rifampicin',
  mesalamine: 'mesalazine', chlorpheniramine: 'chlorphenamine', dipyrone: 'metamizole', 'metamizole sodium': 'metamizole',
  oestradiol: 'estradiol', beclomethasone: 'beclometasone', guaiphenesin: 'guaifenesin', sulphamethoxazole: 'sulfamethoxazole',
  'valproic acid': 'valproic acid', 'sodium valproate': 'valproic acid', valproate: 'valproic acid',
  thyroxine: 'levothyroxine', 'l-thyroxine': 'levothyroxine', 'l thyroxine': 'levothyroxine',
  isoproterenol: 'isoprenaline', epinephrine: 'adrenaline', norepinephrine: 'noradrenaline',
  nitroglycerin: 'glyceryl trinitrate', nitroglycerine: 'glyceryl trinitrate',
  dextroamphetamine: 'dexamfetamine', dexamphetamine: 'dexamfetamine', 'methyl phenidate': 'methylphenidate',
  propoxyphene: 'dextropropoxyphene', 'ethinyl estradiol': 'ethinylestradiol', ethinyloestradiol: 'ethinylestradiol',
  'insulin glargine': 'insulin glargine', simethicone: 'simeticone', dimethicone: 'dimeticone',
  hydroxyzine: 'hydroxyzine', 'clavulanic acid': 'clavulanic acid', clavulanate: 'clavulanic acid',
  'potassium clavulanate': 'clavulanic acid', salmeterol: 'salmeterol', montelukast: 'montelukast',
};

/** One ingredient name, salts dropped from the end ("nebivolol hydrochloride" → "nebivolol"), synonyms mapped to the INN. */
export function innName(raw: string): string {
  // A strength after the name ("acetaminophen 500 mg") isn't part of it.
  const whole = clean(raw).replace(/\s+\d[\d. ]*(mg|g|mcg|ug|iu|ml|%)?(\s.*)?$/, '').trim();
  if (INN_SYNONYMS[whole]) return INN_SYNONYMS[whole];
  const words = whole.split(' ').filter(Boolean);
  // Unless the name is nothing but salt words ("sodium citrate" is an ingredient itself).
  if (!words.every((w) => SALTS.has(w))) while (words.length > 1 && SALTS.has(words[words.length - 1])) words.pop();
  const name = words.join(' ');
  return INN_SYNONYMS[name] ?? name;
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
