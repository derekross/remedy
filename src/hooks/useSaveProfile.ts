import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NostrMetadata } from '@nostrify/nostrify';

import { useAuthor } from '@/hooks/useAuthor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';

/** Publishes the current user's kind 0 profile, keeping fields it doesn't change. */
export function useSaveProfile() {
  const { user } = useCurrentUser();
  const author = useAuthor(user?.pubkey);
  const { mutateAsync: publish } = useNostrPublish();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (changes: Partial<NostrMetadata>) => {
      if (!user) throw new Error('No account');
      const metadata: NostrMetadata = { ...(author.data?.metadata ?? {}), ...changes };
      const event = await publish({ kind: 0, content: JSON.stringify(metadata) });
      queryClient.setQueryData(['nostr', 'author', user.pubkey], { metadata, event });
      return event;
    },
  });
}
