/**
 * Off-Nostr contact channels (WhatsApp, Signal, Telegram).
 *
 * A contact detail is only ever sent inside an encrypted NIP-17 message to one
 * person, never in a public listing. It travels as a rumor tag
 * `["contact", <channel>, <value>]`, and the link is always rebuilt from the
 * validated value: a received string is never used as a URL directly.
 */

import type { Key } from '@/i18n';

export type ContactChannel = 'whatsapp' | 'signal' | 'telegram';

export interface ContactDetail {
  channel: ContactChannel;
  /** Phone: digits only with country code, no "+". Telegram: phone digits or username. */
  value: string;
}

/** `label` is the app's own name, shown as-is in every language; the placeholder is shown with t(). */
export const CONTACT_CHANNELS: { id: ContactChannel; label: string; placeholder: Key }[] = [
  { id: 'whatsapp', label: 'WhatsApp', placeholder: 'messages.contact.placeholderPhone' },
  { id: 'signal', label: 'Signal', placeholder: 'messages.contact.placeholderPhone' },
  { id: 'telegram', label: 'Telegram', placeholder: 'messages.contact.placeholderPhoneOrUsername' },
];

/** International number → digits with country code, or undefined if it isn't one. */
export function normalizePhone(input: string): string | undefined {
  const trimmed = input.trim();
  if (!/^(\+|00)?[\d\s().-]+$/.test(trimmed)) return undefined;
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('00')) digits = digits.slice(2);
  // E.164: at most 15 digits; require a country code, so at least 8.
  if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return undefined;
  if (!trimmed.startsWith('+') && !trimmed.startsWith('00')) return undefined;
  return digits;
}

const TELEGRAM_USERNAME = /^[A-Za-z][A-Za-z0-9_]{4,31}$/;

/** Validate user input for a channel. Returns the stored form, or undefined. */
export function parseContactInput(channel: ContactChannel, input: string): ContactDetail | undefined {
  if (channel === 'telegram') {
    const name = input.trim().replace(/^@/, '');
    if (TELEGRAM_USERNAME.test(name)) return { channel, value: name };
  }
  const phone = normalizePhone(input);
  return phone ? { channel, value: phone } : undefined;
}

/** Validate a `contact` tag from a received message. */
export function parseContactTag(tag: string[]): ContactDetail | undefined {
  const [name, channel, value] = tag;
  if (name !== 'contact' || typeof value !== 'string') return undefined;
  if (channel === 'whatsapp' || channel === 'signal') {
    return /^[1-9]\d{7,14}$/.test(value) ? { channel, value } : undefined;
  }
  if (channel === 'telegram') {
    return /^[1-9]\d{7,14}$/.test(value) || TELEGRAM_USERNAME.test(value) ? { channel, value } : undefined;
  }
  return undefined;
}

export function contactTag(detail: ContactDetail): string[] {
  return ['contact', detail.channel, detail.value];
}

/** HTTPS deep link that opens the chat in the other app. */
export function contactUrl(detail: ContactDetail, prefill?: string): string {
  const isPhone = /^\d+$/.test(detail.value);
  switch (detail.channel) {
    case 'whatsapp': {
      const url = `https://wa.me/${detail.value}`;
      return prefill ? `${url}?text=${encodeURIComponent(prefill)}` : url;
    }
    case 'signal':
      return `https://signal.me/#p/+${detail.value}`;
    case 'telegram':
      return isPhone ? `https://t.me/+${detail.value}` : `https://t.me/${detail.value}`;
  }
}

/** How the detail reads in a message, e.g. "+96170123456" or "@remedy_user". */
export function displayContact(detail: ContactDetail): string {
  return /^\d+$/.test(detail.value) ? `+${detail.value}` : `@${detail.value}`;
}

export function channelLabel(channel: ContactChannel): string {
  return CONTACT_CHANNELS.find((c) => c.id === channel)?.label ?? channel;
}
