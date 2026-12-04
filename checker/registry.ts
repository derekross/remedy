/**
 * Lebanon's Ministry of Public Health (MoPH) drug lists, as kept in Marcel's
 * Finite brain (drugs/datasets/*.csv): which brands are registered, and which
 * are on the market. Used to label an approved box "MoPH registered" and to
 * answer the Assistant's "is this sold in Lebanon?" questions. Pure: loading
 * the files is finite.ts's job. Prices are deliberately not used: Remedy has
 * no prices (Marcel's rule).
 */

export interface RegistryEntry {
  brand: string;
  strength: string;
  presentation: string;
  form: string;
  manufacturer: string;
  country: string;
  regNo: string;
  marketed: boolean;
}

export interface Registry {
  /** The release date of the lists, from the file names (YYYY-MM-DD). */
  release: string;
  byBrand: Map<string, RegistryEntry[]>;
  size: number;
}

export type RegistryMatch =
  | { status: 'registered'; marketed: boolean; regNo: string; brand: string; strength: string; form: string; manufacturer: string; release: string }
  | { status: 'not_found'; release: string }
  | { status: 'unavailable' };

/** RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

/** Brand key: upper case, letters and digits only, single spaces. */
export const brandKey = (s: string) =>
  s.toUpperCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();

/** The first strength in mg (g, mcg/µg converted), or undefined when there is no amount. */
export function strengthMg(s: string | null | undefined): number | undefined {
  const m = /(\d+(?:[.,]\d+)?)\s*(mg|g|mcg|µg|ug|iu|ui|%|ml)\b/i.exec(s ?? '');
  if (!m) return undefined;
  const n = Number(m[1].replace(',', '.'));
  const unit = m[2].toLowerCase();
  if (unit === 'g') return n * 1000;
  if (unit === 'mcg' || unit === 'µg' || unit === 'ug') return n / 1000;
  if (unit === 'mg') return n;
  // IU, %, ml: compare as-is, in their own unit.
  return n + 1e9 * ['iu', 'ui', '%', 'ml'].indexOf(unit === 'ui' ? 'iu' : unit);
}

/** Rows of one MoPH CSV (marketed or non-marketed) as entries. Headers are matched by name, not position. */
export function entriesFromCsv(text: string, marketed: boolean): RegistryEntry[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name);
  const i = {
    brand: col('brand name'), strength: col('strength'), presentation: col('presentation'), form: col('form'),
    manufacturer: col('manufacturer'), country: col('country'), regNo: col('registration number'),
  };
  if (i.brand < 0) return [];
  const get = (r: string[], k: number) => (k >= 0 ? (r[k] ?? '').trim() : '');
  return rows
    .map((r) => ({
      brand: get(r, i.brand), strength: get(r, i.strength), presentation: get(r, i.presentation), form: get(r, i.form),
      manufacturer: get(r, i.manufacturer), country: get(r, i.country), regNo: get(r, i.regNo), marketed,
    }))
    .filter((e) => e.brand);
}

export function buildRegistry(release: string, entries: RegistryEntry[]): Registry {
  const byBrand = new Map<string, RegistryEntry[]>();
  for (const e of entries) {
    const k = brandKey(e.brand);
    if (!k) continue;
    byBrand.set(k, [...(byBrand.get(k) ?? []), e]);
  }
  return { release, byBrand, size: entries.length };
}

/** Registry rows for a brand as printed on a box: exact first, then the box brand plus words ("PANADOL" ↔ "PANADOL EXTRA"). */
export function rowsForBrand(reg: Registry, brand: string): RegistryEntry[] {
  const k = brandKey(brand);
  if (k.length < 3) return [];
  const exact = reg.byBrand.get(k);
  if (exact) return exact;
  const out: RegistryEntry[] = [];
  for (const [key, rows] of reg.byBrand) {
    if (key.startsWith(`${k} `) || k.startsWith(`${key} `)) out.push(...rows);
  }
  return out;
}

/** Remedy's forms → words in the MoPH "Form" column. */
const FORM_WORDS: Record<string, string[]> = {
  tablet: ['fct', 'tablet', 'caplet'], capsule: ['capsule'], syrup: ['syrup'], suspension: ['suspension'],
  inhaler: ['inhal', 'aerosol'], pen: ['pen', 'injection', 'injectable'], vial: ['vial', 'injection', 'injectable'], cream: ['cream'],
};

/**
 * Is this box's brand and strength in the MoPH lists? A brand registered only
 * at another strength is `not_found`: that exact product isn't registered.
 * Marketed rows win over non-marketed ones.
 */
