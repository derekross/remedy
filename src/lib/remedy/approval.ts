import { verifyEvent } from 'nostr-tools';
import { z } from 'zod';
import { ASSESSMENT_VERSION } from './assessment';

const SignedEventSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{64}$/), pubkey: z.string().regex(/^[0-9a-f]{64}$/), sig: z.string().regex(/^[0-9a-f]{128}$/),
  kind: z.number().int(), created_at: z.number().int(), content: z.string(), tags: z.array(z.array(z.string())),
});

export function verifiedPhotoAttestation(value: unknown, trustedKeys: string[], now = Math.floor(Date.now() / 1000)) {
  const result = SignedEventSchema.safeParse(value);
  if (!result.success) return;
  const event = result.data;
  const get = (name: string) => {
    const tags = event.tags.filter((t) => t[0] === name);
    return tags.length === 1 && tags[0].length === 2 ? tags[0][1] : undefined;
  };
  const validTo = Number(get('valid_to'));
  if (!trustedKeys.includes(event.pubkey) || event.kind !== 31871 || !verifyEvent(event)
    || event.created_at > now + 60 || !get('d') || !/^[0-9a-f]{64}$/.test(get('e') ?? '') || !/^[0-9a-f]{64}$/.test(get('p') ?? '')
    || get('assessment') !== ASSESSMENT_VERSION || get('review') !== 'pharmacist_required'
    || get('t') !== 'medex' || !Number.isSafeInteger(validTo) || validTo < event.created_at
    || validTo > event.created_at + 86400 || get('expiration') !== String(validTo)) return;
  const owner = get('p')!;
  const replacement = get('d')!;
  const prefix = `${event.pubkey}:medex-approval:${owner}:`;
  if (!replacement.startsWith(prefix)) return;
  const listingId = replacement.slice(prefix.length);
  if (!/^[0-9a-f-]{36}$/.test(listingId)) return;
  return { event, eventId: get('e')!, owner, key: `${event.pubkey}:${owner}:${listingId}`, valid: get('s') === 'valid' && validTo >= now };
}
