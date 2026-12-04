import { describe, expect, it } from 'vitest';

import { archive, EMPTY_PREFS, isArchived, mute, parsePrefs, sortInbox, unarchive, unmute } from './inboxPrefs';

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const conv = (key: string, peer: string, lastAt: number) => ({ key, peer, lastAt });

describe('inbox prefs', () => {
  it('archives until the person writes again', () => {
    const c = conv('me|a|x', A, 100);
    const p = archive(EMPTY_PREFS, c);
    expect(isArchived(p, c)).toBe(true);
    expect(isArchived(p, { ...c, lastAt: p.archived[c.key] + 1 })).toBe(false);
    expect(isArchived(unarchive(p, c.key), c)).toBe(false);
  });

  it('mutes a sender in every conversation, even after new messages', () => {
    const p = mute(EMPTY_PREFS, A);
    const sorted = sortInbox([conv('1', A, 10), conv('2', A, 9_999_999_999), conv('3', B, 10)], p);
    expect(sorted.muted.map((c) => c.key)).toEqual(['1', '2']);
    expect(sorted.active.map((c) => c.key)).toEqual(['3']);
    expect(sortInbox([conv('1', A, 10)], unmute(p, A)).active).toHaveLength(1);
  });

  it('mute wins over archive; bad pubkeys are ignored', () => {
    const c = conv('1', A, 10);
    expect(sortInbox([c], mute(archive(EMPTY_PREFS, c), A)).muted).toHaveLength(1);
    expect(mute(EMPTY_PREFS, 'not-a-key')).toEqual(EMPTY_PREFS);
  });

  it('reads stored prefs defensively', () => {
    expect(parsePrefs(null)).toEqual(EMPTY_PREFS);
    expect(parsePrefs('{oops')).toEqual(EMPTY_PREFS);
    expect(parsePrefs(JSON.stringify({ archived: { k: 5, bad: 'x' }, muted: { [A]: 1, nothex: 2 } })))
      .toEqual({ archived: { k: 5 }, muted: { [A]: 1 } });
  });
});
