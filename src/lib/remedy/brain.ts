/**
 * The network's shared brain: medicine cards, lessons from verified pharmacists,
 * and live stock counts. "Ask the brain" answers ONLY from these sources, with
 * citations. Shared by the app (building sources, showing citations) and the
 * checker (guard, validation), so both sides apply the same rules.
 */
import type { NostrEvent } from '@nostrify/nostrify';

import { APP_TAG, INGREDIENT_NAMESPACE, KIND_APP_DATA } from './protocol.ts';
import type { Listing } from './listings';
import type { MedicineCard } from './medicineCards';

export type BrainLang = 'en' | 'ar' | 'fr';

export const LESSON_TAG = 'medex-lesson';
export const LESSON_D_PREFIX = 'medex:lesson:';

export const LIMITS = {
  question: 500,
  sources: 40,
  sourceId: 80,
  sourceTitle: 120,
  sourceText: 800,
  lessonTitle: 100,
  lessonText: 1000,
} as const;

export interface BrainSource {
  /**
   * `card:<ingredient>`, `lesson:<pubkey8>:<id>` or `stock:<ingredient>` (sent by the app), or
   * `brain:<n>` (a section of Marcel's Finite brain) and `registry:<BRAND>` (Lebanon's MoPH
   * lists), which only the checker adds: the app can't send those types (validateAsk). Cited as [id].
   */
  id: string;
  type: 'card' | 'lesson' | 'stock' | 'brain' | 'registry';
  title: string;
  text: string;
}

// ---------- lessons (kind 30078, d = medex:lesson:<id>) ----------

export interface Lesson {
  id: string;
  /** `30078:<pubkey>:medex:lesson:<id>` */
  address: string;
  pubkey: string;
  title: string;
  ingredient?: string;
  text: string;
  createdAt: number;
}

export function lessonTags(input: { id: string; title: string; ingredient?: string }): string[][] {
  return [
    ['d', `${LESSON_D_PREFIX}${input.id}`],
    ['title', input.title.trim().slice(0, LIMITS.lessonTitle)],
    ['t', APP_TAG],
    ['t', LESSON_TAG],
    ...(input.ingredient ? [['L', INGREDIENT_NAMESPACE], ['l', input.ingredient, INGREDIENT_NAMESPACE]] : []),
    ['alt', 'Remedy pharmacist lesson'],
  ];
}

export function parseLesson(event: NostrEvent): Lesson | undefined {
  if (event.kind !== KIND_APP_DATA) return undefined;
  const d = event.tags.find(([n]) => n === 'd')?.[1] ?? '';
  if (!d.startsWith(LESSON_D_PREFIX) || !event.tags.some(([n, v]) => n === 't' && v === LESSON_TAG)) return undefined;
  const title = event.tags.find(([n]) => n === 'title')?.[1]?.trim();
  const text = event.content.trim();
  // Empty content = withdrawn lesson.
  if (!title || !text) return undefined;
  const id = d.slice(LESSON_D_PREFIX.length);
  return {
    id,
    address: `${KIND_APP_DATA}:${event.pubkey}:${d}`,
    pubkey: event.pubkey,
    title: title.slice(0, LIMITS.lessonTitle),
    ingredient: event.tags.find(([n, , ns]) => n === 'l' && ns === INGREDIENT_NAMESPACE)?.[1]?.toLowerCase(),
    text: text.slice(0, LIMITS.lessonText),
    createdAt: event.created_at,
  };
}

/** Newest version of each lesson, from trusted authors only (verified pharmacists). */
export function trustedLessons(events: NostrEvent[], trustedAuthors: Set<string>): Lesson[] {
  const latest = new Map<string, Lesson>();
  const newest = new Map<string, number>();
  for (const e of events) {
    if (!trustedAuthors.has(e.pubkey)) continue;
    const d = e.tags.find(([n]) => n === 'd')?.[1] ?? '';
    const key = `${e.pubkey}:${d}`;
    if ((newest.get(key) ?? -1) >= e.created_at) continue;
    newest.set(key, e.created_at);
    const l = parseLesson(e);
    if (l) latest.set(key, l);
    else latest.delete(key);
  }
  return [...latest.values()].sort((a, b) => b.createdAt - a.createdAt);
}

