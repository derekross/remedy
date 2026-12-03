/**
 * Four-view, two-pass photo evidence screening plus the cited /assistant.
 * Medicine release still requires a pharmacist's physical review. Secrets stay
 * in checker/.env; NIP-98 authentication and shared budgets protect AI routes.
 * Photos are processed in memory and are never stored by this service.
 * Run: node checker/server.ts (loads checker/.env). See checker/.env.example.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { finalizeEvent, generateSecretKey, getPublicKey, nip19, verifyEvent } from 'nostr-tools';
import { z } from 'zod';
import { ASSESSMENT_VERSION, CheckRequestSchema, type CheckResult } from '../src/lib/remedy/assessment.ts';
import { validateAsk, type BrainAnswer } from '../src/lib/remedy/brain.ts';
import { listingMatchesCheck, type PendingCheck } from './attestation.ts';
import { answerQuestion } from './brain.ts';
import { RequestError, validatePhotos } from './images.ts';
import { clientIp } from './net.ts';
import { evaluatePackage, expiryEnd } from './policy.ts';
import { analyzeViews } from './vision.ts';

// Preserve the project's separation of public app settings and server-only secrets.
const ENV_FILE = join(dirname(fileURLToPath(import.meta.url)), '.env');
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

function integerEnv(name: string, fallback: number, min: number, max: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}.`);
  return value;
}
const PORT = integerEnv('CHECKER_PORT', 8787, 1, 65535);
const HOST = process.env.CHECKER_HOST ?? '127.0.0.1';
/** Trust forwarded addresses only from the loopback reverse proxy that overwrites them. */
const TRUST_PROXY = process.env.CHECKER_TRUST_PROXY === 'true';
const PUBLIC_URLS = (process.env.CHECKER_PUBLIC_URL ?? `http://localhost:${PORT}`).split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
if (PUBLIC_URLS.length === 0) throw new Error('Configure at least one CHECKER_PUBLIC_URL.');
const AI_BASE_URL = (process.env.CHECKER_AI_BASE_URL ?? 'http://localhost:11434/v1').replace(/\/$/, '');
const AI_MODEL = process.env.CHECKER_AI_MODEL ?? 'gemma3:12b';
/** Text model for /assistant (whose internal endpoint remains /ask). Defaults to the vision model. */
const TEXT_MODEL = process.env.CHECKER_TEXT_MODEL || AI_MODEL;
const AI_KEY = process.env.CHECKER_AI_KEY ?? '';
const MIN_CONFIDENCE = Number(process.env.CHECKER_MIN_CONFIDENCE ?? 0.9);
if (!Number.isFinite(MIN_CONFIDENCE) || MIN_CONFIDENCE < 0.9 || MIN_CONFIDENCE > 1) throw new Error('CHECKER_MIN_CONFIDENCE must be between 0.9 and 1.');
const ALLOWED_ORIGINS = (process.env.CHECKER_ALLOWED_ORIGINS ?? 'http://localhost:8080,http://127.0.0.1:8080').split(',').map((s) => s.trim());
if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes('null')) throw new Error('Configure explicit CHECKER_ALLOWED_ORIGINS, not a wildcard or null.');
for (const value of [...PUBLIC_URLS, AI_BASE_URL, ...ALLOWED_ORIGINS]) {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash || !(url.protocol === 'https:'
    || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    throw new Error('Checker URLs must use HTTPS, except loopback HTTP for local development.');
  }
}
const CONCURRENCY = integerEnv('CHECKER_MAX_CONCURRENT', 2, 1, 8);
const RATE = integerEnv('CHECKER_REQUESTS_PER_MINUTE', 10, 1, 100);
const CHECK_RATE = integerEnv('CHECKER_RATE_LIMIT', 10, 1, 100);
const CHECK_WINDOW = integerEnv('CHECKER_RATE_WINDOW_MIN', 10, 1, 60) * 60_000;
const DAILY_LIMIT = integerEnv('CHECKER_DAILY_LIMIT', 500, 2, 10_000);
const MAX_TOKENS = integerEnv('CHECKER_MAX_TOKENS', 8192, 512, 16_384);
/** Optional provider-specific reasoning switch, e.g. "disabled" for z.ai/GLM. */
const THINKING = process.env.CHECKER_AI_THINKING?.trim();
const thinkingField = THINKING ? { thinking: { type: THINKING } } : {};
const MAX_CHECK_BODY = 36 * 1024 * 1024;
const MAX_ASK_BODY = 512 * 1024;
const MAX_ATTEST_BODY = 64 * 1024;
const PENDING_TTL_MS = 15 * 60 * 1000;
const MAX_PENDING = 1000;
const EventSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{64}$/), pubkey: z.string().regex(/^[0-9a-f]{64}$/),
  sig: z.string().regex(/^[0-9a-f]{128}$/), kind: z.number().int(), created_at: z.number().int(),
  content: z.string().max(1024), tags: z.array(z.array(z.string().max(2048)).min(1).max(10)).max(64),
}).strict();

