/**
 * Marcel's medication restriction tiers (brain: drugs/wiki/medication-restriction-tiers.md),
 * from the brain's own datasets:
 *
 * - OTC: drugs/datasets/otc-medicines-YYYY.csv, the National OTC Medicines List,
 *   per brand WITH its ingredients ("N-acetylcysteine - 600mg, Vitamin C - 75mg").
 * - Controlled: drugs/datasets/controlled-substances-law673-YYYY.csv, Law 673
 *   tables 1–3 (prohibited, narcotics, psychotropics), by SUBSTANCE. Table 4 is
 *   precursors (ephedrine, pseudoephedrine): sales controls, not Marcel's
 *   controlled tier, so it is reported but does not block.
 *
 * Pure parsing and matching; finite.ts loads the files.
 */
import { CONTROLLED_INGREDIENTS } from '../src/lib/remedy/controlled.ts';
import { innKey, innList, innName } from '../src/lib/remedy/medicineKey.ts';
import { brandKey, parseCsv } from './registry.ts';

const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 -]+/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

// ---------- Law 673 ----------

/**
 * Law 673 names as printed (French, typos, "X psychotropes") → the INN Remedy reads
 * off boxes. Only where the plain normalised name isn't already the INN.
 */
const LAW673_TO_INN: Readonly<Record<string, string>> = {
  'methyl phenidate': 'methylphenidate',
  bupernorphine: 'buprenorphine',
  'pentazocine psychotropes': 'pentazocine',
  chlorodiazepoxyde: 'chlordiazepoxide',
  phentemine: 'phentermine',
  dextropopoxyphene: 'dextropropoxyphene',
  dexamphetamine: 'dexamfetamine',
  remifentanyl: 'remifentanil',
  loflazepated: 'ethyl loflazepate',
  difenoxylate: 'diphenoxylate',
  difenoxine: 'difenoxin',
  'racemate de metamphetamine': 'methamphetamine',
  'delta 9 tetrahydrocannabinol': 'tetrahydrocannabinol',
  'methyl phenobarbital': 'methylphenobarbital',
  'cannabis et resine de cannabis': 'cannabis',
  'feuille de coca': 'coca leaf',
  'ecgonine ses esters et derives': 'ecgonine',
  'morphinemethrobromide et autres deriv': 'morphine methobromide',
  'butyrate de dioxaphetyl': 'dioxaphetyl butyrate',
  levomethorphane: 'levomethorphan',
  racemethorphane: 'racemethorphan',
  phenomorphane: 'phenomorphan',
  racemorphane: 'racemorphan',
  levophenacylmorphane: 'levophenacylmorphan',
  etillamfetamine: 'etilamfetamine',
  'methyl desorphine': 'methyldesorphine',
  'methyl dihydromorphine': 'methyldihydromorphine',
  'n oxymorphine': 'morphine n oxide',
};

export interface Law673Substance { name: string; inn: string; table: 1 | 2 | 3 | 4 }

export interface Law673 {
  /** Tables 1–3: Marcel's controlled tier. */
  controlled: Law673Substance[];
  /** Table 4: precursors. Not blocked; logged. */
  precursors: Law673Substance[];
  edition: string;
}

export function parseLaw673(text: string, edition: string): Law673 {
  const [header, ...rows] = parseCsv(text);
  const col = (n: string) => header?.findIndex((h) => h.trim().toLowerCase() === n) ?? -1;
  const iName = col('substance');
  const iTable = col('law673_table');
  const out: Law673 = { controlled: [], precursors: [], edition };
  if (iName < 0 || iTable < 0) return out;
  for (const r of rows) {
    const name = (r[iName] ?? '').replace(/\s+/g, ' ').trim();
    const table = Number((r[iTable] ?? '').trim());
    if (!name || ![1, 2, 3, 4].includes(table)) continue;
    const n = norm(name);
    const inn = LAW673_TO_INN[n] ?? n;
    // Garbled PDF fragments ("concentr", chemical intermediates with digits) can't match a medicine's INN; keep them, harmless.
    const s: Law673Substance = { name, inn, table: table as Law673Substance['table'] };
    (table === 4 ? out.precursors : out.controlled).push(s);
  }
  return out;
}