// ---------- sources ----------

export const cardSourceId = (ingredient: string) => `card:${ingredient}`;
export const lessonSourceId = (l: Pick<Lesson, 'pubkey' | 'id'>) => `lesson:${l.pubkey.slice(0, 8)}:${l.id}`.slice(0, LIMITS.sourceId);
export const stockSourceId = (ingredient: string) => `stock:${ingredient}`;

function cardSource(c: MedicineCard): BrainSource {
  return {
    id: cardSourceId(c.ingredient),
    type: 'card',
    title: `${c.nameEn} (${c.nameAr}${c.nameFr && c.nameFr !== c.nameEn ? `, ${c.nameFr}` : ''})`,
    text: [
      `Active ingredient: ${c.ingredient}.`,
      `Brands with this same active ingredient: ${c.brands.join(', ')}.`,
      `Strengths: ${c.strengths.join(', ')}. Forms: ${c.forms.join(', ')}.`,
      c.controlled ? 'Controlled medicine: not allowed on Remedy.' : '',
    ].filter(Boolean).join(' '),
  };
}

/** A listing's area as plain text for the model: letters, digits, spaces and basic punctuation, 40 chars. */
export function safeArea(area: string | undefined): string {
  const a = (area ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} ,.'’()-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
  return a || 'unknown area';
}

/** A source clipped to what /ask accepts, so no single listing can make the request invalid. */
const clipSource = (s: BrainSource): BrainSource => ({ ...s, title: s.title.slice(0, LIMITS.sourceTitle), text: s.text.slice(0, LIMITS.sourceText) });

/** Counts per area only: no people, keys or exact places ever go to the model. */
function stockSource(card: MedicineCard, offers: Listing[], needs: Listing[]): BrainSource | undefined {
  const mine = (ls: Listing[]) => ls.filter((l) => l.ingredient === card.ingredient);
  const o = mine(offers);
  const n = mine(needs);
  if (o.length === 0 && n.length === 0) return undefined;
  // Area names come from anyone's listing (needs are anonymous): plain, short, and only the
  // busiest few, so one listing can't overflow the source or slip instructions to the model.
  const byArea = (ls: Listing[]) => {
    const m = new Map<string, number>();
    for (const l of ls) {
      const a = safeArea(l.area);
      m.set(a, (m.get(a) ?? 0) + 1);
    }
    return [...m].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([a, c]) => `${a} (${c})`).join(', ');
  };
  return {
    id: stockSourceId(card.ingredient),
    type: 'stock',
    title: `${card.nameEn}: on Remedy right now`,
    text: `Offers available: ${o.length}${o.length ? `, in ${byArea(o)}` : ''}. Open requests: ${n.length}${n.length ? `, in ${byArea(n)}` : ''}.`,
  };
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** Words a card can be recognised by in a question, in any of the three languages. */
function cardTerms(c: MedicineCard): string[] {
  return [c.ingredient, c.nameEn, c.nameAr, c.nameFr ?? '', ...c.brands].filter(Boolean).map(norm);
}

/**
 * Pick the sources for a question: cards, lessons and stock for the medicines it
 * mentions (all cards when it names none), lessons whose words it shares, capped.
 */
export function buildSources(input: {
  question: string;
  cards: MedicineCard[];
  lessons: Lesson[];
  offers: Listing[];
  needs: Listing[];
}): BrainSource[] {
  const q = norm(input.question);
  const named = input.cards.filter((c) => cardTerms(c).some((t) => t.length >= 3 && q.includes(t)));
  const cards = named.length > 0 ? named : input.cards;
  const ingredients = new Set(cards.map((c) => c.ingredient));
  const words = new Set(q.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4));
  const lessonScore = (l: Lesson) =>
    (l.ingredient && ingredients.has(l.ingredient) && named.length > 0 ? 3 : 0)
    + [...words].filter((w) => norm(`${l.title} ${l.text}`).includes(w)).length;

  const lessons = input.lessons
    .map((l) => ({ l, s: lessonScore(l) }))
    .filter(({ s }) => s > 0 || input.lessons.length <= 8)
    .sort((a, b) => b.s - a.s)
    .slice(0, 12)
    .map(({ l }) => ({ id: lessonSourceId(l), type: 'lesson' as const, title: l.title, text: l.text.slice(0, LIMITS.sourceText) }));

  const stock = cards.map((c) => stockSource(c, input.offers, input.needs)).filter((s): s is BrainSource => Boolean(s));
  return [...lessons, ...cards.map(cardSource), ...stock].slice(0, LIMITS.sources).map(clipSource);
}

