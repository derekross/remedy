import { useNostr } from '@nostrify/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useNostrPublish } from '@/hooks/useNostrPublish';
import { useTrust } from '@/hooks/useTrust';
import { LESSON_TAG, lessonTags, trustedLessons, type Lesson } from '@/lib/remedy/brain';
import { KIND_APP_DATA } from '@/lib/remedy/constants';

/**
 * Lessons from verified pharmacists. Fails closed: nothing until trust has
 * loaded, and lessons by anyone else never reach the brain.
 */
export function useLessons() {
  const { nostr } = useNostr();
  const trust = useTrust();
  const pharmacists = trust.data?.pharmacists;
  return useQuery({
    queryKey: ['remedy', 'lessons', [...(pharmacists ?? [])].sort().join(',')],
    enabled: Boolean(pharmacists),
    queryFn: async ({ signal }): Promise<Lesson[]> => {
      if (!pharmacists || pharmacists.size === 0) return [];
      const events = await nostr.query(
        [{ kinds: [KIND_APP_DATA], authors: [...pharmacists], '#t': [LESSON_TAG], limit: 300 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) },
      );
      return trustedLessons(events, pharmacists);
    },
  });
}

export function usePublishLesson() {
  const { mutateAsync: publish } = useNostrPublish();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; text: string; ingredient?: string }) =>
      publish({
        kind: KIND_APP_DATA,
        content: input.text.trim(),
        tags: lessonTags({ id: crypto.randomUUID().slice(0, 8), title: input.title, ingredient: input.ingredient }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['remedy', 'lessons'] }),
  });
}
