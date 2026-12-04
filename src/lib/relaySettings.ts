import type { RelayMetadata } from '@/contexts/AppContext';
import { REMEDY_RELAYS, withRemedyRelays } from '@/lib/remedy/feed';

/**
 * Which relays the app reads from and writes to (Settings → Advanced).
 *
 * The user's own list (`relayMetadata`, kept in localStorage and synced from
 * their NIP-65 event) is combined with Remedy's relays unless they untick
 * "Also use Remedy's relays" (`useAppRelays`). Then exactly their list is used.
 * Remedy's offers, needs, approvals and the report queue live on Remedy's
 * relays, so the Advanced panel warns when the effective list has none of them.
 */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** A relay URL as typed ("relay.example.com", "wss://Relay.Example.com/") → normalised wss URL, or null if it isn't one. */
export function normalizeRelayUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `wss://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  // wss only; plain ws only for a relay on this machine (development).
  if (url.protocol !== 'wss:' && !(url.protocol === 'ws:' && LOCAL_HOSTS.has(url.hostname))) return null;
  if (url.username || url.password || url.search || url.hash || (!url.hostname.includes('.') && !LOCAL_HOSTS.has(url.hostname))) return null;
  return url.href;
}

/** A Blossom server URL → normalised https URL (http only for this machine), or null. */
export function normalizeBlossomUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) return null;
  if (url.username || url.password || url.search || url.hash || (!url.hostname.includes('.') && !LOCAL_HOSTS.has(url.hostname))) return null;
  return url.href;
}

const key = (url: string) => url.trim().replace(/\/+$/, '').toLowerCase();

/** Same relay or server, ignoring case and trailing slashes. */
export const sameUrl = (a: string, b: string) => key(a) === key(b);

/**
 * The relays the pool uses. With `useAppRelays`: Remedy's plus the user's.
 * Without: exactly the user's (read or write ones). If that leaves none, Remedy's,
 * so the app never goes silent; the panel never lets the list get there anyway.
 */
export function effectiveRelays(meta: RelayMetadata, useAppRelays: boolean, mode: 'read' | 'write'): string[] {
  const mine = meta.relays.filter((r) => (mode === 'read' ? r.read : r.write)).map((r) => r.url);
  if (useAppRelays) return withRemedyRelays(mine);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of mine) {
    if (seen.has(key(u))) continue;
    seen.add(key(u));
    out.push(u);
  }
  return out.length > 0 ? out : [...REMEDY_RELAYS];
}

/** True when the app reads from none of Remedy's relays: the user won't see listings, approvals or reports. */
export function lacksRemedyRelays(meta: RelayMetadata, useAppRelays: boolean): boolean {
  const reads = effectiveRelays(meta, useAppRelays, 'read');
  return !reads.some((u) => REMEDY_RELAYS.some((r) => sameUrl(r, u)));
}

/**
 * Where an anonymous report goes: Remedy's relays (the pharmacists' review queue),
 * unless the user chose to stop using them; then their own write relays.
 */
export function reportRelays(meta: RelayMetadata, useAppRelays: boolean): string[] {
  return useAppRelays ? [...REMEDY_RELAYS] : effectiveRelays(meta, false, 'write');
}

/** NIP-65 `r` tags for the user's list (no marker = read and write). */
export function relayListTags(meta: RelayMetadata): string[][] {
  return meta.relays
    .filter((r) => r.read || r.write)
    .map((r) => (r.read && r.write ? ['r', r.url] : ['r', r.url, r.read ? 'read' : 'write']));
}

/** BUD-03 (kind 10063) `server` tags, in order (first = preferred). */
export const blossomListTags = (servers: string[]): string[][] => servers.map((s) => ['server', s]);

/** Entries in the published list that publishing the local one would drop. */
export function droppedEntries(published: string[], local: string[]): string[] {
  return published.filter((p) => !local.some((l) => sameUrl(l, p)));
}