// ---------- safety guard (deterministic, runs before any model call) ----------

const DOSE_OR_DIAGNOSIS = [
  /\b(dose|doses|dosage|dosing|overdose|how (much|many|often)|per kg|mg\/kg|times a day|diagnos\w*|what do i have|is it safe for (my )?(baby|child|kid|pregnan))/i,
  /\b(posologie|dose|combien de (comprim\w*|fois|mg|ml)|par jour|diagnosti\w*|qu.est.ce que j.ai)/i,
  /(جرع|كم حب|كم مر|كم ملغ|كم مل|تشخيص|شو عندي|ماذا عندي|ما هو مرضي)/,
];

export function isDoseOrDiagnosisQuestion(question: string): boolean {
  return DOSE_OR_DIAGNOSIS.some((r) => r.test(question));
}

// ---------- citations ----------

const CITATION = /\[([a-z]+:[^\]\s](?:[^\]\n\r]{0,78}[^\]\s])?)\]/g;

export type AnswerPart = { kind: 'text'; text: string } | { kind: 'cite'; id: string };

/** Split an answer into text and citations, dropping citations of unknown sources. */
export function parseAnswer(answer: string, knownIds: Set<string>): AnswerPart[] {
  const parts: AnswerPart[] = [];
  let last = 0;
  for (const m of answer.matchAll(CITATION)) {
    if (m.index! > last) parts.push({ kind: 'text', text: answer.slice(last, m.index) });
    if (knownIds.has(m[1])) parts.push({ kind: 'cite', id: m[1] });
    last = m.index! + m[0].length;
  }
  if (last < answer.length) parts.push({ kind: 'text', text: answer.slice(last) });
  return parts;
}

export function citedIds(answer: string, knownIds: Set<string>): string[] {
  return [...new Set(parseAnswer(answer, knownIds).flatMap((p) => (p.kind === 'cite' ? [p.id] : [])))];
}

// ---------- validation of an /ask request (used by the checker) ----------

export interface AskRequest { question: string; lang: BrainLang; sources: BrainSource[] }

export interface BrainAnswer {
  answer: string;
  citations: string[];
  status: 'answered' | 'refused' | 'not_found';
  /** Sources the checker added (Marcel's brain, the MoPH registry), so the app can show what was cited. */
  sources?: BrainSource[];
}

/** Source ids may contain spaces ("card:insulin glargine", "stock:codeine + paracetamol"), never "]" or a line break. */
const SOURCE_ID = /^(card|lesson|stock):[^\]\s](?:[^\]\n\r]{0,73}[^\]\s])?$/;

export function validateAsk(body: unknown): AskRequest | string {
  if (!body || typeof body !== 'object') return 'Invalid request';
  const b = body as Record<string, unknown>;
  const question = typeof b.question === 'string' ? b.question.trim() : '';
  if (!question) return 'Ask a question';
  if (question.length > LIMITS.question) return `Keep the question under ${LIMITS.question} characters`;
  const lang = b.lang === 'ar' || b.lang === 'fr' ? b.lang : 'en';
  if (!Array.isArray(b.sources) || b.sources.length > LIMITS.sources) return 'Invalid sources';
  const sources: BrainSource[] = [];
  for (const s of b.sources as unknown[]) {
    const r = s as Record<string, unknown>;
    if (
      typeof r?.id !== 'string' || !SOURCE_ID.test(r.id) || r.id.length > LIMITS.sourceId
      || (r.type !== 'card' && r.type !== 'lesson' && r.type !== 'stock') || !r.id.startsWith(`${r.type}:`)
      || typeof r.title !== 'string' || r.title.length > LIMITS.sourceTitle
      || typeof r.text !== 'string' || r.text.length > LIMITS.sourceText
    ) return 'Invalid sources';
    sources.push({ id: r.id, type: r.type, title: r.title, text: r.text });
  }
  return { question, lang, sources };
}
