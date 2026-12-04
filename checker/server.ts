/**
 * Remedy AI checker service.
 *
 * Receives one front photo and an optional seal photo of a medicine package,
 * asks a vision model (any OpenAI-compatible endpoint; local Ollama by default) what it sees, applies
 * Remedy's approval rule, and on approval signs an Attestation (kind 31871) with
 * the checker's own key. The key never leaves this service, so approvals can't
 * be forged. Photos are processed in memory and never stored.
 *
 * Secrets (the AI provider key, the checker nsec) live only here, in
 * checker/.env, never in the app's VITE_* env. Every request must carry NIP-98
 * auth, and calls are rate limited, so the checker isn't an open AI proxy.
 *
 * Run:  node checker/server.ts   (reads checker/.env if present)
 * Env:  see checker/.env.example
 */
import { jsonObjectIn, packagingProblem, readCondition, realOpeningSigns, sealSeen, type ContentsState, type SealState } from './reply.ts';
import { appForm, brandKey, brandsInQuestion, brandSummary, searchRegistry, type RegistryEntry, type RegistryMatch } from './registry.ts';
import { buildIndex, buildMissing, indexCsv, indexComplete, loadBrandInns, type IngredientIndex } from './ingredients.ts';
import { controlledDiff } from './rules.ts';
import { allowedMedicine, brandChoice, brandIngredientsPrompt, genericChoices, type Allowed, type Lists, type Refused, type Tier } from './allow.ts';
import { currentLaw673, currentOtc, currentRegistry, initFinite, searchBrain, startRegistry } from './finite.ts';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { finalizeEvent, generateSecretKey, getPublicKey, nip19, verifyEvent, type Event } from 'nostr-tools';

import { IDENTIFY_PROMPT, identifyResult } from './identify.ts';
import { clientIp, netKey } from './net.ts';
import { offerMismatch } from './offer.ts';
import { answerQuestion } from './brain.ts';
import { PlacesBusy, searchPlaces, validatePlaces, locatePlace, validateLocate } from './places.ts';
import { isDoseOrDiagnosisQuestion, validateAsk, type BrainSource } from '../src/lib/remedy/brain.ts';

// Secrets come from checker/.env only (not the app's root .env).
const ENV_FILE = join(dirname(fileURLToPath(import.meta.url)), '.env');
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const PORT = Number(process.env.CHECKER_PORT ?? 8787);
/** Listen on loopback only by default: in production nginx proxies /api to it, so the port is never public. */
const HOST = process.env.CHECKER_HOST ?? '127.0.0.1';
/** Trust X-Forwarded-For only when set and only from a proxy on this machine (nginx). */
const TRUST_PROXY = process.env.CHECKER_TRUST_PROXY === 'true';
const AI_BASE_URL = (process.env.CHECKER_AI_BASE_URL ?? 'http://localhost:11434/v1').replace(/\/$/, '');
const AI_MODEL = process.env.CHECKER_AI_MODEL ?? 'gemma3:12b';
/** Model for the assistant's /ask (text only). Defaults to the vision model. */
const TEXT_MODEL = process.env.CHECKER_TEXT_MODEL || AI_MODEL;
const AI_KEY = process.env.CHECKER_AI_KEY ?? '';
const MIN_CONFIDENCE = Number(process.env.CHECKER_MIN_CONFIDENCE ?? 0.7);
const ALLOWED_ORIGINS = (process.env.CHECKER_ALLOWED_ORIGINS ?? '*').split(',').map((s) => s.trim());
const MAX_BODY = 6 * 1024 * 1024;
/** Public base URL(s) clients sign in NIP-98 `u` tags, e.g. https://checker.example.ts.net */
const PUBLIC_URLS = (process.env.CHECKER_PUBLIC_URL ?? `http://localhost:${PORT}`)
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);
const RATE_LIMIT = Number(process.env.CHECKER_RATE_LIMIT ?? 10);
const RATE_LIMIT_IP = Number(process.env.CHECKER_RATE_LIMIT_IP ?? 60);
const RATE_WINDOW_MS = Number(process.env.CHECKER_RATE_WINDOW_MIN ?? 10) * 60 * 1000;
const DAILY_LIMIT = Number(process.env.CHECKER_DAILY_LIMIT ?? 5000);
/**
 * AI calls per client network, shared by every AI route (/check, /identify, /ask, /medicine):
 * fresh Nostr keys are free, so per-key limits alone don't stop one client from spending the
 * daily cap for everyone. Venue-safe: a whole hackathon can sit behind one address.
 */
const AI_LIMIT_IP = Number(process.env.CHECKER_AI_LIMIT_IP ?? 120);
const DAILY_LIMIT_IP = Number(process.env.CHECKER_DAILY_LIMIT_IP ?? 400);
const PLACES_LIMIT = Number(process.env.CHECKER_PLACES_LIMIT ?? 60);
const MAX_TOKENS = Number(process.env.CHECKER_MAX_TOKENS ?? 600);
/**
 * Reasoning ("thinking") models such as GLM can spend the whole token budget
 * thinking and return an empty answer. CHECKER_AI_THINKING=disabled sends
 * `thinking: {type: "disabled"}` (z.ai's switch); leave unset for providers
 * that don't know the field.
 */
