/**
 * The Ministry lists' ACTIVE INGREDIENTS. Lebanon's MoPH CSVs name brands, not
 * ingredients, so this index asks the AI what each registered brand contains
 * (in batches, once per brand, cached on disk) and records every ingredient
 * combination that is on the lists. allow.ts then accepts any box whose
 * ingredients are one of those combinations, whatever the brand: a CVS or
 * Walgreens acetaminophen is paracetamol, and paracetamol is on the lists.
 *
 * Pure index logic here; the batching loop takes the AI call as a parameter so
 * it is testable. Nothing is written to Marcel's brain: the derived index is a
 * file in the checker's state dir (and served as CSV for review).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { innKey, innList } from '../src/lib/remedy/medicineKey.ts';
import { brandKey, type Registry, type RegistryEntry } from './registry.ts';

/** Per brand key: its active ingredients (normalised INNs), or null when the model didn't know the brand. */
export type BrandInns = Map<string, string[] | null>;

export interface IngredientIndex {
  /** Ingredient combination key ("paracetamol", "hydrochlorothiazide + nebivolol") → brand keys with it. */
  combos: Map<string, string[]>;
  brands: BrandInns;
  /** Registry brands with an answer (known or not), and how many there are in all. */
  indexed: number;
  total: number;
}

export function buildIndex(reg: Registry, brands: BrandInns): IngredientIndex {
  const combos = new Map<string, string[]>();
  let indexed = 0;
  for (const key of reg.byBrand.keys()) {
    if (!brands.has(key)) continue;
    indexed++;
    const inns = brands.get(key);
    if (!inns?.length) continue;
    const combo = innKey(inns);
    combos.set(combo, [...(combos.get(combo) ?? []), key]);
  }
  return { combos, brands, indexed, total: reg.byBrand.size };
}

export const indexComplete = (ix: IngredientIndex | undefined) => Boolean(ix && ix.total > 0 && ix.indexed >= ix.total);

/** Brands whose name contains the query as a word start, by ingredient: "parac" → every paracetamol-only brand's combo. */
export function searchIngredients(ix: IngredientIndex, query: string, limit = 6): string[] {
  const q = innList(query)[0] ?? '';
  if (q.length < 3) return [];
  const hits: string[] = [];
  for (const combo of ix.combos.keys()) {
    if (combo === q || combo.split(' + ').some((inn) => inn.startsWith(q) || inn.split(' ').some((w) => w.startsWith(q)))) hits.push(combo);
  }
  // Single-ingredient medicines first ("paracetamol" before "caffeine + paracetamol"), then shorter, then A–Z.
  return hits
    .sort((a, b) => Number(a.includes(' + ')) - Number(b.includes(' + ')) || a.length - b.length || a.localeCompare(b))
    .slice(0, limit);
}

// ---------- the AI batch ----------

type BatchRow = Pick<RegistryEntry, 'brand' | 'strength' | 'form' | 'manufacturer' | 'country'>;

/** One prompt for many brands: numbered lines in, numbered JSON out. */
export function batchPrompt(brands: BatchRow[][]): string {
  const lines = brands.map((rows, i) => {
    const products = [...new Set(rows.slice(0, 4).map((r) => [r.strength, r.form].filter(Boolean).join(' ')).filter(Boolean))].join('; ');
    const maker = [rows[0].manufacturer, rows[0].country].filter(Boolean).join(', ');
    return `${i + 1}. "${rows[0].brand}" | ${products || '?'} | ${maker || '?'}`;
  });
  return `These medicine brands are registered with Lebanon's Ministry of Public Health. For each numbered brand, name its active ingredients.
Each line: number. "brand" | registered strengths and forms | manufacturer, country.

${lines.join('\n')}

Return ONLY a JSON object mapping every number to a list of active ingredients as lowercase international nonproprietary names (INN, e.g. "paracetamol" not "acetaminophen", "salbutamol" not "albuterol"), without salts. Use null for a brand you are not sure about: never guess. Example: {"1": ["paracetamol"], "2": ["hydrochlorothiazide", "nebivolol"], "3": null}`;
}

