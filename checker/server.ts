/** Photo evidence screening only. Medicine release still requires a pharmacist's physical review. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { finalizeEvent, generateSecretKey, getPublicKey, nip19, verifyEvent } from 'nostr-tools';
import { z } from 'zod';
import { ASSESSMENT_VERSION, CheckRequestSchema, type CheckResult } from '../src/lib/remedy/assessment.ts';
import { listingMatchesCheck, type PendingCheck } from './attestation.ts';
import { RequestError, validatePhotos } from './images.ts';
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
const PUBLIC_URLS = (process.env.CHECKER_PUBLIC_URL ?? `http://localhost:${PORT}`).split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
if (PUBLIC_URLS.length === 0) throw new Error('Configure at least one CHECKER_PUBLIC_URL.');
const AI_BASE_URL = (process.env.CHECKER_AI_BASE_URL ?? 'http://localhost:11434/v1').replace(/\/$/, '');
const AI_MODEL = process.env.CHECKER_AI_MODEL ?? 'gemma3:12b';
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
const MAX_BODY = 36 * 1024 * 1024;
const PENDING_TTL_MS = 15 * 60 * 1000;
const MAX_PENDING = 1000;
const EventSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{64}$/), pubkey: z.string().regex(/^[0-9a-f]{64}$/),
  sig: z.string().regex(/^[0-9a-f]{128}$/), kind: z.number().int(), created_at: z.number().int(),
  content: z.string().max(1024), tags: z.array(z.array(z.string().max(2048)).min(1).max(10)).max(64),
}).strict();

function loadKey(): Uint8Array {
  const file = join(dirname(fileURLToPath(import.meta.url)), '.checker-key');
  const nsec = process.env.CHECKER_NSEC || (existsSync(file) ? readFileSync(file, 'utf8').trim() : undefined);
  if (nsec) {
    const decoded = nip19.decode(nsec);
    if (decoded.type !== 'nsec') throw new Error('Checker identity must be an nsec.');
    return decoded.data;
  }
  const key = generateSecretKey();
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

function authenticate(req: IncomingMessage, raw: string, pubkey: string) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Nostr ') || header.length > 8192) throw new RequestError('A signed NIP-98 authorization is required.', 401);
  try {
    const event = EventSchema.parse(JSON.parse(Buffer.from(header.slice(6), 'base64').toString('utf8')));
    const expected = [['method', 'POST'], ['payload', createHash('sha256').update(raw).digest('hex')]];
    const urls = event.tags.filter((t) => t[0] === 'u');
    const nonce = event.tags.filter((t) => t[0] === 'nonce');
    if (event.kind !== 27235 || event.content !== '' || event.pubkey !== pubkey || !verifyEvent(event)
      || Math.abs(event.created_at - Math.floor(Date.now() / 1000)) > 60 || event.tags.length !== 3 + nonce.length
      || urls.length !== 1 || urls[0].length !== 2 || !PUBLIC_URLS.some((base) => urls[0][1] === `${base}${req.url}`)
      || nonce.length > 1 || nonce.some((t) => t.length !== 2 || !/^[0-9a-f-]{36}$/.test(t[1]))
      || expected.some((t) => event.tags.filter((e) => JSON.stringify(e) === JSON.stringify(t)).length !== 1)
      || replay.has(event.id) || replay.size >= 2000) throw new Error('Invalid authorization.');
    replay.set(event.id, Date.now() + 120_000);
  } catch { throw new RequestError('Invalid, expired or reused NIP-98 authorization.', 401); }
}

function reserveVisionBudget(pubkey: string, ip: string) {
  const now = Date.now();
  const keys = [`account:${pubkey}`, `checks-ip:${ip}`];
  if (rate.size + keys.filter((key) => !rate.has(key)).length > 2000) throw new RequestError('Checker is busy.', 503);
  const counters = keys.map((key) => rate.get(key) ?? { count: 0, until: now + CHECK_WINDOW });
  if (counters.some((counter) => counter.count >= CHECK_RATE)) throw new RequestError('Too many checks. Wait a few minutes and try again.', 429);
  const today = Math.floor(now / 86_400_000);
  if (today !== budgetDay) { budgetDay = today; reservedCalls = 0; }
  // Reserve both passes atomically before the first call; failed/cancelled attempts retain their reservation.
  if (reservedCalls + 2 > DAILY_LIMIT) throw new RequestError('The checker is at its daily limit. Try again tomorrow.', 429);
  reservedCalls += 2;
  keys.forEach((key, i) => rate.set(key, { count: counters[i].count + 1, until: counters[i].until }));
}

async function check(raw: string, req: IncomingMessage, signal: AbortSignal): Promise<CheckResult> {
  const body = CheckRequestSchema.parse(JSON.parse(raw));
  authenticate(req, raw, body.pubkey);
  prune();
  if (pending.size >= MAX_PENDING) throw new RequestError('Checker is busy. Try again later.', 503);
  const photos = await validatePhotos(body.photos);
  prune();
  if (signal.aborted) throw new RequestError('Assessment cancelled.', 408);
  reserveVisionBudget(body.pubkey, req.socket.remoteAddress ?? 'unknown');
  const observations = await analyzeViews(photos, {
    baseUrl: AI_BASE_URL, model: AI_MODEL, reviewModel: process.env.CHECKER_REVIEW_MODEL || AI_MODEL,
    key: process.env.CHECKER_AI_KEY ?? '', structured: process.env.CHECKER_STRUCTURED_OUTPUT === 'true', maxTokens: MAX_TOKENS,
  }, signal).catch(() => { throw new RequestError('Image assessment was unavailable or invalid. No clearance was issued. Try again.', 502); });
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
  if (!listingMatchesCheck(body.event, p, now)) throw new RequestError('Listing or photo hashes do not match the assessed package.', 403);
  const seconds = Math.floor(now / 1000);
  const validTo = Math.min(expiryEnd(p.listing.expiry)!, seconds + 86400);
  const attestation = finalizeEvent({
    kind: 31871, created_at: seconds, content: p.summary,
    tags: [
      ['d', `${CHECKER_PUBKEY}:medex-approval:${body.event.tags.find((t) => t[0] === 'd')![1]}`],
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
  if (req.method !== 'POST' || !['/check', '/attest'].includes(req.url ?? '')) return send(res, 404, { error: 'Not found.' });
  prune();
  // Do not trust client-controlled X-Forwarded-For. A reverse proxy must additionally enforce per-client limits.
  const ip = `requests-ip:${req.socket.remoteAddress ?? 'unknown'}`;
  const counter = rate.get(ip) ?? { count: 0, until: Date.now() + 60_000 };
  if (rate.size >= 2000 && !rate.has(ip)) return send(res, 503, { error: 'Checker is busy.' });
  rate.set(ip, counter);
  if (++counter.count > RATE) { res.setHeader('retry-after', '60'); return send(res, 429, { error: 'Too many requests. Wait a minute.' }); }
  if (active >= CONCURRENCY) { res.setHeader('retry-after', '10'); return send(res, 503, { error: 'Checker is busy. Try again shortly.' }); }
  active++;
  const controller = new AbortController();
  const disconnect = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', disconnect);
  try {
    const raw = await readBody(req, req.url === '/check' ? MAX_BODY : 64 * 1024);
    const body = req.url === '/check' ? await check(raw, req, controller.signal) : attest(raw, req);
    send(res, 200, body);
  } catch (error) {
    const status = error instanceof RequestError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    // Never log photos, extracted label text, keys, donor identities or upstream provider bodies.
    if (status === 500) console.error('Checker internal error.');
    send(res, status, { error: error instanceof RequestError ? error.message : status === 400 ? 'Malformed request. Check the photos and required fields.' : 'Checker failed. No clearance was issued.' });
  } finally { active--; res.off('close', disconnect); }
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.listen(PORT, HOST, () => {
  console.log(`Remedy photo checker listening on ${HOST}:${PORT}`);
  console.log(`Checker pubkey (VITE_REMEDY_CHECKER_PUBKEYS): ${CHECKER_PUBKEY}`);
});