const THINKING = process.env.CHECKER_AI_THINKING?.trim();
const thinkingField = THINKING ? { thinking: { type: THINKING } } : {};

type Completion = { choices?: { finish_reason?: string; message?: { content?: string } }[]; usage?: { completion_tokens?: number } };
const AUTH_MAX_AGE_S = 60;
const PENDING_TTL_MS = 15 * 60 * 1000;

const KIND_LISTING = 30402;
const KIND_ATTESTATION = 31871;

// ---------- checker key ----------

function loadKey(): Uint8Array {
  const nsec = process.env.CHECKER_NSEC;
  if (nsec) {
    const decoded = nip19.decode(nsec);
    if (decoded.type !== 'nsec') throw new Error('CHECKER_NSEC must be an nsec');
    return decoded.data;
  }
  // systemd's StateDirectory sets STATE_DIRECTORY; locally the key sits next to the script.
  const file = process.env.CHECKER_KEY_FILE ?? join(process.env.STATE_DIRECTORY ?? dirname(fileURLToPath(import.meta.url)), '.checker-key');
  if (existsSync(file)) return nip19.decode(readFileSync(file, 'utf8').trim()).data as Uint8Array;
  const sk = generateSecretKey();
  writeFileSync(file, nip19.nsecEncode(sk) + '\n', { mode: 0o600 });
  return sk;
}

const SK = loadKey();
// Marcel's Finite brain: the MoPH registry (cached next to the checker key) and wiki search for the Assistant.
const FINITE = initFinite();
const STATE_DIR = process.env.STATE_DIRECTORY ?? dirname(fileURLToPath(import.meta.url));
startRegistry(STATE_DIR);
const CHECKER_PUBKEY = getPublicKey(SK);

// ---------- vision model ----------

interface VisionResult {
  readable: boolean;
  brand: string | null;
  ingredient: string | null;
  strength: string | null;
  form: string | null;
  expiry: string | null; // YYYY-MM
  batch: string | null;
  /** Every active ingredient printed on the box: the controlled list decides on these, not the model. */
  ingredients: string[];
  seal: SealState;
  contents: ContentsState;
  opening_signs: string[];
  /** Cosmetic wear the model saw; logged only, never a reason to reject. */
  wear: string[];
  confidence: number;
}

const PROMPT = `You check photos of medicine packages for a medicine-sharing app.
The package may be a box, a bottle, or a blister pack or sleeve on its own (no box). Photo 1 is the front: the side with the name and strength. A second photo, when supplied, shows the back, the seal, cap, foil or closing flap.
For a blister pack, every pocket still full and its foil unbroken counts as "seal": "intact" and "contents": "untouched". For a bottle, an unbroken cap seal or tamper ring counts as intact.
The second photo is optional: its absence is not damage or opening evidence. Report only what you can SEE; when you cannot see something, say "cannot_tell" rather than guessing either way.
Packaging may be in Arabic, French or English.

Return ONLY a JSON object with these keys:
- "readable": true if you can read the medicine name
- "brand": brand name on the package, or null
- "ingredient": the active ingredient as a lowercase international nonproprietary name (e.g. "paracetamol"), or null
- "strength": e.g. "500 mg". For a combination, every dose in label order joined with " / " (e.g. "500 mg / 30 mg / 2 mg"). null if not printed
- "form": one of "tablet", "capsule", "syrup", "suspension", "inhaler", "pen", "vial", "cream", or null
- "expiry": expiry date as "YYYY-MM", or null if not visible
- "batch": batch/lot number, or null
- "ingredients": EVERY active ingredient printed on the box, as lowercase international nonproprietary names, e.g. ["paracetamol", "codeine phosphate"]. Combination products list each one. Read them from the package; do not guess
- "seal": "intact" if the package visibly has not been opened since it left the factory (a closing flap still glued shut and intact counts: many boxes have no seal sticker or tamper band, and a missing sticker is NOT opening); "opened" only if you SEE the flap, seal or band opened, torn, cut, lifted or re-glued; "cannot_tell" if the closing flap or seal is not visible in the photos
- "contents": "used" only if you SEE removed or missing contents (empty or pushed-through blister pockets, loose pills, a lower fill level); "untouched" if you can see full contents; "cannot_tell" for a closed box whose contents you cannot see (this is normal and fine)
- "opening_signs": visible evidence the package was OPENED or TAMPERED WITH, only: a torn, lifted, cut or re-glued flap; a broken, cut or peeled seal sticker or tamper band; cut or re-applied tape; opened, pushed-through or empty blister pockets; loose pills; a punctured or missing bottle seal. Empty list if none.
- "wear": cosmetic wear that does NOT mean the package was opened, listed separately: creases, wrinkles, scuffs, dents, crushed, worn, frayed or slightly torn corners and edges (as from a bag or backpack), as long as the closing flap and seal are still intact, faded or scratched print, pharmacy price or barcode stickers, pen marks. Empty list if none.
- "confidence": 0 to 1, how sure you are that you READ the label correctly (name, ingredient, strength, expiry). Not about the contents you cannot see: a closed box is normal

Boxes that were carried around, stored at home or sat on a pharmacy shelf are often creased or scuffed. That is normal and must NOT go in "opening_signs" and must NOT make "sealed" false.
Never put reassurances in "opening_signs" (no "flap intact", "no signs of opening"): leave it empty instead.
Be strict about REAL opening you can see: if the closing flap or seal itself looks opened, set "seal" to "opened". Never guess an expiry date.`;

