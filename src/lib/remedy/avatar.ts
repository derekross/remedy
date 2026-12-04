import type { NostrMetadata } from '@nostrify/nostrify';

/**
 * Profile photos are shown only from Remedy's own Blossom servers. Loading a
 * picture from any other host would tell that host the IP of everyone who
 * views the profile, so other URLs fall back to the identicon.
 */
export const AVATAR_HOSTS = ['blossom.ditto.pub', 'blossom.dreamith.to', 'blossom.primal.net'] as const;

export function isAllowedAvatarUrl(url: unknown, hosts: readonly string[] = AVATAR_HOSTS): url is string {
  if (typeof url !== 'string' || url.length > 2048) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && hosts.includes(u.hostname);
  } catch {
    return false;
  }
}

/**
 * The kind 0 content to publish: the existing profile with these changes.
 * Fields not mentioned are kept; a change set to undefined removes that field
 * (e.g. `{ picture: undefined }` removes the photo).
 */
export function mergeMetadata(existing: NostrMetadata | undefined, changes: Partial<NostrMetadata>): NostrMetadata {
  const out: Record<string, unknown> = { ...(existing ?? {}) };
  for (const [k, v] of Object.entries(changes)) {
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  return out as NostrMetadata;
}
