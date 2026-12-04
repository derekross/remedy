/**
 * Marcel's Finite brain (Fragment, https://github.com/finitecomputer/fragment).
 *
 * The checker reads it with a Nostr key that Finite knows (a member of the
 * brain): every request is NIP-98 signed, as the fragment CLI signs. The key
 * lives only on the checker, never in the app, like the AI key.
 *
 * - The MoPH drug lists (CSV) are downloaded at start and once a day, cached on
 *   disk, and matched locally: no photo or question leaves for a registry check.
 *   If Finite is down, the last cached copy is used.
 * - Marcel's restriction-tier sources (drugs/wiki/medication-restriction-tiers.md):
 *   the OTC list (otc-medicines-YYYY.csv) and Law 673's controlled substances
 *   (controlled-substances-law673-YYYY.csv), loaded the same way, newest edition
 *   winning. Without Law 673 nothing is approved (allow.ts fails closed).
 * - The Assistant searches the brain's wiki pages live (its `search` operation).
 *
 * Env (checker/.env):
 *   CHECKER_FINITE_BRAIN     the brain's name, e.g. h4t-brain--6t85 (unset = off)
 *   CHECKER_FINITE_HOST      default https://finite.chat
 *   CHECKER_FINITE_KEY_FILE  a file holding the key: hex, an nsec, or the fragment
 *                            CLI's config.json ({"secret_key": …})
 *   CHECKER_FINITE_NSEC      or the key itself
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { finalizeEvent, getPublicKey, nip19 } from 'nostr-tools';

import { buildRegistry, entriesFromCsv, type Registry } from './registry.ts';
import { parseLaw673, parseOtc, type Law673, type OtcList } from './rules.ts';

// Read in initFinite(), after the server has loaded checker/.env (imports run before it does).
let HOST = 'https://finite.chat';
let BRAIN = '';
let SK: Uint8Array | undefined;
const REFRESH_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 15 * 60 * 1000;

function loadKey(): Uint8Array | undefined {
  const fromText = (raw: string): Uint8Array => {
    const v = raw.trim();
    if (v.startsWith('{')) return fromText(String((JSON.parse(v) as { secret_key?: string }).secret_key ?? ''));
    if (v.startsWith('nsec1')) {
      const d = nip19.decode(v);
      if (d.type !== 'nsec') throw new Error('not an nsec');
      return d.data;
    }
    if (/^[0-9a-f]{64}$/i.test(v)) return Uint8Array.from(Buffer.from(v, 'hex'));
    throw new Error('expected hex, an nsec, or a fragment config.json');
  };
  if (process.env.CHECKER_FINITE_NSEC) return fromText(process.env.CHECKER_FINITE_NSEC);
  const file = process.env.CHECKER_FINITE_KEY_FILE?.replace(/^~(?=\/)/, process.env.HOME ?? '~');
  if (file) return fromText(readFileSync(file, 'utf8'));
  return undefined;
}

/** Read the env and the key. Returns the brain and the key's pubkey when Finite is on. */
export function initFinite(): { brain: string; pubkey: string } | undefined {
  HOST = (process.env.CHECKER_FINITE_HOST || 'https://finite.chat').replace(/\/$/, '');
  BRAIN = process.env.CHECKER_FINITE_BRAIN?.trim() || '';
  SK = BRAIN ? loadKey() : undefined;
  if (BRAIN && !SK) throw new Error('CHECKER_FINITE_BRAIN is set but no key: set CHECKER_FINITE_KEY_FILE or CHECKER_FINITE_NSEC');
  return BRAIN && SK ? { brain: BRAIN, pubkey: getPublicKey(SK) } : undefined;
}

const enabled = () => Boolean(BRAIN && SK);