/** One vision call that must answer with a JSON object (retried once if the reply is unusable). */
async function askVisionJson(prompt: string, photos: string[]): Promise<Record<string, unknown>> {
  let raw: Record<string, unknown> | undefined;
  for (let attempt = 1; attempt <= 2 && !raw; attempt++) {
    const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(AI_KEY ? { authorization: `Bearer ${AI_KEY}` } : {}) },
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: 0,
        max_tokens: MAX_TOKENS,
        response_format: { type: 'json_object' },
        ...thinkingField,
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: prompt }, ...photos.map((url) => ({ type: 'image_url', image_url: { url } }))],
          },
        ],
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) {
      // Upstream detail is logged here only; clients get a generic error.
      console.error(`[ai] provider returned ${res.status}: ${(await res.text()).slice(0, 200).replace(/\s+/g, ' ')}`);
      throw new HttpError(502, 'The AI checker is unavailable. Try again in a moment.');
    }
    const data = (await res.json()) as Completion;
    const choice = data.choices?.[0];
    const text = choice?.message?.content ?? '';
    raw = jsonObjectIn(text) as Record<string, unknown> | undefined;
    if (!raw) {
      console.error(`[ai] unusable vision reply (attempt ${attempt}): finish=${choice?.finish_reason ?? '?'} tokens=${data.usage?.completion_tokens ?? '?'} length=${text.length}`);
    }
  }
  if (!raw) throw new HttpError(502, 'The AI could not read the photos. Try again, or retake them closer and in good light.');
  return raw;
}

async function askVisionModel(photos: string[]): Promise<VisionResult> {
  const raw = (await askVisionJson(PROMPT, photos)) as Partial<VisionResult>;
  return {
    readable: raw.readable === true,
    brand: raw.brand ?? null,
    ingredient: raw.ingredient ? String(raw.ingredient).trim().toLowerCase() : null,
    strength: raw.strength ?? null,
    form: raw.form ? String(raw.form).toLowerCase() : null,
    expiry: raw.expiry && /^\d{4}-\d{2}$/.test(raw.expiry) ? raw.expiry : null,
    batch: raw.batch ?? null,
    ingredients: Array.isArray(raw.ingredients) ? raw.ingredients.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 10) : [],
    ...readCondition(raw as Record<string, unknown>),
    // Backstop: drop cosmetic wear (creases, scuffs) and reassurances ("flap intact"), keep real opening evidence.
    opening_signs: realOpeningSigns(Array.isArray(raw.opening_signs) ? raw.opening_signs.map(String) : []),
    wear: Array.isArray(raw.wear) ? raw.wear.map(String).slice(0, 10) : [],
    confidence: typeof raw.confidence === 'number' ? raw.confidence : 0,
  };
}

async function askTextModel(system: string, user: string): Promise<string> {
  const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(AI_KEY ? { authorization: `Bearer ${AI_KEY}` } : {}) },
    body: JSON.stringify({
      model: TEXT_MODEL,
      temperature: 0.1,
      max_tokens: Math.min(MAX_TOKENS, 800),
      ...thinkingField,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    console.error(`[ai] provider returned ${res.status}: ${(await res.text()).slice(0, 200).replace(/\s+/g, ' ')}`);
    throw new Error('Text model error');
  }
  const data = (await res.json()) as Completion;
  const choice = data.choices?.[0];
  if (!choice?.message?.content) console.error(`[ai] empty text reply: finish=${choice?.finish_reason ?? '?'} tokens=${data.usage?.completion_tokens ?? '?'}`);
  return choice?.message?.content ?? '';
}

// ---------- ingredient index (what each Ministry brand contains) ----------

const brandInns = loadBrandInns(STATE_DIR);
let ingredientIndex: IngredientIndex | undefined;
let indexing = false;
const INDEX_BATCH = Number(process.env.CHECKER_INDEX_BATCH ?? 50);
const INDEX_CONCURRENCY = Number(process.env.CHECKER_INDEX_CONCURRENCY ?? 2);

/** One index batch: text only, JSON out, deterministic, room for ~50 answers. */
async function askIndexBatch(prompt: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(AI_KEY ? { authorization: `Bearer ${AI_KEY}` } : {}) },
    body: JSON.stringify({
      model: TEXT_MODEL,
      temperature: 0,
      max_tokens: 4000,
      response_format: { type: 'json_object' },
      ...thinkingField,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`provider returned ${res.status}`);
  const data = (await res.json()) as Completion;
  const raw = jsonObjectIn(data.choices?.[0]?.message?.content ?? '') as Record<string, unknown> | undefined;
  if (!raw) throw new Error('no JSON in the reply');
  return raw;
}

function refreshIndex() {
  const reg = currentRegistry();
  if (reg) ingredientIndex = buildIndex(reg, brandInns);
}

