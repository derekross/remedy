/**
 * Remedy AI checker service.
 *
 * Receives two photos of a medicine package (front + seal), asks a vision model
 * (any OpenAI-compatible endpoint; local Ollama by default) what it sees, applies
 * Remedy's approval rule, and on approval signs an Attestation (kind 31871) with
 * the checker's own key. The key never leaves this service, so approvals can't
 * be forged. Photos are processed in memory and never stored.
 *
 * Run:  node checker/server.ts
 * Env:  CHECKER_PORT (8787), CHECKER_AI_BASE_URL (http://localhost:11434/v1),
 *       CHECKER_AI_MODEL (gemma3:12b), CHECKER_AI_KEY (optional),
 *       CHECKER_ALLOWED_ORIGINS (comma-separated, default *),
 *       CHECKER_MIN_CONFIDENCE (0.7), CHECKER_NSEC (else a key is created in checker/.checker-key)
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { finalizeEvent, generateSecretKey, getPublicKey, nip19, verifyEvent, type Event } from 'nostr-tools';

import { SEED_CARDS, type MedicineCard } from '../src/lib/remedy/medicineCards.ts';

const PORT = Number(process.env.CHECKER_PORT ?? 8787);
const AI_BASE_URL = (process.env.CHECKER_AI_BASE_URL ?? 'http://localhost:11434/v1').replace(/\/$/, '');
const AI_MODEL = process.env.CHECKER_AI_MODEL ?? 'gemma3:12b';
const AI_KEY = process.env.CHECKER_AI_KEY ?? '';
const MIN_CONFIDENCE = Number(process.env.CHECKER_MIN_CONFIDENCE ?? 0.7);
const ALLOWED_ORIGINS = (process.env.CHECKER_ALLOWED_ORIGINS ?? '*').split(',').map((s) => s.trim());
const MAX_BODY = 20 * 1024 * 1024;
const PENDING_TTL_MS = 15 * 60 * 1000;

const KIND_LISTING = 30402;
const KIND_ATTESTATION = 31871;
const INGREDIENT_NAMESPACE = 'medex/ingredient';

// ---------- checker key ----------

function loadKey(): Uint8Array {
  const nsec = process.env.CHECKER_NSEC;
  if (nsec) {
    const decoded = nip19.decode(nsec);
    if (decoded.type !== 'nsec') throw new Error('CHECKER_NSEC must be an nsec');
    return decoded.data;
  }
  const file = join(dirname(fileURLToPath(import.meta.url)), '.checker-key');
  if (existsSync(file)) return nip19.decode(readFileSync(file, 'utf8').trim()).data as Uint8Array;
  const sk = generateSecretKey();
  writeFileSync(file, nip19.nsecEncode(sk) + '\n', { mode: 0o600 });
  return sk;
}

const SK = loadKey();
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
  controlled: boolean;
  sealed: boolean;
  unused: boolean;
  opening_signs: string[];
  confidence: number;
}

const PROMPT = `You check photos of medicine packages for a medicine-sharing app.
Photo 1 is the front of the package. Photo 2 shows the seal or opening flap.
Packaging may be in Arabic, French or English.

Return ONLY a JSON object with these keys:
- "readable": true if you can read the medicine name and strength
- "brand": brand name on the box, or null
- "ingredient": the active ingredient as a lowercase international nonproprietary name (e.g. "paracetamol"), or null
- "strength": e.g. "500 mg", or null
- "form": one of "tablet", "capsule", "syrup", "suspension", "inhaler", "pen", "vial", "cream", or null
- "expiry": expiry date as "YYYY-MM", or null if not visible
- "batch": batch/lot number, or null
- "controlled": true if this is a controlled or high-risk medicine (opioids, benzodiazepines, stimulants, etc.)
- "sealed": true only if the package looks factory-sealed and never opened
- "unused": true only if nothing appears to have been removed
- "opening_signs": list any signs of opening: torn or lifted flap, broken seal sticker, cut tape, opened or empty blister, loose pills, damaged packaging. Empty list if none.
- "confidence": 0 to 1, how sure you are about all of the above

Be strict: if you are not sure a package is sealed, set "sealed" to false. Never guess an expiry date.`;

async function askVisionModel(photos: string[]): Promise<VisionResult> {
  const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(AI_KEY ? { authorization: `Bearer ${AI_KEY}` } : {}) },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: PROMPT }, ...photos.map((url) => ({ type: 'image_url', image_url: { url } }))],
        },
      ],
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`Vision model error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? '';
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const raw = JSON.parse(json) as Partial<VisionResult>;
  return {
    readable: raw.readable === true,
    brand: raw.brand ?? null,
    ingredient: raw.ingredient ? String(raw.ingredient).trim().toLowerCase() : null,
    strength: raw.strength ?? null,
    form: raw.form ? String(raw.form).toLowerCase() : null,
    expiry: raw.expiry && /^\d{4}-\d{2}$/.test(raw.expiry) ? raw.expiry : null,
    batch: raw.batch ?? null,
    controlled: raw.controlled === true,
    sealed: raw.sealed === true,
    unused: raw.unused === true,
    opening_signs: Array.isArray(raw.opening_signs) ? raw.opening_signs.map(String) : [],
    confidence: typeof raw.confidence === 'number' ? raw.confidence : 0,
  };
}

// ---------- approval rule (the rule lives here, not in the model) ----------

interface Decision {
  approved: boolean;
  reason: string | null;
  card?: MedicineCard;
}

function cardFor(ingredient: string | null, brand: string | null): MedicineCard | undefined {
  // Medicine cards win over the model: map brand names to the card's ingredient.
  const byIngredient = SEED_CARDS.find((c) => c.ingredient === ingredient);
  if (byIngredient) return byIngredient;
  const b = brand?.toLowerCase();
  return b ? SEED_CARDS.find((c) => c.brands.some((x) => x.toLowerCase() === b)) : undefined;
}

function decide(v: VisionResult): Decision {
  const card = cardFor(v.ingredient, v.brand);
  const nowYm = new Date().toISOString().slice(0, 7);
  if (!v.readable) return { approved: false, reason: 'Can’t read the box clearly. Retake the photo in good light.' };
  if (v.controlled || card?.controlled) return { approved: false, reason: 'Controlled medicines can’t be shared on Remedy.' };
  if (!card) return { approved: false, reason: 'This medicine isn’t in Remedy’s pharmacist-approved list yet.' };
  if (v.opening_signs.length > 0) return { approved: false, reason: `The package looks opened: ${v.opening_signs.join(', ')}.` };
  if (!v.sealed || !v.unused) return { approved: false, reason: 'Only full, unused, sealed packages can be shared.' };
  if (!v.expiry) return { approved: false, reason: 'Can’t see the expiry date. Include it in the photo.' };
  if (v.expiry < nowYm) return { approved: false, reason: `This medicine expired (${v.expiry}).` };
  if (!v.strength) return { approved: false, reason: 'Can’t read the strength. Retake the photo.' };
  if (v.confidence < MIN_CONFIDENCE) return { approved: false, reason: 'Not sure enough about this package. Retake both photos.' };
  return { approved: true, reason: null, card };
}

// ---------- pending approvals ----------

interface Pending {
  pubkey: string;
  ingredient: string;
  strength: string;
  form: string;
  expiry: string;
  summary: string;
  expires: number;
}

const pending = new Map<string, Pending>();
setInterval(() => {
  const now = Date.now();
  for (const [id, p] of pending) if (p.expires < now) pending.delete(id);
}, 60_000).unref();

const tagValue = (e: Event, name: string) => e.tags.find(([n]) => n === name)?.[1];

/** End of the expiry month, unix seconds. */
function endOfMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return Math.floor(Date.UTC(y, m, 1) / 1000) - 1;
}

