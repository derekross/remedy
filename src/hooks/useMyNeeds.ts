import { useNostr } from '@nostrify/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { NeedInput } from '@/lib/remedy/listings';
import { MY_NEEDS_STORAGE_KEY, newThrowawayKey, signNeed, type StoredNeed } from '@/lib/remedy/throwawayKeys';

/** How long a just-posted request counts as "the same one" if it is posted again. */
export const REPOST_WINDOW_S = 30 * 60;

/**
 * An active request this device posted recently for the same medicine and area.
 * Posting it again (a second tap, or "try again" after a relay timeout) republishes
 * that request with its own key and d-tag, which relays replace, instead of a
 * second request under a new one-time key.
 */
export function sameRecentNeed(needs: readonly StoredNeed[], input: Omit<NeedInput, 'd' | 'status'>, now: number): StoredNeed | undefined {
  return needs.find((n) =>
    n.status === 'active' && now - n.createdAt < REPOST_WINDOW_S &&
    n.ingredient === input.ingredient && (n.brand ?? '') === (input.brand ?? '') &&
    (n.strength ?? '') === (input.strength ?? '') && (n.form ?? '') === (input.form ?? '') && n.area === input.area);
}

/** The needs this device posted, with their one-time keys. */
export function useMyNeeds() {
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  const [needs, setNeeds] = useLocalStorage<StoredNeed[]>(MY_NEEDS_STORAGE_KEY, []);

  const publish = async (need: StoredNeed) => {
    const event = signNeed(need);
    await nostr.event(event, { signal: AbortSignal.timeout(8000) });
    // Also refreshes any open conversation showing this listing.
    await queryClient.invalidateQueries({ queryKey: ['remedy'] });
    return event;
  };

  const postNeed = useMutation({
    mutationFn: async (input: Omit<NeedInput, 'd' | 'status'>) => {
      const again = sameRecentNeed(needs, input, Math.floor(Date.now() / 1000));
      if (again) {
        await publish(again);
        return again;
      }
      const { sk, pubkey } = newThrowawayKey();
      const need: StoredNeed = { ...input, d: crypto.randomUUID(), status: 'active', sk, pubkey, createdAt: Math.floor(Date.now() / 1000) };
      // Save the key before publishing so it is never lost if the relay call fails.
      setNeeds((prev) => [need, ...prev]);
      await publish(need);
      return need;
    },
  });

  const closeNeed = useMutation({
    mutationFn: async (d: string) => {
      const need = needs.find((n) => n.d === d);
      if (!need) throw new Error('Need not found on this device');
      const closed: StoredNeed = { ...need, status: 'sold' };
      await publish(closed);
      setNeeds((prev) => prev.map((n) => (n.d === d ? closed : n)));
    },
  });

  return { needs, postNeed, closeNeed };
}