/** Whole-phrase match: "codeine" in "codeine phosphate" or "paracetamol + codeine", never inside "dihydrocodeine". */
const hasPhrase = (text: string, phrase: string) => phrase.length >= 4 && ` ${text} `.includes(` ${phrase} `);

/**
 * Controlled ingredients among those read: Law 673 tables 1–3 from the brain,
 * plus Remedy's own hard-coded list as an extra safety net (union, never a
 * replacement). Without Law 673 loaded the caller must fail closed.
 */
export function controlledBy(law: Law673, ingredients: readonly (string | null | undefined)[]): { substance: string; source: 'law673' | 'remedy'; table?: number }[] {
  const texts = ingredients.filter((x): x is string => Boolean(x)).flatMap((x) => [norm(x), norm(innName(x))]);
  const found = new Map<string, { substance: string; source: 'law673' | 'remedy'; table?: number }>();
  for (const t of texts) {
    for (const s of law.controlled) {
      if (hasPhrase(t, norm(s.inn)) || hasPhrase(t, norm(s.name))) found.set(s.inn, { substance: s.inn, source: 'law673', table: s.table });
    }
    for (const c of CONTROLLED_INGREDIENTS) {
      if (!found.has(c) && hasPhrase(t, norm(c))) found.set(c, { substance: c, source: 'remedy' });
    }
  }
  return [...found.values()];
}

/** Table 4 precursors among the ingredients (pseudoephedrine…): allowed, but worth a log line. */
export function precursorsIn(law: Law673, ingredients: readonly string[]): string[] {
  const texts = ingredients.map(norm);
  return law.precursors.filter((s) => texts.some((t) => hasPhrase(t, norm(s.inn)))).map((s) => s.inn);
}

/** Hard-coded list vs Law 673 (tables 1–3), for the PR and for Marcel. */
export function controlledDiff(law: Law673): { onlyRemedy: string[]; onlyLaw673Count: number } {
  const lawInns = new Set(law.controlled.map((s) => norm(s.inn)));
  const onlyRemedy = CONTROLLED_INGREDIENTS.map(norm).filter((c) => !lawInns.has(c) && !lawInns.has(norm(innName(c))));
  const remedy = new Set(CONTROLLED_INGREDIENTS.map((c) => norm(innName(c))));
  return { onlyRemedy, onlyLaw673Count: [...lawInns].filter((l) => !remedy.has(l)).length };
}

// ---------- OTC list ----------

export interface OtcProduct { brand: string; brandKey: string; inns: string[]; combo: string }

export interface OtcList {
  products: OtcProduct[];
  /** Ingredient combination → OTC brands with it. */
  combos: Map<string, string[]>;
  byBrand: Map<string, OtcProduct>;
  edition: string;
}

/** "N-acetylcysteine - 600mg, Vitamin C - 75mg" → ["acetylcysteine", "ascorbic acid"]. */
export function parseOtcIngredients(raw: string): string[] {
  const parts = raw.replace(/\s+/g, ' ').split(/\s*[,;+]\s*(?=[A-Za-z])/);
  return innList(parts.map((p) => p.replace(/\s+-(\s+.*)?$/, '').replace(/\s+\d[\d.,]*\s*(mg|g|mcg|µg|iu|ui|%|ml).*$/i, '').trim()));
}

export function parseOtc(text: string, edition: string): OtcList {
  const [header, ...rows] = parseCsv(text);
  const col = (n: string) => header?.findIndex((h) => h.replace(/\s+/g, ' ').trim().toLowerCase() === n) ?? -1;
  const iBrand = col('brand name');
  const iIng = col('ingredient');
  const list: OtcList = { products: [], combos: new Map(), byBrand: new Map(), edition };
  if (iBrand < 0 || iIng < 0) return list;
  for (const r of rows) {
    const brand = (r[iBrand] ?? '').replace(/\s+/g, ' ').trim();
    const inns = parseOtcIngredients(r[iIng] ?? '');
    if (!brand || inns.length === 0) continue;
    const p: OtcProduct = { brand, brandKey: brandKey(brand), inns, combo: innKey(inns) };
    list.products.push(p);
    list.byBrand.set(p.brandKey, p);
    list.combos.set(p.combo, [...(list.combos.get(p.combo) ?? []), p.brandKey]);
  }
  return list;
}