// ---------- HTTP ----------

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Photos too large'), { status: 413 });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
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
  res.setHeader('access-control-allow-headers', 'content-type');
}

async function handleCheck(body: Record<string, unknown>) {
  const pubkey = String(body.pubkey ?? '');
  const photos = Array.isArray(body.photos) ? body.photos.map(String) : [];
  if (!/^[0-9a-f]{64}$/.test(pubkey)) return [400, { error: 'pubkey must be 64-char hex' }] as const;
  if (photos.length !== 2 || !photos.every((p) => p.startsWith('data:image/'))) {
    return [400, { error: 'Send exactly two photos (front and seal) as image data URLs' }] as const;
  }

  const vision = await askVisionModel(photos);
  const decision = decide(vision);
  console.log(`[check] ${pubkey.slice(0, 8)} ${decision.approved ? 'APPROVED' : 'REJECTED'} ${vision.ingredient ?? '?'} ${vision.strength ?? ''} ${decision.reason ?? ''}`);

  if (!decision.approved || !decision.card) {
    return [200, { approved: false, reason: decision.reason, seen: vision }] as const;
  }

  const card = decision.card;
  const form = vision.form && card.forms.includes(vision.form) ? vision.form : card.forms[0];
  const checkId = randomUUID();
  const summary = `Sealed, unused, ${card.nameEn} ${vision.strength} ${form}, exp ${vision.expiry}`;
  pending.set(checkId, {
    pubkey,
    ingredient: card.ingredient,
    strength: vision.strength!,
    form,
    expiry: vision.expiry!,
    summary,
    expires: Date.now() + PENDING_TTL_MS,
  });

  return [200, {
    approved: true,
    checkId,
    listing: { ingredient: card.ingredient, nameEn: card.nameEn, nameAr: card.nameAr, strength: vision.strength, form, expiry: vision.expiry, brand: vision.brand },
    summary,
    checker: CHECKER_PUBKEY,
  }] as const;
}

