/**
 * Archive and mute for Messages. Kept on this device only (localStorage), never
 * published: nobody, not even a relay, learns whom you muted.
 *
 * - Archive hides one conversation until that person writes again.
 * - Mute hides everything from one sender key: their conversations stay hidden
 *   when they write again, and their listings leave Browse. People who write
 *   from a one-time key can come back with a new key; for spam or scams, report
 *   the offer too, so verifiers see it.
 */
import type { Conversation } from './messages';

export interface InboxPrefs {
  /** conversation key → `lastAt` of the conversation when it was archived (seconds). */
  archived: Record<string, number>;
  /** peer pubkey → when it was muted (seconds). */
  muted: Record<string, number>;
}

export const EMPTY_PREFS: InboxPrefs = { archived: {}, muted: {} };

const HEX = /^[0-9a-f]{64}$/;

/** Read stored prefs defensively: anything malformed is dropped, never thrown. */
export function parsePrefs(raw: string | null): InboxPrefs {
  if (!raw) return EMPTY_PREFS;
  try {
    const v = JSON.parse(raw) as Partial<InboxPrefs>;
    const numbers = (o: unknown, keyOk: (k: string) => boolean) =>
      Object.fromEntries(
        Object.entries(o && typeof o === 'object' ? (o as Record<string, unknown>) : {})
          .filter(([k, n]) => keyOk(k) && typeof n === 'number' && Number.isFinite(n)),
      ) as Record<string, number>;
    return { archived: numbers(v.archived, (k) => k.length <= 300), muted: numbers(v.muted, (k) => HEX.test(k)) };
  } catch {
    return EMPTY_PREFS;
  }
}

export const isMuted = (prefs: InboxPrefs, pubkey: string | undefined) => !!pubkey && pubkey in prefs.muted;

/** Archived, and nothing newer has arrived since. */
export const isArchived = (prefs: InboxPrefs, c: Pick<Conversation, 'key' | 'lastAt'>) =>
  c.key in prefs.archived && prefs.archived[c.key] >= c.lastAt;

export function sortInbox<C extends Pick<Conversation, 'key' | 'lastAt' | 'peer'>>(conversations: C[], prefs: InboxPrefs) {
  const out = { active: [] as C[], archived: [] as C[], muted: [] as C[] };
  for (const c of conversations) {
    if (isMuted(prefs, c.peer)) out.muted.push(c);
    else if (isArchived(prefs, c)) out.archived.push(c);
    else out.active.push(c);
  }
  return out;
}

const now = () => Math.floor(Date.now() / 1000);

export const archive = (p: InboxPrefs, c: Pick<Conversation, 'key' | 'lastAt'>): InboxPrefs =>
  ({ ...p, archived: { ...p.archived, [c.key]: Math.max(c.lastAt, now()) } });

export const unarchive = (p: InboxPrefs, key: string): InboxPrefs => {
  const { [key]: _, ...archived } = p.archived;
  return { ...p, archived };
};

export const mute = (p: InboxPrefs, pubkey: string): InboxPrefs =>
  (HEX.test(pubkey) ? { ...p, muted: { ...p.muted, [pubkey]: now() } } : p);

export const unmute = (p: InboxPrefs, pubkey: string): InboxPrefs => {
  const { [pubkey]: _, ...muted } = p.muted;
  return { ...p, muted };
};
