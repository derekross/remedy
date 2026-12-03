import { NSecSigner } from '@nostrify/nostrify';
import type { NostrEvent, NostrSigner } from '@nostrify/nostrify';
import { generateSecretKey, getEventHash, verifyEvent } from 'nostr-tools';

/**
 * NIP-17 private messages, sealed (NIP-59 kind 13) and gift-wrapped (kind 1059).
 * Works with any NostrSigner: the user's account (NIP-07 / bunker) or a
 * one-time key held on this device.
 */

export const KIND_DM = 14;
export const KIND_SEAL = 13;
export const KIND_GIFT_WRAP = 1059;

/** An unsigned kind 14 message. `id` is the hash of its contents. */
export interface Rumor {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
}

const now = () => Math.floor(Date.now() / 1000);
/** NIP-59: seal and wrap timestamps are randomized up to two days in the past. */
const randomPast = () => now() - Math.floor(Math.random() * 2 * 24 * 60 * 60);

export async function createRumor(sender: NostrSigner, recipient: string, content: string, tags: string[][]): Promise<Rumor> {
  const pubkey = await sender.getPublicKey();
  const base = { pubkey, created_at: now(), kind: KIND_DM, tags: [['p', recipient], ...tags], content };
  return { ...base, id: getEventHash(base) };
}

/** Seal the rumor for one recipient and wrap it with a fresh ephemeral key. */
export async function wrapRumor(sender: NostrSigner, rumor: Rumor, recipient: string): Promise<NostrEvent> {
  if (!sender.nip44) throw new Error('This signer cannot encrypt (NIP-44). Please update your signer.');
  const seal = await sender.signEvent({
    kind: KIND_SEAL,
    content: await sender.nip44.encrypt(recipient, JSON.stringify(rumor)),
    tags: [],
    created_at: randomPast(),
  });
  const ephemeral = new NSecSigner(generateSecretKey());
  return ephemeral.signEvent({
    kind: KIND_GIFT_WRAP,
    content: await ephemeral.nip44.encrypt(recipient, JSON.stringify(seal)),
    tags: [['p', recipient]],
    created_at: randomPast(),
  });
}

function isRumor(value: unknown): value is Rumor {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.pubkey === 'string' &&
    typeof r.created_at === 'number' &&
    r.kind === KIND_DM &&
    typeof r.content === 'string' &&
    Array.isArray(r.tags) &&
    r.tags.every((t) => Array.isArray(t) && t.every((v) => typeof v === 'string'))
  );
}

/**
 * Open a gift wrap addressed to `recipient`. Returns undefined for anything that
 * fails to decrypt or verify, including a rumor whose author isn't the sealer
 * (that would let anyone impersonate a sender).
 */
export async function unwrapGift(recipient: NostrSigner, wrap: NostrEvent): Promise<Rumor | undefined> {
  if (wrap.kind !== KIND_GIFT_WRAP || !recipient.nip44) return undefined;
  try {
    const seal = JSON.parse(await recipient.nip44.decrypt(wrap.pubkey, wrap.content)) as NostrEvent;
    if (seal.kind !== KIND_SEAL || !verifyEvent(seal)) return undefined;
    const rumor: unknown = JSON.parse(await recipient.nip44.decrypt(seal.pubkey, seal.content));
    if (!isRumor(rumor) || rumor.pubkey !== seal.pubkey) return undefined;
    const { pubkey, created_at, kind, tags, content } = rumor;
    if (getEventHash({ pubkey, created_at, kind, tags, content }) !== rumor.id) return undefined;
    return rumor;
  } catch {
    return undefined;
  }
}
