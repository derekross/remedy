import { describe, expect, it } from 'vitest';

import { REMEDY_RELAYS } from '@/lib/remedy/feed';
import {
  blossomListTags,
  droppedEntries,
  effectiveRelays,
  lacksRemedyRelays,
  normalizeBlossomUrl,
  normalizeRelayUrl,
  relayListTags,
  reportRelays,
} from './relaySettings';

const meta = (relays: { url: string; read: boolean; write: boolean }[]) => ({ relays, updatedAt: 1 });
const MINE = meta([
  { url: 'wss://my.relay.example/', read: true, write: true },
  { url: 'wss://read.only.example/', read: true, write: false },
]);

describe('normalizeRelayUrl', () => {
  it('accepts wss, adds the scheme, lowercases the host', () => {
    expect(normalizeRelayUrl('wss://Relay.Example.com')).toBe('wss://relay.example.com/');
    expect(normalizeRelayUrl('  relay.example.com/inbox ')).toBe('wss://relay.example.com/inbox');
  });
  it('allows plain ws only on this machine', () => {
    expect(normalizeRelayUrl('ws://localhost:7777')).toBe('ws://localhost:7777/');
    expect(normalizeRelayUrl('ws://relay.example.com')).toBeNull();
  });
  it('rejects other schemes, credentials, queries and bare words', () => {
    for (const bad of ['https://relay.example.com', 'wss://u:p@relay.example.com', 'wss://relay.example.com/?x=1', 'relay', '', 'javascript:alert(1)']) {
      expect(normalizeRelayUrl(bad)).toBeNull();
    }
  });
});

describe('normalizeBlossomUrl', () => {
  it('accepts https (http only locally)', () => {
    expect(normalizeBlossomUrl('Blossom.Example.com')).toBe('https://blossom.example.com/');
    expect(normalizeBlossomUrl('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000/');
    expect(normalizeBlossomUrl('http://blossom.example.com')).toBeNull();
    expect(normalizeBlossomUrl('wss://blossom.example.com')).toBeNull();
  });
});

describe('effectiveRelays', () => {
  it('default: Remedy relays plus the user’s', () => {
    const read = effectiveRelays(MINE, true, 'read');
    for (const r of REMEDY_RELAYS) expect(read).toContain(r);
    expect(read).toContain('wss://my.relay.example/');
    expect(read).toContain('wss://read.only.example/');
    expect(effectiveRelays(MINE, true, 'write')).not.toContain('wss://read.only.example/');
  });
  it('Remedy relays off: exactly the user’s list, per direction', () => {
    expect(effectiveRelays(MINE, false, 'read')).toEqual(['wss://my.relay.example/', 'wss://read.only.example/']);
    expect(effectiveRelays(MINE, false, 'write')).toEqual(['wss://my.relay.example/']);
  });
  it('dedupes by URL ignoring case and trailing slash', () => {
    const dup = meta([{ url: 'wss://a.example/', read: true, write: true }, { url: 'WSS://A.EXAMPLE', read: true, write: true }]);
    expect(effectiveRelays(dup, false, 'read')).toEqual(['wss://a.example/']);
  });
  it('never returns nothing: an empty list falls back to Remedy’s', () => {
    expect(effectiveRelays(meta([]), false, 'read')).toEqual(REMEDY_RELAYS);
  });
});

describe('lacksRemedyRelays / reportRelays', () => {
  it('warns only when no Remedy relay is read', () => {
    expect(lacksRemedyRelays(MINE, true)).toBe(false);
    expect(lacksRemedyRelays(MINE, false)).toBe(true);
    expect(lacksRemedyRelays(meta([{ url: 'wss://nos.lol', read: true, write: true }]), false)).toBe(false);
  });
  it('reports go to Remedy’s review relays unless the user turned them off', () => {
    expect(reportRelays(MINE, true)).toEqual(REMEDY_RELAYS);
    expect(reportRelays(MINE, false)).toEqual(['wss://my.relay.example/']);
  });
});

describe('publishing helpers', () => {
  it('NIP-65 tags: no marker for read+write, else read or write', () => {
    expect(relayListTags(MINE)).toEqual([['r', 'wss://my.relay.example/'], ['r', 'wss://read.only.example/', 'read']]);
  });
  it('BUD-03 tags keep order', () => {
    expect(blossomListTags(['https://b/', 'https://a/'])).toEqual([['server', 'https://b/'], ['server', 'https://a/']]);
  });
  it('lists published entries that the local list would drop', () => {
    expect(droppedEntries(['wss://keep.example', 'wss://gone.example/'], ['wss://keep.example/'])).toEqual(['wss://gone.example/']);
  });
});