export function matchBox(reg: Registry | undefined, brand: string | null, strength: string | null, form?: string | null): RegistryMatch {
  if (!reg) return { status: 'unavailable' };
  if (!brand) return { status: 'not_found', release: reg.release };
  const want = strengthMg(strength);
  const rows = rowsForBrand(reg, brand).filter((r) => want === undefined || strengthMg(r.strength) === want);
  // Prefer the form the box shows (a tablet box should name the tablet, not the suppository), then marketed rows.
  const words = FORM_WORDS[form?.toLowerCase() ?? ''] ?? (form ? [form.toLowerCase()] : []);
  const sameForm = (r: RegistryEntry) => words.some((w) => r.form.toLowerCase().includes(w));
  const best = rows.find((r) => sameForm(r) && r.marketed) ?? rows.find(sameForm) ?? rows.find((r) => r.marketed) ?? rows[0];
  if (!best) return { status: 'not_found', release: reg.release };
  return {
    status: 'registered', marketed: best.marketed, regNo: best.regNo, brand: best.brand, strength: best.strength,
    form: best.form, manufacturer: best.manufacturer, release: reg.release,
  };
}

/** Brands from the registry that a question names (whole words, 4+ letters), at most `max`. */
export function brandsInQuestion(reg: Registry | undefined, question: string, max = 3): string[] {
  if (!reg) return [];
  const q = ` ${brandKey(question)} `;
  const hits: string[] = [];
  for (const key of reg.byBrand.keys()) {
    if (key.length >= 4 && q.includes(` ${key} `)) hits.push(key);
  }
  // Longest first, so "PANADOL EXTRA" beats "PANADOL" when both are named.
  return hits.sort((a, b) => b.length - a.length).slice(0, max);
}

/** A short, price-free text about one brand, for the Assistant to cite. */
export function brandSummary(reg: Registry, key: string, maxRows = 8): string {
  const rows = reg.byBrand.get(key) ?? [];
  const marketed = rows.filter((r) => r.marketed);
  const listed = (marketed.length ? marketed : rows).slice(0, maxRows)
    .map((r) => [r.strength, r.form, r.presentation && `pack ${r.presentation}`, r.manufacturer && `by ${r.manufacturer}`, r.country, r.regNo && `reg. ${r.regNo}`].filter(Boolean).join(', '));
  return [
    `${key} is ${marketed.length ? 'registered and marketed' : 'registered but NOT marketed (not sold)'} in Lebanon per the MoPH lists of ${reg.release}.`,
    `Products: ${listed.join('; ')}${rows.length > maxRows ? `; and ${rows.length - maxRows} more` : ''}.`,
  ].join(' ');
}

/** A MoPH form as one of the app's forms when it maps ("Tablet, film coated" → tablet), else its short form ("suppository"). */
export function appForm(registryForm: string): string {
  const f = registryForm.toLowerCase();
  // Inhalers first ("suspension for inhalation" is an inhaler); vials before pens for "injectable".
  for (const app of ['inhaler', 'tablet', 'capsule', 'syrup', 'suspension', 'cream', 'vial', 'pen']) {
    if (FORM_WORDS[app].some((w) => f.includes(w))) return app;
  }
  return f.split(',')[0].trim() || 'other';
}

export interface RegistryProduct { strength: string; form: string }
export interface RegistryBrand { brand: string; products: RegistryProduct[]; marketed: boolean }

/** One brand's products (strength + app form), de-duplicated, marketed rows first. */
export function brandProducts(rows: RegistryEntry[]): RegistryProduct[] {
  const seen = new Set<string>();
  const out: RegistryProduct[] = [];
  for (const r of [...rows].sort((a, b) => Number(b.marketed) - Number(a.marketed))) {
    const p = { strength: r.strength, form: appForm(r.form) };
    const k = `${p.strength.toLowerCase().replace(/\s+/g, '')}|${p.form}`;
    if (!seen.has(k)) { seen.add(k); out.push(p); }
  }
  return out;
}

/**
 * Type-to-search over the MoPH brands: brands starting with the query first,
 * then brands with a word starting with it. `skip` drops brands that must not be
 * offered (controlled). At most `limit` brands.
 */
export function searchRegistry(reg: Registry, query: string, limit = 12, skip: (brand: string) => boolean = () => false): RegistryBrand[] {
  const q = brandKey(query);
  if (q.length < 2) return [];
  const starts: string[] = [];
  const words: string[] = [];
  for (const key of reg.byBrand.keys()) {
    if (key.startsWith(q)) starts.push(key);
    else if (key.includes(` ${q}`)) words.push(key);
  }
  const keys = [...starts.sort((a, b) => a.length - b.length || a.localeCompare(b)), ...words.sort()];
  const out: RegistryBrand[] = [];
  for (const key of keys) {
    if (out.length >= limit) break;
    const rows = reg.byBrand.get(key)!;
    if (skip(rows[0].brand)) continue;
    out.push({ brand: rows[0].brand, products: brandProducts(rows), marketed: rows.some((r) => r.marketed) });
  }
  return out;
}