/** NIP-98 (kind 27235): u, method, and payload when there is a body. */
function authHeader(url: string, method: string, body?: string): string {
  const tags = [['u', url], ['method', method]];
  if (body !== undefined) tags.push(['payload', createHash('sha256').update(body).digest('hex')]);
  const event = finalizeEvent({ kind: 27235, created_at: Math.floor(Date.now() / 1000), content: '', tags }, SK!);
  return `Nostr ${Buffer.from(JSON.stringify(event)).toString('base64')}`;
}

async function finite(path: string, init: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number } = {}): Promise<Response> {
  if (!SK) throw new Error('Finite key not configured');
  const url = `${HOST}${path}`;
  const method = init.method ?? 'GET';
  const body = init.body === undefined ? undefined : JSON.stringify(init.body);
  const res = await fetch(url, {
    method,
    headers: { authorization: authHeader(url, method, body), ...(body ? { 'content-type': 'application/json' } : {}) },
    body,
    signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
  });
  if (!res.ok) throw new Error(`Finite ${method} ${path.split('?')[0]}: ${res.status} ${(await res.text()).slice(0, 160).replace(/\s+/g, ' ')}`);
  return res;
}

const api = (p: string) => `/api/f/${encodeURIComponent(BRAIN)}${p}`;

async function listFiles(): Promise<{ path: string; blob?: boolean; sha256?: string }[]> {
  const data = (await (await finite(api('/files'))).json()) as { files?: { path: string; blob?: boolean; sha256?: string }[] };
  return data.files ?? [];
}

/** A file's text at main; a large file stored as a blob is read through its hash. */
async function readText(file: { path: string; blob?: boolean; sha256?: string }): Promise<string> {
  if (file.blob && file.sha256) return (await finite(api(`/blobs/${file.sha256}`), { timeoutMs: 60_000 })).text();
  return (await finite(api(`/file?path=${encodeURIComponent(file.path)}`), { timeoutMs: 60_000 })).text();
}

// ---------- the MoPH registry ----------

let registry: Registry | undefined;
let loading: Promise<void> | undefined;

const cacheFile = (dir: string) => join(dir, '.moph-registry.json');