async function handleAttest(body: Record<string, unknown>) {
  const checkId = String(body.checkId ?? '');
  const event = body.event as Event | undefined;
  const p = pending.get(checkId);
  if (!p) return [404, { error: 'Unknown or expired check. Scan the package again.' }] as const;
  if (!event || !verifyEvent(event)) return [400, { error: 'Invalid or unsigned event' }] as const;
  if (event.pubkey !== p.pubkey || event.kind !== KIND_LISTING) return [403, { error: 'Event does not belong to this check' }] as const;

  // The listing must say exactly what the checker approved.
  const ingredient = event.tags.find(([n, , ns]) => n === 'l' && ns === INGREDIENT_NAMESPACE)?.[1];
  const mismatch =
    ingredient !== p.ingredient ||
    tagValue(event, 'strength') !== p.strength ||
    tagValue(event, 'form') !== p.form ||
    tagValue(event, 'expiry') !== p.expiry ||
    !event.tags.some(([n, v]) => n === 't' && v === 'medex-have');
  if (mismatch) return [403, { error: 'Listing does not match what the checker approved' }] as const;

  const validTo = endOfMonth(p.expiry);
  const attestation = finalizeEvent(
    {
      kind: KIND_ATTESTATION,
      created_at: Math.floor(Date.now() / 1000),
      content: `AI check: ${p.summary}. Machine check, not a guarantee; look for a pharmacist's Batch checked.`,
      tags: [
        ['d', `${CHECKER_PUBKEY}:medex-approval:${tagValue(event, 'd')}`],
        ['e', event.id],
        ['p', event.pubkey],
        ['s', 'valid'],
        ['valid_to', String(validTo)],
        ['expiration', String(validTo)],
        ['t', 'medex'],
        ['alt', 'Remedy AI checker approval of a medicine listing'],
      ],
    },
    SK,
  );
  pending.delete(checkId);
  console.log(`[attest] ${event.id.slice(0, 8)} signed`);
  return [200, { attestation }] as const;
}

const server = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();
  try {
    if (req.method === 'GET' && req.url === '/health') {
      return send(res, 200, { ok: true, checker: CHECKER_PUBKEY, model: AI_MODEL, aiBaseUrl: AI_BASE_URL });
    }
    if (req.method === 'POST' && req.url === '/check') {
      const [status, body] = await handleCheck(await readJson(req));
      return send(res, status, body);
    }
    if (req.method === 'POST' && req.url === '/attest') {
      const [status, body] = await handleAttest(await readJson(req));
      return send(res, status, body);
    }
    send(res, 404, { error: 'Not found' });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    console.error('[error]', err);
    send(res, status, { error: status === 500 ? 'Checker failed. Try again.' : (err as Error).message });
  }
});

server.listen(PORT, () => {
  console.log(`Remedy AI checker on http://localhost:${PORT}`);
  console.log(`Model: ${AI_MODEL} at ${AI_BASE_URL}`);
  console.log(`Checker pubkey (put in VITE_REMEDY_CHECKER_PUBKEYS): ${CHECKER_PUBKEY}`);
});