/** Every minute: rebuild the index view, and index any Ministry brand not yet indexed (in the background). */
async function indexTick() {
  refreshIndex();
  const reg = currentRegistry();
  if (!reg || indexing || indexComplete(ingredientIndex)) return;
  indexing = true;
  const t0 = Date.now();
  try {
    const { calls, failed } = await buildMissing(brandInns, {
      stateDir: STATE_DIR,
      registry: currentRegistry,
      ask: askIndexBatch,
      batchSize: INDEX_BATCH,
      concurrency: INDEX_CONCURRENCY,
      pauseMs: 500,
      log: (m) => { refreshIndex(); console.log(m); },
    });
    refreshIndex();
    console.log(`[ingredients] pass done: ${calls} AI calls (${failed} failed) in ${Math.round((Date.now() - t0) / 1000)}s; ${ingredientIndex?.indexed}/${ingredientIndex?.total} brands, ${ingredientIndex?.combos.size} ingredient combinations`);
  } finally {
    indexing = false;
  }
}
setInterval(() => void indexTick(), 60_000).unref();
setTimeout(() => void indexTick(), 5_000).unref();

let diffLogged = false;
/** Everything the allow rule reads, from the brain (allow.ts). */
function lists(): Lists {
  const law673 = currentLaw673();
  if (law673 && !diffLogged) {
    diffLogged = true;
    const d = controlledDiff(law673);
    console.log(`[law673] Remedy's own controlled list adds ${d.onlyRemedy.length} not in Law 673 tables 1–3: ${d.onlyRemedy.join(', ')}`);
  }
  return { reg: currentRegistry(), index: ingredientIndex, otc: currentOtc(), law673 };
}

const TIER_TEXT: Record<Tier, string> = { otc: 'over the counter', rx: 'prescription medicine', supplement: 'supplement' };

// ---------- approval rule (the rule lives here, not in the model) ----------

interface Decision {
  approved: boolean;
  reason: string | null;
  allowed?: Allowed;
}

/** Why allow.ts refused, as the reason the person sees. */
function refusalReason(r: Refused): string {
  switch (r.reason) {
    case 'controlled': return `Controlled medicines can’t be shared on Remedy (${r.controlled.join(', ')}).`;
    case 'unavailable': return 'Remedy’s medicine list is unavailable right now. Try again in a few minutes.';
    case 'unreadable': return 'Can’t read the medicine’s name. Retake the photo with the brand name visible.';
    case 'no_ingredient': return 'Can’t read the active ingredient. Photograph the side panel or label where the ingredients are listed.';
    case 'label_mismatch': return `The ingredients on this label don’t match ${r.name ? `the brand ${r.name}` : 'its brand'}. Retake the front photo, with the ingredients visible.`;
    case 'not_listed': return `No medicine with ${r.name ? `this active ingredient (${r.name})` : 'this active ingredient'} is on Lebanon’s Ministry of Health medicine lists, so Remedy can’t accept it yet.`;
  }
}

function decide(v: VisionResult): Decision {
  if (!v.readable) return { approved: false, reason: 'Can’t read the medicine clearly. Retake the front in good light.' };
  // The Ministry list decides (allow.ts), not the model's opinion: same box, same answer.
  const allowed = allowedMedicine(v, lists());
  if (!allowed.ok) return { approved: false, reason: refusalReason(allowed) };
  // Reject on evidence of opening only; "can't see the seal" asks for a seal photo instead.
  const packaging = packagingProblem({ seal: v.seal, contents: v.contents, openingSigns: v.opening_signs });
  if (packaging) return { approved: false, reason: packaging };
  // Expiry is informational only (Derek: "deprioritize expirations"; recently expired medicine is
  // still useful where shelves are empty). Never refuses; shown on the listing when read.
  if (v.confidence < MIN_CONFIDENCE) return { approved: false, reason: 'Couldn’t read the label clearly. Retake the front photo in good light, close up.' };
  return { approved: true, reason: null, allowed };
}

// ---------- pending approvals ----------

interface Pending {
  pubkey: string;
  ingredient: string;
  strength: string;
  form: string;
  expiry: string | null;
  /** The display name and Ministry brand label the app puts on the card: bound too. */
  nameEn: string;
  brandKey: string;
  summary: string;
  registry: RegistryMatch;
  expires: number;
}


const pending = new Map<string, Pending>();
setInterval(() => {
  const now = Date.now();
  for (const [id, p] of pending) if (p.expires < now) pending.delete(id);
}, 60_000).unref();

const tagValue = (e: Event, name: string) => e.tags.find(([n]) => n === name)?.[1];

/** How long an approval stays valid when the box shows no expiry date. */
const APPROVAL_VALID_S = 180 * 24 * 3600;

// ---------- HTTP ----------

async function readBody(req: IncomingMessage): Promise<Buffer> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'Photos too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function parseJson(raw: Buffer): Record<string, unknown> {
  try {
    return JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'Body must be JSON');
  }
}

// ---------- NIP-98 auth ----------