/** Newest dated CSV of a list, e.g. drugs/datasets/marketed-2026-11-11.csv. */
function newest(files: { path: string }[], list: 'marketed' | 'nonmarketed') {
  const re = new RegExp(`(^|/)${list}-(\\d{4}-\\d{2}-\\d{2})\\.csv$`);
  return files
    .map((f) => ({ f, date: re.exec(f.path)?.[2] }))
    .filter((x): x is { f: (typeof files)[number]; date: string } => Boolean(x.date))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

// ---------- restriction-tier sources: OTC list and Law 673 ----------

let otc: OtcList | undefined;
let law673: Law673 | undefined;
const rulesCacheFile = (dir: string) => join(dir, '.moph-rules.json');

/** Newest edition of a dated dataset, e.g. otc-medicines-2018.csv or controlled-substances-law673-2019.csv. */
function newestEdition(files: { path: string }[], stem: string) {
  const re = new RegExp(`(^|/)${stem}-(\\d{4}(?:-\\d{2}(?:-\\d{2})?)?)\\.csv$`);
  return files
    .map((f) => ({ f, date: re.exec(f.path)?.[2] }))
    .filter((x): x is { f: (typeof files)[number]; date: string } => Boolean(x.date))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

function applyRules(c: { otc?: { edition: string; text: string }; law673?: { edition: string; text: string } }) {
  if (c.otc) {
    const list = parseOtc(c.otc.text, c.otc.edition);
    if (list.products.length >= 50) otc = list;
  }
  if (c.law673) {
    const law = parseLaw673(c.law673.text, c.law673.edition);
    // Sanity floor: the 2019 tables list 265 substances in tables 1–3.
    if (law.controlled.length >= 100) law673 = law;
  }
}

async function refreshRules(stateDir: string, files: { path: string; blob?: boolean; sha256?: string }[]) {
  const o = newestEdition(files, 'otc-medicines');
  const l = newestEdition(files, 'controlled-substances-law673');
  const c = {
    ...(o ? { otc: { edition: o.date, text: await readText(o.f) } } : {}),
    ...(l ? { law673: { edition: l.date, text: await readText(l.f) } } : {}),
  };
  applyRules(c);
  if (c.otc || c.law673) writeFileSync(rulesCacheFile(stateDir), JSON.stringify({ ...c, fetchedAt: Date.now() }), { mode: 0o600 });
  console.log(`[finite] OTC list ${otc ? `${otc.edition}: ${otc.products.length} products` : 'missing'}; Law 673 ${law673 ? `${law673.edition}: ${law673.controlled.length} controlled, ${law673.precursors.length} precursors` : 'MISSING (nothing will be approved)'}`);
}

export const currentOtc = () => otc;
export const currentLaw673 = () => law673;

async function refreshRegistry(stateDir: string) {
  const files = await listFiles();
  const marketed = newest(files, 'marketed');
  if (!marketed) throw new Error('no marketed-YYYY-MM-DD.csv in the brain');
  const nonmarketed = newest(files, 'nonmarketed');
  const texts = { marketed: await readText(marketed.f), nonmarketed: nonmarketed ? await readText(nonmarketed.f) : '' };
  const entries = [...entriesFromCsv(texts.marketed, true), ...entriesFromCsv(texts.nonmarketed, false)];
  if (entries.length < 100) throw new Error(`registry looks wrong (${entries.length} rows)`);
  registry = buildRegistry(marketed.date, entries);
  await refreshRules(stateDir, files);
  writeFileSync(cacheFile(stateDir), JSON.stringify({ release: marketed.date, entries, fetchedAt: Date.now() }), { mode: 0o600 });
  console.log(`[finite] MoPH registry ${marketed.date}: ${entries.length} products from ${BRAIN}`);
}

/** Load from the disk cache at once, then refresh from Finite now and daily (keeping the cache on failure). */
export function startRegistry(stateDir: string) {
  if (!enabled()) return;
  const file = cacheFile(stateDir);
  if (existsSync(file)) {
    try {
      const c = JSON.parse(readFileSync(file, 'utf8')) as { release: string; entries: Parameters<typeof buildRegistry>[1] };
      registry = buildRegistry(c.release, c.entries);
      console.log(`[finite] MoPH registry ${c.release} from cache: ${c.entries.length} products`);
    } catch {
      /* a broken cache is refetched */
    }
  }
  if (existsSync(rulesCacheFile(stateDir))) {
    try {
      applyRules(JSON.parse(readFileSync(rulesCacheFile(stateDir), 'utf8')));
      console.log(`[finite] OTC list and Law 673 from cache: ${otc?.products.length ?? 0} OTC products, ${law673?.controlled.length ?? 0} controlled substances`);
    } catch {
      /* refetched below */
    }
  }
  const run = () => {
    loading ??= refreshRegistry(stateDir)
      .then(() => { setTimeout(run, REFRESH_MS).unref(); })
      .catch((e: Error) => {
        console.error(`[finite] registry refresh failed${registry ? ' (using the cached copy)' : ''}: ${e.message}`);
        setTimeout(run, RETRY_MS).unref();
      })
      .finally(() => { loading = undefined; });
  };
  run();
}

export const currentRegistry = () => registry;

// ---------- brain search (Assistant) ----------

export interface BrainHit { path: string; title: string; heading: string | null; snippet: string }

/** The brain's own search: ranked wiki sections. Empty on any failure (the Assistant goes on without it). */
export async function searchBrain(q: string, limit = 4): Promise<BrainHit[]> {
  if (!enabled()) return [];
  try {
    const res = await finite(api('/ops/search'), { method: 'POST', body: { id: randomUUID(), input: { q, limit } }, timeoutMs: 10_000 });
    const data = (await res.json()) as { result?: { results?: BrainHit[] } };
    return (data.result?.results ?? []).slice(0, limit);
  } catch (e) {
    console.error(`[finite] search failed: ${(e as Error).message}`);
    return [];
  }
}
