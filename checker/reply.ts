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
const isNoSticker = (s: string) => ABSENT.test(s) && STICKER.test(s) && !DAMAGE.test(s);

/** Words that only describe cosmetic wear. */
const WEAR = /\b(crease[sd]?|creasing|wrinkl\w*|scuff\w*|scratch\w*|dent(ed|s)?|worn|wear|crush(ed)?|bent|fold(ed)?|faded?|smudg\w*|dirty|stain\w*|price|barcode|sticker|label|pen|marker|ink|scuffing|rubbed|corner|edge)\b/i;

/**
 * Opening signs minus pure cosmetic wear. The prompt already says wear is not
 * opening; this catches a model that lists "scuffed corner" anyway. A sign that
 * mentions any tamper word ("torn corner", "seal sticker broken") is kept.
 */
export function tamperSigns(signs: string[]): string[] {
  return signs
    .map((s) => s.trim())
    // "No seal sticker / tamper band visible" is not evidence: many boxes never had one (the glued flap is the seal).
    .filter((s) => s && !isNoSticker(s))
    .filter((s) => TAMPER.test(s) || !WEAR.test(s));
}
