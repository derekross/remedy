import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NostrMetadata } from '@nostrify/nostrify';

import { useAuthor } from '@/hooks/useAuthor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { mergeMetadata } from '@/lib/remedy/avatar';

/** Publishes the current user's kind 0 profile, keeping fields it doesn't change. */
export function useSaveProfile() {
  const { user } = useCurrentUser();
  const author = useAuthor(user?.pubkey);
  const { mutateAsync: publish } = useNostrPublish();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (changes: Partial<NostrMetadata>) => {
      if (!user) throw new Error('No account');
      // Never publish over a profile we haven't read yet: that would wipe its other fields.
      if (author.isPending) throw new Error('Your profile is still loading. Try again in a moment.');
      const metadata: NostrMetadata = mergeMetadata(author.data?.metadata, changes);
      const event = await publish({ kind: 0, content: JSON.stringify(metadata) });
      queryClient.setQueryData(['nostr', 'author', user.pubkey], { metadata, event });
      return event;
    },
  });
}