/** The model's answer to batchPrompt, for brands[i] by number. Unparseable entries are left unanswered (retried later). */
export function parseBatch(raw: Record<string, unknown>, count: number): (string[] | null | undefined)[] {
  const out: (string[] | null | undefined)[] = [];
  for (let i = 1; i <= count; i++) {
    const v = raw[String(i)];
    if (v === null) out.push(null);
    else if (Array.isArray(v)) {
      const inns = innList(v.map((x) => String(x))).slice(0, 10);
      out.push(inns.length ? inns : null);
    } else out.push(undefined);
  }
  return out;
}

// ---------- persistence and the background build ----------

const cacheFile = (dir: string) => join(dir, '.moph-ingredients.json');

export function loadBrandInns(dir: string): BrandInns {
  const file = cacheFile(dir);
  if (!existsSync(file)) return new Map();
  try {
    const c = JSON.parse(readFileSync(file, 'utf8')) as { brands: Record<string, string[] | null> };
    return new Map(Object.entries(c.brands));
  } catch {
    return new Map();
  }
}

export function saveBrandInns(dir: string, brands: BrandInns) {
  writeFileSync(cacheFile(dir), JSON.stringify({ savedAt: Date.now(), brands: Object.fromEntries(brands) }), { mode: 0o600 });
}

/** The index as CSV for a pharmacist to review: brand, ingredients ("?" when the model didn't know it). */
export function indexCsv(reg: Registry, brands: BrandInns): string {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [...reg.byBrand.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entries]) => {
      const inns = brands.get(key);
      const marketed = entries.some((e) => e.marketed) ? 'marketed' : 'not marketed';
      return [entries[0].brand, inns === undefined ? '(not indexed yet)' : inns === null ? '?' : innKey(inns), marketed].map(q).join(',');
    });
  return ['brand,active ingredients,status', ...rows].join('\n') + '\n';
}

export interface BuildOptions {
  stateDir: string;
  registry: () => Registry | undefined;
  /** One AI call: prompt in, parsed JSON object out. */
  ask: (prompt: string) => Promise<Record<string, unknown>>;
  batchSize?: number;
  concurrency?: number;
  /** Pause between batches per worker, to stay well inside the provider's rate limits. */
  pauseMs?: number;
  log?: (msg: string) => void;
}

/**
 * Index every registry brand not yet in `brands`, in the background. Returns when
 * everything has an answer or the batches stop making progress. Saves after each batch.
 */
export async function buildMissing(brands: BrandInns, o: BuildOptions): Promise<{ calls: number; failed: number }> {
  const reg = o.registry();
  if (!reg) return { calls: 0, failed: 0 };
  const size = o.batchSize ?? 50;
  const todo = [...reg.byBrand.entries()].filter(([k]) => !brands.has(k));
  const batches: [string, RegistryEntry[]][][] = [];
  for (let i = 0; i < todo.length; i += size) batches.push(todo.slice(i, i + size));
  let calls = 0;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < batches.length) {
      const batch = batches[next++];
      calls++;
      try {
        const answers = parseBatch(await o.ask(batchPrompt(batch.map(([, rows]) => rows))), batch.length);
        batch.forEach(([key], i) => {
          if (answers[i] !== undefined) brands.set(key, answers[i]!);
        });
        saveBrandInns(o.stateDir, brands);
      } catch (e) {
        failed++;
        o.log?.(`[ingredients] batch failed: ${(e as Error).message}`);
      }
      o.log?.(`[ingredients] ${[...reg.byBrand.keys()].filter((k) => brands.has(k)).length}/${reg.byBrand.size} brands indexed`);
      if (o.pauseMs) await new Promise((r) => setTimeout(r, o.pauseMs));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, o.concurrency ?? 2) }, worker));
  return { calls, failed };
}

/** brandKey re-exported for callers that key by printed brand. */
export { brandKey };
