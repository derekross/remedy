import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { APP_TAG, KIND_APP_DATA, KIND_LISTING, KIND_PROFICIENCY } from '@/lib/remedy/constants';
import { latestStatements } from '@/lib/remedy/trust';

/**
 * Verifiers' "how I verify" statements: Attestor Proficiency Declarations
 * (kind 11871) from the current verifier set only. Empty content = withdrawn.
 */
export function useVerifierStatements(verifiers: string[]) {
  const { nostr } = useNostr();
  const authors = [...verifiers].sort();
  return useQuery({
    queryKey: ['remedy', 'statements', authors],
    enabled: authors.length > 0,
    queryFn: async (c) => {
      const events = await nostr.query([{ kinds: [KIND_PROFICIENCY], authors, limit: authors.length * 2 }], {
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]),
      });
      return latestStatements(events, new Set(authors));
    },
    refetchInterval: 30000,
  });
}

export function useSaveStatement() {
  const { user } = useCurrentUser();
  const { mutateAsync: publish } = useNostrPublish();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) => {
      if (!user) throw new Error('Sign in first');
      await publish({
        kind: KIND_PROFICIENCY,
        content: text.trim(),
        tags: [
          ['k', String(KIND_APP_DATA)],
          ['k', String(KIND_LISTING)],
          ['t', APP_TAG],
          ['alt', 'Remedy verifier: how I verify people and medicine'],
        ],
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['remedy', 'statements'] }),
  });
}
