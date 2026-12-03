import { generateSecretKey, getPublicKey } from 'nostr-tools';

import { parseContactTag, type ContactDetail } from './contactLinks';
import type { Rumor } from './giftWrap';
import { KIND_LISTING } from './constants';

/**
 * A conversation is between one of this device's identities and one other
 * pubkey, about one listing (`a` tag = listing coordinate).
 */
export interface Message {
  id: string;
  /** Which of this device's identities holds the conversation. */
  me: string;
  peer: string;
  fromMe: boolean;
  createdAt: number;
  text: string;
  coordinate?: string;
  subject?: string;
  contact?: ContactDetail;
}

export interface Conversation {
  key: string;
  me: string;
  peer: string;
  coordinate?: string;
  subject?: string;
  messages: Message[];
  lastAt: number;
}

export const conversationKey = (me: string, peer: string, coordinate?: string) => `${me}|${peer}|${coordinate ?? ''}`;

const tag = (tags: string[][], name: string) => tags.find(([n]) => n === name)?.[1];

/** Turn a decrypted rumor held by identity `me` into a message, or undefined if it isn't one of ours. */
export function toMessage(me: string, rumor: Rumor): Message | undefined {
  const fromMe = rumor.pubkey === me;
  const peer = fromMe ? tag(rumor.tags, 'p') : rumor.pubkey;
  if (!peer || !/^[0-9a-f]{64}$/.test(peer)) return undefined;
  const coordinate = tag(rumor.tags, 'a');
  const contactRaw = rumor.tags.find(([n]) => n === 'contact');
  return {
    id: rumor.id,
    me,
    peer,
    fromMe,
    createdAt: rumor.created_at,
    text: rumor.content,
    coordinate: coordinate && parseCoordinate(coordinate) ? coordinate : undefined,
    subject: tag(rumor.tags, 'subject'),
    contact: contactRaw ? parseContactTag(contactRaw) : undefined,
  };
}

/** Group messages into conversations, newest conversation first, messages oldest first. */
export function groupConversations(messages: Message[]): Conversation[] {
  const byKey = new Map<string, Conversation>();
  const seen = new Set<string>();
  for (const m of messages) {
    const key = conversationKey(m.me, m.peer, m.coordinate);
    if (seen.has(`${key}|${m.id}`)) continue;
    seen.add(`${key}|${m.id}`);
    let c = byKey.get(key);
    if (!c) {
      c = { key, me: m.me, peer: m.peer, coordinate: m.coordinate, subject: m.subject, messages: [], lastAt: 0 };
      byKey.set(key, c);
    }
    c.messages.push(m);
    c.subject ??= m.subject;
    c.lastAt = Math.max(c.lastAt, m.createdAt);
  }
  for (const c of byKey.values()) c.messages.sort((a, b) => a.createdAt - b.createdAt);
  return [...byKey.values()].sort((a, b) => b.lastAt - a.lastAt);
}

export interface Coordinate {
  kind: number;
  pubkey: string;
  d: string;
}

/** Parse a Remedy listing coordinate `30402:<pubkey>:<d>`. */
export function parseCoordinate(value: string): Coordinate | undefined {
  const [kind, pubkey, ...rest] = value.split(':');
  const d = rest.join(':');
  if (Number(kind) !== KIND_LISTING || !/^[0-9a-f]{64}$/.test(pubkey ?? '') || !d) return undefined;
  return { kind: KIND_LISTING, pubkey, d };
}

/**
 * One-time keys for conversations this device starts without its account
 * (a seeker asking about an offer, or a helper who isn't logged in). Like need
 * keys, they keep a medicine request from being tied to a person.
 */
export interface StoredContactKey {
  sk: string;
  pubkey: string;
  coordinate: string;
  createdAt: number;
}

export const CONTACT_KEYS_STORAGE_KEY = 'remedy:contact-keys';

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export function newContactKey(coordinate: string): StoredContactKey {
  const sk = generateSecretKey();
  return { sk: toHex(sk), pubkey: getPublicKey(sk), coordinate, createdAt: Math.floor(Date.now() / 1000) };
}