function decodeNsec(nsec: string): Uint8Array {
  const decoded = nip19.decode(nsec);
  if (decoded.type !== 'nsec') throw new Error('Checker identity must be an nsec.');
  return decoded.data;
}

function loadKey(): Uint8Array {
  // systemd's StateDirectory sets STATE_DIRECTORY; locally the key sits next to the script.
  const file = process.env.CHECKER_KEY_FILE || join(process.env.STATE_DIRECTORY ?? dirname(fileURLToPath(import.meta.url)), '.checker-key');
  const nsec = process.env.CHECKER_NSEC || (existsSync(file) ? readFileSync(file, 'utf8').trim() : undefined);
  if (nsec) return decodeNsec(nsec);
  const key = generateSecretKey();
  // Never overwrite an identity if another process creates it concurrently.
  writeFileSync(file, nip19.nsecEncode(key) + '\n', { mode: 0o600, flag: 'wx' });
  return key;
}
const SK = loadKey();
const CHECKER_PUBKEY = getPublicKey(SK);
const pending = new Map<string, PendingCheck>();
const replay = new Map<string, number>();
const rate = new Map<string, { count: number; until: number }>();
let active = 0;
let budgetDay = Math.floor(Date.now() / 86_400_000);
let reservedCalls = 0;

function prune() {
  const now = Date.now();
  for (const [id, p] of pending) if (p.expiresAt <= now) pending.delete(id);
  for (const [id, expires] of replay) if (expires <= now) replay.delete(id);
  for (const [id, r] of rate) if (r.until <= now) rate.delete(id);
}
setInterval(prune, 30_000).unref();

// ---------- /assistant (internal POST /ask) ----------

async function askTextModel(system: string, user: string, signal: AbortSignal): Promise<string> {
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
    signal: AbortSignal.any([AbortSignal.timeout(60_000), signal]),
  });
  if (!res.ok) { await res.body?.cancel(); throw new Error('Text model error'); }
  const json: unknown = await res.json();
  const data = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).max(1) }).parse(json);
  return data.choices[0]?.message.content ?? '';
}

