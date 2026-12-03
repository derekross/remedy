import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { APP_TAG, KIND_APP_DATA } from '@/lib/remedy/constants';
import { parseRootsList, TRUST_ROOTS_D } from '@/lib/remedy/trust';

export interface MyRootsList {
  roots: string[];
  isPrivate: boolean;
}

/**
 * The logged-in user's own choice of whom to trust (NostrHub "experts" pattern):
 * kind 30078, d = medex:trust-roots. Public as `p` tags, or private as a NIP-44
 * JSON array encrypted to themselves, so nobody can see whom they trust.
 */
export function useMyTrustRoots() {
  const { nostr } = useNostr();
  const { user } = useCurrentUser();
  return useQuery({
    queryKey: ['remedy', 'my-trust-roots', user?.pubkey],
    enabled: Boolean(user),
    queryFn: async (c): Promise<MyRootsList | null> => {
      if (!user) return null;
      const [event] = await nostr.query([{ kinds: [KIND_APP_DATA], authors: [user.pubkey], '#d': [TRUST_ROOTS_D], limit: 1 }], {
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]),
      });
      if (!event) return null;
      let decrypted: string | undefined;
      if (event.content && user.signer.nip44) {
        decrypted = await user.signer.nip44.decrypt(user.pubkey, event.content).catch(() => undefined);
      }
      return { roots: parseRootsList(event, decrypted), isPrivate: Boolean(event.content) };
    },
  });
}

export function useSaveMyTrustRoots() {
  const { user } = useCurrentUser();
  const { mutateAsync: publish } = useNostrPublish();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ roots, isPrivate }: MyRootsList) => {
      if (!user) throw new Error('Sign in first');
      const tags = [['d', TRUST_ROOTS_D], ['t', APP_TAG], ['alt', 'Remedy: whom I trust to start verification']];
      let content = '';
      if (isPrivate && roots.length > 0) {
        if (!user.signer.nip44) throw new Error('Your signer can’t encrypt (NIP-44), so the list can’t be private.');
        content = await user.signer.nip44.encrypt(user.pubkey, JSON.stringify(roots));
      } else {
        for (const pk of roots) tags.push(['p', pk]);
      }
      await publish({ kind: KIND_APP_DATA, content, tags });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['remedy'] }),
  });
}
