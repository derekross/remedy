import { useNostr } from '@nostrify/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { NeedInput } from '@/lib/remedy/listings';
import { MY_NEEDS_STORAGE_KEY, newThrowawayKey, signNeed, type StoredNeed } from '@/lib/remedy/throwawayKeys';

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