async function readBody(req: IncomingMessage, limit: number): Promise<string> {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new RequestError('Use application/json.', 415);
  if (Number(req.headers['content-length'] ?? 0) > limit) throw new RequestError('Request too large.', 413);
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new RequestError('Request too large.', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Verify NIP-98 for the exact URL/body and return its signer, optionally bound to an expected pubkey. */
function authenticate(req: IncomingMessage, raw: string, expectedPubkey?: string): string {
  const header = req.headers.authorization;
  if (!header?.startsWith('Nostr ') || header.length > 8192) throw new RequestError('A signed NIP-98 authorization is required.', 401);
  try {
    const event = EventSchema.parse(JSON.parse(Buffer.from(header.slice(6), 'base64').toString('utf8')));
    const expected = [['method', 'POST'], ['payload', createHash('sha256').update(raw).digest('hex')]];
    const urls = event.tags.filter((t) => t[0] === 'u');
    const nonce = event.tags.filter((t) => t[0] === 'nonce');
    if (event.kind !== 27235 || event.content !== '' || (expectedPubkey !== undefined && event.pubkey !== expectedPubkey) || !verifyEvent(event)
      || Math.abs(event.created_at - Math.floor(Date.now() / 1000)) > 60 || event.tags.length !== 3 + nonce.length
      || urls.length !== 1 || urls[0].length !== 2 || !PUBLIC_URLS.some((base) => urls[0][1] === `${base}${req.url}`)
      || nonce.length > 1 || nonce.some((t) => t.length !== 2 || !/^[0-9a-f-]{36}$/.test(t[1]))
      || expected.some((t) => event.tags.filter((e) => JSON.stringify(e) === JSON.stringify(t)).length !== 1)
      || replay.has(event.id) || replay.size >= 2000) throw new Error('Invalid authorization.');
    replay.set(event.id, Date.now() + 120_000);
    return event.pubkey;
  } catch { throw new RequestError('Invalid, expired or reused NIP-98 authorization.', 401); }
}

function reserveAiBudget(keys: string[], calls: 1 | 2, rateMessage: string, dailyMessage: string) {
  const now = Date.now();
  if (rate.size + keys.filter((key) => !rate.has(key)).length > 2000) throw new RequestError('Checker is busy.', 503);
  const counters = keys.map((key) => rate.get(key) ?? { count: 0, until: now + CHECK_WINDOW });
  if (counters.some((counter) => counter.count >= CHECK_RATE)) throw new RequestError(rateMessage, 429);
  const today = Math.floor(now / 86_400_000);
  if (today !== budgetDay) { budgetDay = today; reservedCalls = 0; }
  // Reserve atomically before model work; failed/cancelled attempts retain their reservation.
  if (reservedCalls + calls > DAILY_LIMIT) throw new RequestError(dailyMessage, 429);
  reservedCalls += calls;
  keys.forEach((key, i) => rate.set(key, { count: counters[i].count + 1, until: counters[i].until }));
}

function reserveVisionBudget(pubkey: string, ip: string) {
  // Both vision passes consume the existing account/IP buckets and two shared daily units.
  reserveAiBudget([`account:${pubkey}`, `checks-ip:${ip}`], 2,
    'Too many checks. Wait a few minutes and try again.', 'The checker is at its daily limit. Try again tomorrow.');
}

function reserveAssistantBudget(pubkey: string, ip: string) {
  // /assistant has separate buckets but consumes one unit from the same daily AI-call budget.
  reserveAiBudget([`ask-pk:${pubkey}`, `ask-ip:${ip}`], 1,
    'Too many /assistant requests. Wait a few minutes and try again.', 'The /assistant is at its shared daily AI-call limit. Try again tomorrow.');
}

async function check(raw: string, req: IncomingMessage, ip: string, signal: AbortSignal): Promise<CheckResult> {
  const body = CheckRequestSchema.parse(JSON.parse(raw));
  authenticate(req, raw, body.pubkey);
  prune();
  if (pending.size >= MAX_PENDING) throw new RequestError('Checker is busy. Try again later.', 503);
  const photos = await validatePhotos(body.photos);
  prune();
  if (signal.aborted) throw new RequestError('Assessment cancelled.', 408);
  reserveVisionBudget(body.pubkey, ip);
  const observations = await analyzeViews(photos, {
    baseUrl: AI_BASE_URL, model: AI_MODEL, reviewModel: process.env.CHECKER_REVIEW_MODEL || AI_MODEL,
    key: AI_KEY, structured: process.env.CHECKER_STRUCTURED_OUTPUT === 'true', maxTokens: MAX_TOKENS, thinking: THINKING,
  }, signal).catch((error: unknown) => {
    if (signal.aborted) throw new RequestError('Assessment cancelled.', 408);
    if (error instanceof RequestError) throw error;
    throw new RequestError('Image assessment was unavailable or invalid. No clearance was issued. Try again.', 502);
  });
  if (signal.aborted) throw new RequestError('Assessment cancelled.', 408);
  const { assessment, listing } = evaluatePackage(observations, body.declaration, photos.map((p) => p.slot), MIN_CONFIDENCE);
  if (!listing) return { approved: false, reason: assessment.reasons[0]?.message ?? 'Pharmacist review is required.', assessment };
  const checkId = randomUUID();
  const evidence = photos.map(({ slot, sha256 }) => ({ slot, sha256 }));
  const summary = `Visible label: ${listing.nameEn} ${listing.strength} ${listing.form}, expiry ${listing.expiry}. Seals appear intact in photos. Pharmacist inspection required before transfer.`;
  const expiresAt = Date.now() + PENDING_TTL_MS;
  pending.set(checkId, { pubkey: body.pubkey, listing, evidence, summary, expiresAt });
  return { approved: true, assessment, checkId, listing, evidence, summary, expiresAt, checker: CHECKER_PUBKEY };
}

function attest(raw: string, req: IncomingMessage) {
  const body = z.object({ checkId: z.string().uuid(), event: EventSchema }).strict().parse(JSON.parse(raw));
  authenticate(req, raw, body.event.pubkey);
  const p = pending.get(body.checkId);
  const now = Date.now();
  if (!p || p.expiresAt <= now) throw new RequestError('Check expired. Photograph and assess the package again.', 410);
  if (!verifyEvent(body.event)) throw new RequestError('Invalid listing signature.', 400);
  // Exact-event retries are idempotent when relay publication fails; another event cannot reuse this check.
  if (p.attestation) {
    if (p.eventId !== body.event.id) throw new RequestError('This check is already bound to another listing.', 409);
    return { attestation: p.attestation };
  }
  if (!listingMatchesCheck(body.event, p, now)) throw new RequestError('Listing, watermarked photo or evidence hashes do not match the assessed package.', 403);
  const seconds = Math.floor(now / 1000);
  const validTo = Math.min(expiryEnd(p.listing.expiry)!, seconds + 86400);
  const attestation = finalizeEvent({
    kind: 31871, created_at: seconds, content: p.summary,
    tags: [
      // Include the owner in the relay-level replacement coordinate, not only in client-side grouping.
      ['d', `${CHECKER_PUBKEY}:medex-approval:${body.event.pubkey}:${body.event.tags.find((t) => t[0] === 'd')![1]}`],
      ['e', body.event.id], ['p', body.event.pubkey], ['s', 'valid'],
      ['valid_to', String(validTo)], ['expiration', String(validTo)], ['t', 'medex'],
      ['assessment', ASSESSMENT_VERSION], ['review', 'pharmacist_required'],
      ['alt', 'Remedy photo screening of a medicine listing; not a safety certification'],
    ],
  }, SK);
  p.attestation = attestation;
  p.eventId = body.event.id;
  return { attestation };
}

async function ask(raw: string, req: IncomingMessage, ip: string, signal: AbortSignal): Promise<BrainAnswer> {
  const pubkey = authenticate(req, raw);
  const request = validateAsk(JSON.parse(raw));
  if (typeof request === 'string') throw new RequestError(request, 400);
  if (signal.aborted) throw new RequestError('Assistant request cancelled.', 408);
  reserveAssistantBudget(pubkey, ip);
  try {
    return await answerQuestion(request, (system, user) => askTextModel(system, user, signal));
  } catch {
    if (signal.aborted) throw new RequestError('Assistant request cancelled.', 408);
    throw new RequestError('The /assistant is unavailable. Try again.', 502);
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  if (res.destroyed) return;
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  res.setHeader('vary', 'Origin');
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return send(res, 403, { error: 'Origin is not allowed.' });
  if (origin) res.setHeader('access-control-allow-origin', origin);
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type, authorization');
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, checker: CHECKER_PUBKEY, version: ASSESSMENT_VERSION });
  if (req.method !== 'POST' || !['/check', '/attest', '/ask'].includes(req.url ?? '')) return send(res, 404, { error: 'Not found.' });
  prune();
  const ip = clientIp(req.socket.remoteAddress, req.headers['x-forwarded-for'], TRUST_PROXY);
  const requestKey = `requests-ip:${ip}`;
  const counter = rate.get(requestKey) ?? { count: 0, until: Date.now() + 60_000 };
  if (rate.size >= 2000 && !rate.has(requestKey)) return send(res, 503, { error: 'Checker is busy.' });
  rate.set(requestKey, counter);
  if (++counter.count > RATE) { res.setHeader('retry-after', '60'); return send(res, 429, { error: 'Too many requests. Wait a minute.' }); }
  if (active >= CONCURRENCY) { res.setHeader('retry-after', '10'); return send(res, 503, { error: 'Checker is busy. Try again shortly.' }); }
  active++;
  const controller = new AbortController();
  const disconnect = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', disconnect);
  try {
    const limit = req.url === '/check' ? MAX_CHECK_BODY : req.url === '/ask' ? MAX_ASK_BODY : MAX_ATTEST_BODY;
    const raw = await readBody(req, limit);
    if (req.url === '/check') return send(res, 200, await check(raw, req, ip, controller.signal));
    if (req.url === '/attest') return send(res, 200, attest(raw, req));
    return send(res, 200, await ask(raw, req, ip, controller.signal));
  } catch (error) {
    const status = error instanceof RequestError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    const assistant = req.url === '/ask';
    // Never log questions, sources, photos, extracted label text, keys, identities or provider bodies.
    if (status === 500) console.error(assistant ? 'Assistant internal error.' : 'Checker internal error.');
    const malformed = assistant ? 'Malformed /assistant request. Check the question and sources.'
      : req.url === '/attest' ? 'Malformed attestation request. Check the listing and required fields.'
        : 'Malformed request. Check the photos and required fields.';
    const failed = assistant ? 'The /assistant failed. Try again.' : 'Checker failed. No clearance was issued.';
    send(res, status, { error: error instanceof RequestError ? error.message : status === 400 ? malformed : failed });
  } finally { active--; res.off('close', disconnect); }
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.listen(PORT, HOST, () => {
  console.log(`Remedy photo checker and /assistant listening on ${HOST}:${PORT}`);
  console.log(`Checker pubkey (VITE_REMEDY_CHECKER_PUBKEYS): ${CHECKER_PUBKEY}`);
});
