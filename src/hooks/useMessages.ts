import { useMemo } from 'react';
import { NSecSigner } from '@nostrify/nostrify';
import type { NostrEvent, NostrSigner } from '@nostrify/nostrify';
import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUser } from '@/hooks/useCurrentUser';
import { addContactKey, useContactKeys } from '@/hooks/useContactKeys';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { contactTag, type ContactDetail } from '@/lib/remedy/contactLinks';
import { createRumor, KIND_GIFT_WRAP, unwrapGift, wrapRumor, type Rumor } from '@/lib/remedy/giftWrap';
import { groupConversations, newContactKey, toMessage, type Message } from '@/lib/remedy/messages';

export type IdentityKind = 'account' | 'need' | 'contact';

export interface Identity {
  pubkey: string;
  signer: NostrSigner;
  kind: IdentityKind;
  /** For need keys: the listing's `d`. */
  needD?: string;
}

const fromHex = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) ?? [], (b) => parseInt(b, 16));

/** Decrypted wraps, kept for the session so refetches don't decrypt (or prompt a signer) again. */
const unwrapCache = new Map<string, Rumor | null>();

/** Every identity on this device that can receive messages: the account, need keys and contact keys. */
export function useIdentities() {
  const { user } = useCurrentUser();
  const { needs } = useMyNeeds();
  const contactKeys = useContactKeys();

  const identities = useMemo<Identity[]>(() => {
    const list: Identity[] = [];
    if (user) list.push({ pubkey: user.pubkey, signer: user.signer, kind: 'account' });
    for (const n of needs) list.push({ pubkey: n.pubkey, signer: new NSecSigner(fromHex(n.sk)), kind: 'need', needD: n.d });
    for (const k of contactKeys) list.push({ pubkey: k.pubkey, signer: new NSecSigner(fromHex(k.sk)), kind: 'contact' });
    return list;
  }, [user, needs, contactKeys]);

  return identities;
}

/** All conversations across this device's identities, refreshed every 10 s. */
export function useConversations() {
  const { nostr } = useNostr();
  const identities = useIdentities();
  const pubkeys = identities.map((i) => i.pubkey);

  return useQuery({
    queryKey: ['remedy', 'messages', pubkeys],
    enabled: identities.length > 0,
    queryFn: async (c) => {
      const signal = AbortSignal.any([c.signal, AbortSignal.timeout(8000)]);
      const wraps = await nostr.query([{ kinds: [KIND_GIFT_WRAP], '#p': pubkeys, limit: 1000 }], { signal });
      const messages: Message[] = [];
      for (const wrap of wraps) {
        const p = wrap.tags.find(([n]) => n === 'p')?.[1];
        const identity = identities.find((i) => i.pubkey === p);
        if (!identity) continue;
        const cacheKey = `${identity.pubkey}:${wrap.id}`;
        let rumor = unwrapCache.get(cacheKey);
        if (rumor === undefined) {
          rumor = (await unwrapGift(identity.signer, wrap)) ?? null;
          unwrapCache.set(cacheKey, rumor);
        }
        const message = rumor && toMessage(identity.pubkey, rumor);
        if (message) messages.push(message);
      }
      return groupConversations(messages);
    },
    refetchInterval: 10000,
  });
}

export interface SendInput {
  /** Identity to send from. Omit to start a new conversation with a one-time key. */
  from?: Identity;
  /** Use the logged-in account for a new conversation (helpers answering a need). */
  useAccount?: boolean;
  peer: string;
  coordinate: string;
  subject: string;
  text: string;
  contact?: ContactDetail;
}

/** Send a NIP-17 message to the peer, plus a copy to ourselves so it shows in our thread. */
export function useSendMessage() {
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();

  return useMutation({
    mutationFn: async (input: SendInput): Promise<string> => {
      let signer: NostrSigner;
      if (input.from) {
        signer = input.from.signer;
      } else if (input.useAccount && user) {
        signer = user.signer;
      } else {
        const key = newContactKey(input.coordinate);
        // Save before publishing so the key (and the replies it receives) is never lost.
        addContactKey(key);
        signer = new NSecSigner(fromHex(key.sk));
      }

      const tags = [['a', input.coordinate], ['subject', input.subject]];
      if (input.contact) tags.push(contactTag(input.contact));
      const rumor = await createRumor(signer, input.peer, input.text, tags);

      const wraps: NostrEvent[] = [
        await wrapRumor(signer, rumor, input.peer),
        await wrapRumor(signer, rumor, rumor.pubkey),
      ];
      for (const wrap of wraps) await nostr.event(wrap, { signal: AbortSignal.timeout(8000) });
      await queryClient.invalidateQueries({ queryKey: ['remedy', 'messages'] });
      return rumor.pubkey;
    },
  });
}