const seenAuth = new Map<string, number>();

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Verify a NIP-98 Authorization header for this request and body; returns the signer's pubkey. */
function verifyAuth(req: IncomingMessage, path: string, raw: Buffer): string {
  const header = req.headers.authorization ?? '';
  const m = /^Nostr\s+([A-Za-z0-9+/=_-]+)$/.exec(header);
  if (!m) throw new HttpError(401, 'Sign in to use the checker (missing Nostr auth)');
  let event: Event;
  try {
    event = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8')) as Event;
  } catch {
    throw new HttpError(401, 'Bad auth token');
  }
  const tagOf = (n: string) => event.tags?.find((t) => t[0] === n)?.[1];
  if (event.kind !== 27235 || !verifyEvent(event)) throw new HttpError(401, 'Bad auth signature');
  if (Math.abs(Date.now() / 1000 - event.created_at) > AUTH_MAX_AGE_S) throw new HttpError(401, 'Auth expired; check your clock');
  if (tagOf('method') !== req.method) throw new HttpError(401, 'Auth is for another method');
  const u = (tagOf('u') ?? '').replace(/\/$/, '');
  if (!PUBLIC_URLS.some((base) => u === `${base}${path}`)) throw new HttpError(401, 'Auth is for another URL');
  const hash = createHash('sha256').update(raw).digest('hex');
  if (tagOf('payload') !== hash) throw new HttpError(401, 'Auth does not match the request body');
  // NIP-98 has no nonce: remember token ids for the window so one can't be replayed.
  const now = Date.now();
  for (const [id, t] of seenAuth) if (t < now) seenAuth.delete(id);
  if (seenAuth.has(event.id)) throw new HttpError(401, 'Auth already used');
  seenAuth.set(event.id, now + 2 * AUTH_MAX_AGE_S * 1000);
  return event.pubkey;
}

// ---------- rate limits ----------

const hits = new Map<string, number[]>();
let day = new Date().toISOString().slice(0, 10);
let aiCallsToday = 0;
/** AI calls today per client network (see netKey). */
const aiToday = new Map<string, number>();

/** Old rate-limit entries are dropped so random keys can't grow memory forever. */
setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [k, ts] of hits) if (!ts.some((t) => t > cutoff)) hits.delete(k);
}, 60_000).unref();

