import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools';
import type { NostrEvent } from '@nostrify/nostrify';

import { KIND_LISTING } from './constants';
import type { NeedInput } from './listings';
import { needTags } from './listings';

/**
 * Needs are posted from a one-time key per listing, never the user's account,
 * so a public "I need insulin" can't be tied to a person. The key stays on this
 * device (localStorage) so the app can close the listing and receive replies.
 */
export interface StoredNeed extends NeedInput {
  /** Hex secret key of the one-time identity. */
  sk: string;
  pubkey: string;
  createdAt: number;
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) ?? [], (b) => parseInt(b, 16));

export const MY_NEEDS_STORAGE_KEY = 'remedy:my-needs';

export function newThrowawayKey(): { sk: string; pubkey: string } {
  const sk = generateSecretKey();
  return { sk: toHex(sk), pubkey: getPublicKey(sk) };
}

export function signNeed(need: StoredNeed): NostrEvent {
  const sk = fromHex(need.sk);
  return finalizeEvent(
    { kind: KIND_LISTING, content: '', tags: needTags(need), created_at: Math.floor(Date.now() / 1000) },
    sk,
  );
}
