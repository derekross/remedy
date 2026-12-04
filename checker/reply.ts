/**
 * The JSON object in a model reply, or undefined when there is none: an empty
 * reply (a reasoning model that ran out of tokens), prose, or broken JSON.
 */
export function jsonObjectIn(text: string): Record<string, unknown> | undefined {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    const v = JSON.parse(text.slice(start, end + 1)) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Words that describe real opening or tampering. A sign with any of these is always kept. */
const TAMPER = /\b(torn|tear|tears|ripped|rip|open(ed|ing)?|lift(ed)?|cut|slit|broken|break|peel(ed)?|re-?glued|re-?sealed|re-?taped|tape|missing|empty|removed|loose|punctur\w*|push(ed)?[- ]through|tamper\w*|hole)\b/i;
/** "No seal / tamper band visible": absence of a sticker, with no damage named. */
const ABSENT = /^(there is )?(no|missing|absent|without|lacks?|lacking)\b/i;
const STICKER = /\b(seal|sticker|tamper|hologram|band)\b/i;
const DAMAGE = /\b(torn|tear|ripped|cut|slit|broken|peel(ed)?|open(ed)?|lift(ed)?|re-?glued|re-?sealed|empty|loose|punctur\w*|removed)\b/i;
const MEDICATION = /\b(medication|medicine|bottle|blister|vial|ampoule|tube|sachet|jar|inner|primary|foil|induction|cap|ring|pills?|tablets?|capsules?|contents)\b/i;
const OUTER_BOX = /\b(box|carton|cardboard|outer\s+packag(?:e|ing)|retail\s+packag(?:e|ing))\b/i;
const isNoSticker = (s: string) => ABSENT.test(s) && STICKER.test(s) && !DAMAGE.test(s) && !MEDICATION.test(s);
const isOuterBoxOnly = (s: string) => OUTER_BOX.test(s) && !MEDICATION.test(s);

/** Words that only describe cosmetic wear. */
const WEAR = /\b(crease[sd]?|creasing|wrinkl\w*|scuff\w*|scratch\w*|dent(ed|s)?|worn|wear|crush(ed)?|bent|fold(ed)?|faded?|smudg\w*|dirty|stain\w*|price|barcode|sticker|label|pen|marker|ink|scuffing|rubbed|corner|edge)\b/i;

/**
 * Medication-seal opening signs, minus outer-box-only reports and cosmetic wear.
 * The prompt already excludes both; these filters catch a model that includes them
 * anyway. A sign that also names medication or its immediate container stays fail-closed.
 */
export function tamperSigns(signs: string[]): string[] {
  return signs
    .map((s) => s.trim())
    .filter((s) => s && !isOuterBoxOnly(s))
    // A generic missing sticker is not opening evidence; an explicit missing medication seal is.
    .filter((s) => !isNoSticker(s))
    .filter((s) => TAMPER.test(s) || !WEAR.test(s));
}

/**
 * Phrases a model writes when it saw NO opening ("flap intact", "no signs of
 * tampering", "not opened"). Stripped before looking for damage words, so a
 * reassurance listed under opening_signs never rejects a box.
 */
const NEGATED_SRC = String.raw`\b(no|not|never|without|none of)\s+(\w+\s+){0,3}?(sign|signs|evidence|opened|opening|torn|tear|broken|tamper\w*|damage\w*|cut|peeled|removed|missing)\b(\s+(of|to|or)\s+\w+)*`;
const NEGATED_ALL = new RegExp(NEGATED_SRC, 'gi');
const NEGATED = new RegExp(NEGATED_SRC, 'i');
const REASSURING = /\b(intact|unopened|un-opened|undamaged|sealed|still (glued|closed|sealed)|glued shut|shut|closed|none|n\/a)\b/i;
/** "Opening flap" is the flap's name, not evidence it was opened. */
const FLAP_NAME = /\bopening (flap|end|tab|side|edge|strip)\b/gi;

/**
 * Damage to the carton's body (corners, edges, sides, surface), with no word about the
 * closing flap, seal, tape or the medicine itself: boxes carried in a bag get torn or
 * crushed corners without ever being opened. That is wear, not opening.
 */
const BODY = /\b(corners?|edges?|sides?|surface|panel|back|front|bottom|top of the box|cardboard|outer box|packaging)\b/i;
const OPENING_PART = /\b(flap|seal|tab|tape|lid|cap|blister|pocket|foil|bottle|pills?|tablets?|capsules?|contents|tuck|closure|perforat\w*|glue\w*|re-?glued)\b/i;
const isBodyWear = (s: string) => BODY.test(s) && !OPENING_PART.test(s);

/** Signs that still claim real damage once reassurances ("not opened", "seal intact") are removed. */
export function realOpeningSigns(signs: string[]): string[] {
  return tamperSigns(signs).filter((s) => !isBodyWear(s)).filter((s) => {
    const rest = s.replace(FLAP_NAME, 'flap').replace(NEGATED_ALL, ' ');
    if (TAMPER.test(rest)) return true;
    return !REASSURING.test(s) && rest.trim() !== '' && !NEGATED.test(s);
  });
}

export type SealState = 'intact' | 'opened' | 'cannot_tell';
export type ContentsState = 'untouched' | 'used' | 'cannot_tell';

const oneOf = <T extends string>(v: unknown, values: readonly T[]): T | undefined =>
  (typeof v === 'string' && (values as readonly string[]).includes(v.trim().toLowerCase()) ? v.trim().toLowerCase() as T : undefined);

/** The model's seal/contents answer; the older boolean `sealed`/`unused` keys still count. */
export function readCondition(raw: Record<string, unknown>): { seal: SealState; contents: ContentsState } {
  const seal = oneOf(raw.seal, ['intact', 'opened', 'cannot_tell'] as const)
    ?? (raw.sealed === true ? 'intact' : 'cannot_tell');
  const contents = oneOf(raw.contents, ['untouched', 'used', 'cannot_tell'] as const)
    ?? (raw.unused === true ? 'untouched' : 'cannot_tell');
  return { seal, contents };
}

/**
 * Remedy's medication-seal rule. Genuine opening or usage evidence rejects;
 * unclear supplied views cannot establish an intact seal. A sealed container
 * hides its contents, so `cannot_tell` contents is fine. Returns the reason,
 * or null when the medication seal passes.
 */
export function packagingProblem(
  c: { seal: SealState; contents: ContentsState; openingSigns: string[] },
): string | null {
  if (c.openingSigns.length > 0) return `The medication seal looks opened or tampered with: ${c.openingSigns.join(', ')}.`;
  if (c.seal === 'opened') return 'The medication looks opened. Only medication with an intact regular or foil seal can be shared.';
  if (c.contents === 'used') return 'Some of this medication looks used. Only full, unused medication can be shared.';
  if (c.seal === 'cannot_tell') {
    return 'Add or retake a photo showing the medication’s regular or foil seal in good light. The optional misc photo can support the required view.';
  }
  return null;
}