function rateLimit(keys: [key: string, limit: number][], countsAsAi = true, ip?: string) {
  const now = Date.now();
  const net = ip ? netKey(ip) : undefined;
  // Every AI route also shares one per-network bucket.
  if (countsAsAi && net) keys = [...keys, [`ai-net:${net}`, AI_LIMIT_IP]];
  for (const [key, limit] of keys) {
    const recent = (hits.get(key) ?? []).filter((t) => t > now - RATE_WINDOW_MS);
    if (recent.length >= limit) throw new HttpError(429, 'Too many checks. Wait a few minutes and try again.');
    hits.set(key, recent);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    aiCallsToday = 0;
  }
  if (today !== day) aiToday.clear();
  if (countsAsAi && net && (aiToday.get(net) ?? 0) >= DAILY_LIMIT_IP) throw new HttpError(429, 'Too many checks from this network today. Try again tomorrow.');
  if (countsAsAi && aiCallsToday >= DAILY_LIMIT) throw new HttpError(429, 'The checker is at its daily limit. Try again tomorrow.');
  for (const [key] of keys) hits.get(key)!.push(now);
  if (countsAsAi) {
    aiCallsToday++;
    if (net) aiToday.set(net, (aiToday.get(net) ?? 0) + 1);
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function cors(req: IncomingMessage, res: ServerResponse) {
  const origin = req.headers.origin ?? '';
  if (ALLOWED_ORIGINS.includes('*')) res.setHeader('access-control-allow-origin', '*');
  else if (ALLOWED_ORIGINS.includes(origin)) res.setHeader('access-control-allow-origin', origin);
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type, authorization');
}

async function handleCheck(pubkey: string, ip: string, body: Record<string, unknown>) {
  const photos = Array.isArray(body.photos) ? body.photos.map(String) : [];
  if (photos.length < 1 || photos.length > 2 || !photos.every((p) => p.startsWith('data:image/'))) {
    return [400, { error: 'Send one front photo and an optional back or seal photo as image data URLs' }] as const;
  }
  // Per account: strict. Per network: generous, since a venue's Wi-Fi puts everyone on one IP.
  rateLimit([[`pk:${pubkey}`, RATE_LIMIT], [`ip:${netKey(ip)}`, RATE_LIMIT_IP]], true, ip);

  const vision = await askVisionModel(photos);
  const decision = decide(vision);
  console.log(`[check] ${pubkey.slice(0, 8)} ${decision.approved ? 'APPROVED' : 'REJECTED'} ${vision.ingredient ?? '?'} ${vision.strength ?? ''} ${decision.reason ?? ''}`);
  // What the model saw, for diagnosing wrong rejections. No photos, no keys.
  console.log(`[seen] photos=${photos.length} seal=${vision.seal} contents=${vision.contents} confidence=${vision.confidence} expiry=${vision.expiry ?? '-'} signs=${JSON.stringify(vision.opening_signs)} wear=${JSON.stringify(vision.wear)}`);

  if (!decision.approved || !decision.allowed) {
    return [200, { approved: false, reason: decision.reason, seen: vision }] as const;
  }

  const med = decision.allowed;
  // The form the box shows, else the registered product's form.
  const form = vision.form ?? (med.registry ? appForm(med.registry.form) : med.products[0]?.form ?? 'tablet');
  const checkId = randomUUID();
  const seen = sealSeen(vision.seal);
  // Strength is optional (combination boxes print several doses; the model sometimes returns none):
  // the box's reading, else the Ministry-registered strength of its brand, else none.
  const strength = vision.strength ?? (med.registry?.strength || '');
  const summary = `${seen ? 'Sealed, unused' : 'No sign of opening (back or seal not photographed)'}, ${[med.nameEn, strength, form].filter(Boolean).join(' ')}${vision.expiry ? `, exp ${vision.expiry}${vision.expiry < new Date().toISOString().slice(0, 7) ? ' (past date)' : ''}` : ''}, ${TIER_TEXT[med.tier]}`;
  // The allow list is by active ingredient (allow.ts); the box's own brand on the Ministry lists is a label only.
  const registry: RegistryMatch = med.registry ?? { status: 'not_found', release: currentRegistry()?.release ?? '' };
  console.log(`[allow] ${med.key}: ${med.tier}${med.registry ? `; brand ${med.registry.brand} ${med.registry.marketed ? 'marketed' : 'registered, not marketed'} ${med.registry.regNo}` : '; brand not on the Ministry lists'}`);
  if (med.precursors.length) console.log(`[law673] table 4 precursor allowed (question for Marcel): ${med.precursors.join(', ')}`);
  pending.set(checkId, {
    pubkey,
    ingredient: med.key,
    strength,
    form,
    expiry: vision.expiry,
    nameEn: med.nameEn,
    brandKey: med.brand,
    summary,
    registry,
    expires: Date.now() + PENDING_TTL_MS,
  });

  return [200, {
    approved: true,
    checkId,
    listing: {
      ingredient: med.key, nameEn: med.nameEn, nameAr: med.nameAr, ...(med.nameFr ? { nameFr: med.nameFr } : {}),
      strength, form, expiry: vision.expiry, brand: vision.brand, brandKey: med.brand,
    },
    summary,
    sealSeen: seen,
    tier: med.tier,
    // Only when the box's own brand is listed: a CVS box is approved by ingredient, not "not registered".
    ...(med.registry ? { registry } : {}),
    checker: CHECKER_PUBKEY,
  }] as const;
}

/** "I need medicine" photo search: which medicine is this? Never stored, never logged, never signed. */
async function handleIdentify(pubkey: string, ip: string, body: Record<string, unknown>) {
  const photo = typeof body.photo === 'string' ? body.photo : '';
  if (!photo.startsWith('data:image/')) return [400, { error: 'Send one photo as an image data URL' }] as const;
  rateLimit([[`id-pk:${pubkey}`, RATE_LIMIT], [`id-ip:${netKey(ip)}`, RATE_LIMIT_IP]], true, ip);
  const result = identifyResult(await askVisionJson(IDENTIFY_PROMPT, [photo]), lists());
  console.log(`[identify] ${pubkey.slice(0, 8)} ${result.found ? `${result.ingredient} ${result.strength ?? '?'} ${result.form ?? '?'}` : result.reason}`);
  return [200, result] as const;
}

async function handleAttest(pubkey: string, body: Record<string, unknown>) {
  const checkId = String(body.checkId ?? '');
  const event = body.event as Event | undefined;
  const p = pending.get(checkId);
  if (!p) return [404, { error: 'Unknown or expired check. Scan the package again.' }] as const;
  if (pubkey !== p.pubkey) return [403, { error: 'This check belongs to another account' }] as const;
  if (!event || !verifyEvent(event)) return [400, { error: 'Invalid or unsigned event' }] as const;
  if (event.pubkey !== p.pubkey || event.kind !== KIND_LISTING) return [403, { error: 'Event does not belong to this check' }] as const;

  // The listing must say exactly what the checker approved.
  const mismatch = offerMismatch(event, p);
  if (mismatch) {
    console.log(`[attest] ${pubkey.slice(0, 8)} refused: ${mismatch}`);
    return [403, { error: 'Listing does not match what the checker approved' }] as const;
  }

  // Not tied to the printed expiry (informational only): every approval lasts 180 days.
  const validTo = Math.floor(Date.now() / 1000) + APPROVAL_VALID_S;
  const attestation = finalizeEvent(
    {
      kind: KIND_ATTESTATION,
      created_at: Math.floor(Date.now() / 1000),
      content: `AI check: ${p.summary}.${registryNote(p.registry)} Machine check, not a guarantee; look for a pharmacist's Batch checked.`,
      tags: [
        ['d', `${CHECKER_PUBKEY}:medex-approval:${tagValue(event, 'd')}`],
        ['e', event.id],
        ['p', event.pubkey],
        ['s', 'valid'],
        ['valid_to', String(validTo)],
        ['expiration', String(validTo)],
        ['t', 'medex'],
        ...registryTags(p.registry),
        ['alt', 'Remedy AI checker approval of a medicine listing'],
      ],
    },
    SK,
  );
  pending.delete(checkId);
  console.log(`[attest] ${event.id.slice(0, 8)} signed`);
  return [200, { attestation }] as const;
}

/** Registry facts for brands the question names, then the brain's best sections. Never prices. */
async function serverSources(question: string): Promise<BrainSource[]> {
  const reg = currentRegistry();
  const registry: BrainSource[] = reg
    ? brandsInQuestion(reg, question).map((key) => ({
      id: `registry:${key.replace(/ /g, '-')}`.slice(0, 80),
      type: 'registry' as const,
      title: `${key}: Lebanon MoPH lists (${reg.release})`,
      text: brandSummary(reg, key).slice(0, 800),
    }))
    : [];
  const hits = await searchBrain(question, 4);
  const brain: BrainSource[] = hits.map((h, i) => ({
    id: `brain:${i + 1}`,
    type: 'brain' as const,
    title: [h.title, h.heading].filter(Boolean).join(' · ').slice(0, 120),
    text: h.snippet.replace(/\s+/g, ' ').slice(0, 800),
  }));
  return [...registry, ...brain];
}

/** `["registry", "lb-moph", <reg. no>, <list date>, "marketed" | "not-marketed"]` when the box matched. */
function registryTags(r: RegistryMatch): string[][] {
  return r.status === 'registered' ? [['registry', 'lb-moph', r.regNo, r.release, r.marketed ? 'marketed' : 'not-marketed']] : [];
}

function registryNote(r: RegistryMatch): string {
  if (r.status === 'registered') return ` Registered with Lebanon's MoPH (reg. ${r.regNo}, ${r.marketed ? 'marketed' : 'not marketed'}, lists of ${r.release}).`;
  if (r.status === 'not_found') return ` This brand isn't on Lebanon's MoPH lists of ${r.release}; its active ingredient is.`;
  return '';
}

async function handleAsk(pubkey: string, ip: string, body: Record<string, unknown>) {
  const ask = validateAsk(body);
  if (typeof ask === 'string') return [400, { error: ask }] as const;
  // Separate buckets from photo checks, same limits and the same daily AI cap.
  rateLimit([[`ask-pk:${pubkey}`, RATE_LIMIT], [`ask-ip:${netKey(ip)}`, RATE_LIMIT_IP]], true, ip);
  // Server-side sources: Marcel's brain and the MoPH registry. Skipped for dose/diagnosis
  // questions, which are refused before anything is sent anywhere.
  const extra = isDoseOrDiagnosisQuestion(ask.question) ? [] : await serverSources(ask.question);
  const out = await answerQuestion({ ...ask, sources: [...ask.sources, ...extra] }, askTextModel);
  console.log(`[ask] ${pubkey.slice(0, 8)} ${out.status} ${out.citations.length} citations (${extra.length} from Finite)`);
  const cited = extra.filter((s) => out.citations.includes(s.id));
  return [200, cited.length ? { ...out, sources: cited } : out] as const;
}

/** Town/neighbourhood search for "Choose your area". No AI, so it doesn't count toward the daily AI cap. */
/** "I need medicine" typed search: generic names (any brand) and Ministry brands. Never logs the query text. */
async function handleMedicines(pubkey: string, ip: string, body: Record<string, unknown>) {
  const q = typeof body.q === 'string' ? body.q.trim() : '';
  if (q.length < 2 || q.length > 60) return [400, { error: 'Type 2 to 60 characters' }] as const;
  rateLimit([[`med-pk:${pubkey}`, PLACES_LIMIT], [`med-ip:${netKey(ip)}`, PLACES_LIMIT * 4]], false);
  const l = lists();
  if (!l.reg || !l.law673) return [503, { error: 'Remedy’s medicine list is unavailable right now. Try again in a few minutes.' }] as const;
  // Generic first: "paracetamol" or "acetaminophen" means any brand of it.
  const generic = genericChoices(l, q, 4);
  // Then brands. A brand is offered when its ingredients are known and allowed, or (not indexed yet) it is listed
  // and its name names nothing controlled; picking it still resolves its ingredients (/medicine).
  const brands = searchRegistry(l.reg, q, 12, (b) => !brandChoice(l, b, null).ok)
    .map((b) => {
      const r = brandChoice(l, b.brand, null);
      return r.ok ? { ...r.choice, marketed: b.marketed } : undefined;
    })
    .filter(Boolean);
  console.log(`[medicines] ${pubkey.slice(0, 8)} ${generic.length} generic, ${brands.length} brands`);
  return [200, { medicines: [...generic, ...brands] }] as const;
}

/** A brand's active ingredients, from the model's knowledge, for a brand the index hasn't reached yet. Cached in the index. */
async function ingredientsOfBrand(rows: RegistryEntry[]): Promise<string[] | null> {
  const key = brandKey(rows[0].brand);
  if (brandInns.has(key)) return brandInns.get(key)!;
  const raw = await askVisionJson(brandIngredientsPrompt(rows), []);
  const inns = raw.known === true && Array.isArray(raw.ingredients) ? raw.ingredients.map(String).filter(Boolean).slice(0, 10) : null;
  brandInns.set(key, inns && inns.length > 0 ? inns : null);
  refreshIndex();
  return brandInns.get(key)!;
}

/** The Need form picked a brand from the Ministry list: resolve its ingredients, refuse controlled ones. */
async function handleMedicine(pubkey: string, ip: string, body: Record<string, unknown>) {
  const brand = typeof body.brand === 'string' ? body.brand.trim() : '';
  if (brand.length < 2 || brand.length > 120) return [400, { error: 'Send a brand from the medicine search' }] as const;
  const l = lists();
  const rows = l.reg?.byBrand.get(brandKey(brand));
  let inns: string[] | null = null;
  const known = rows?.length ? (l.otc?.byBrand.get(brandKey(rows[0].brand))?.inns ?? brandInns.get(brandKey(rows[0].brand))) : undefined;
  if (rows?.length && known === undefined && l.law673 && brandChoice(l, brand, null).ok) {
    rateLimit([[`med1-pk:${pubkey}`, RATE_LIMIT], [`med1-ip:${netKey(ip)}`, RATE_LIMIT_IP]], true, ip);
    inns = await ingredientsOfBrand(rows);
  }
  const r = brandChoice(lists(), brand, inns);
  console.log(`[medicine] ${pubkey.slice(0, 8)} ${r.ok ? `${r.choice.ingredient} (${r.choice.tier})` : r.reason}`);
  if (!r.ok) return [200, r.reason === 'not_listed' || r.reason === 'no_ingredient' ? { found: false, reason: r.reason, name: r.name } : { found: false, reason: r.reason }] as const;
  return [200, { found: true, ...r.choice }] as const;
}

async function handlePlaces(pubkey: string, ip: string, body: Record<string, unknown>) {
  const v = validatePlaces(body);
  if (typeof v === 'string') return [400, { error: v }] as const;
  // Typing fires a search per pause, so these buckets are wider than the AI ones.
  rateLimit([[`places-pk:${pubkey}`, PLACES_LIMIT], [`places-ip:${netKey(ip)}`, PLACES_LIMIT * 4]], false);
  try {
    const places = await searchPlaces(v.q, v.lang);
    // Never the query text: only that a search happened and how many places came back.
    console.log(`[places] ${pubkey.slice(0, 8)} ${places.length} results`);
    return [200, { places }] as const;
  } catch (e) {
    if (e instanceof PlacesBusy) throw new HttpError(429, e.message);
    console.warn(`[places] lookup failed: ${(e as Error).message}`);
    return [502, { error: 'Place search is unavailable. Pick an area from the list.' }] as const;
  }
}

/** "Use my location": the town for the ~20 km cell around a position. Never logs the position. */
async function handleLocate(pubkey: string, ip: string, body: Record<string, unknown>) {
  const v = validateLocate(body);
  if (typeof v === 'string') return [400, { error: v }] as const;
  rateLimit([[`places-pk:${pubkey}`, PLACES_LIMIT], [`places-ip:${netKey(ip)}`, PLACES_LIMIT * 4]], false);
  try {
    const place = await locatePlace(v.lat, v.lon, v.lang);
    console.log(`[locate] ${pubkey.slice(0, 8)} ${place ? 'found' : 'none'}`);
    return [200, { place: place ?? null }] as const;
  } catch (e) {
    if (e instanceof PlacesBusy) throw new HttpError(429, e.message);
    console.warn(`[locate] lookup failed: ${(e as Error).message}`);
    return [502, { error: 'Location lookup is unavailable. Type your town instead.' }] as const;
  }
}

const server = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();
  try {
    if (req.method === 'GET' && req.url === '/health') {
      return send(res, 200, { ok: true, checker: CHECKER_PUBKEY });
    }
    // The derived brand → active-ingredient index, for a pharmacist to review. Public data: the Ministry's brands plus the AI's reading.
    if (req.method === 'GET' && req.url === '/medicines/ingredients.csv') {
      const reg = currentRegistry();
      if (!reg) return send(res, 503, { error: 'Medicine list unavailable' });
      res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'inline; filename="remedy-ingredient-index.csv"', 'cache-control': 'no-store' });
      return void res.end(indexCsv(reg, brandInns));
    }
    if (req.method === 'POST' && (req.url === '/check' || req.url === '/attest' || req.url === '/ask' || req.url === '/identify' || req.url === '/places' || req.url === '/locate' || req.url === '/medicines' || req.url === '/medicine')) {
      const raw = await readBody(req);
      const pubkey = verifyAuth(req, req.url, raw);
      const body = parseJson(raw);
      const ip = clientIp(req.socket.remoteAddress, req.headers['x-forwarded-for'], TRUST_PROXY);
      const [status, out] = req.url === '/check' ? await handleCheck(pubkey, ip, body)
        : req.url === '/ask' ? await handleAsk(pubkey, ip, body)
        : req.url === '/identify' ? await handleIdentify(pubkey, ip, body)
        : req.url === '/places' ? await handlePlaces(pubkey, ip, body)
        : req.url === '/locate' ? await handleLocate(pubkey, ip, body)
        : req.url === '/medicines' ? await handleMedicines(pubkey, ip, body)
        : req.url === '/medicine' ? await handleMedicine(pubkey, ip, body)
        : await handleAttest(pubkey, body);
      return send(res, status, out);
    }
    send(res, 404, { error: 'Not found' });
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error('[error]', (err as Error).message);
    else console.warn(`[${status}]`, (err as Error).message);
    send(res, status, { error: status === 500 ? 'Checker failed. Try again.' : (err as Error).message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Remedy AI checker on http://${HOST}:${PORT}${TRUST_PROXY ? ' (trusting X-Forwarded-For from loopback)' : ''}`);
  console.log(`Model: ${AI_MODEL} at ${AI_BASE_URL} (key ${AI_KEY ? 'set' : 'not set'})`);
  console.log(FINITE ? `Finite brain: ${FINITE.brain} (as ${FINITE.pubkey.slice(0, 8)}…)` : 'Finite brain: off (CHECKER_FINITE_BRAIN not set)');
  console.log(`NIP-98 URLs accepted: ${PUBLIC_URLS.join(', ')}`);
  console.log(`Checker pubkey (put in VITE_REMEDY_CHECKER_PUBKEYS): ${CHECKER_PUBKEY}`);
});
