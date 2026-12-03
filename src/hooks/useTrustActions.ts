import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NostrEvent } from '@nostrify/nostrify';

import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { APP_TAG, KIND_APP_DATA, KIND_ATTESTATION, KIND_ATTESTOR_RECOMMENDATION, KIND_LISTING } from '@/lib/remedy/constants';
import { batchCheckD, claimAttestationD, recommendationD, type Claim } from '@/lib/remedy/trust';

type ClaimStatus = 'valid' | 'invalid' | 'revoked';

/** Publishing actions for verifiers and verified pharmacists. */
export function useTrustActions() {
  const { user } = useCurrentUser();
  const { mutateAsync: publish } = useNostrPublish();
  const queryClient = useQueryClient();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['remedy'] });
  const me = () => {
    if (!user) throw new Error('Sign in first');
    return user.pubkey;
  };

  /** Verify, flag or revoke someone's member/pharmacist claim. */
  const attestClaim = useMutation({
    mutationFn: async ({ claim, status }: { claim: Claim; status: ClaimStatus }) => {
      const verifier = me();
      const label = claim.role === 'pharmacist' ? 'licensed pharmacist' : 'trusted community member';
      const content =
        status === 'valid'
          ? `Verified ${claim.name} as a ${label}.`
          : status === 'invalid'
            ? `Could not verify ${claim.name} as a ${label}. Do not trust this claim.`
            : `Withdrawn: no longer vouching for ${claim.name}.`;
      await publish({
        kind: KIND_ATTESTATION,
        content,
        tags: [
          ['d', claimAttestationD(verifier, claim)],
          ['a', claim.address],
          ['p', claim.pubkey],
          ['s', status],
          ['t', APP_TAG],
          ['alt', `Remedy verification: ${claim.name} (${claim.role}) is ${status}`],
        ],
      });
      await refresh();
    },
  });

  /** A verified pharmacist confirms (or flags) an offer's package after checking it. */
  const batchCheck = useMutation({
    mutationFn: async ({ offer, status }: { offer: NostrEvent; status: 'valid' | 'invalid' }) => {
      const pharmacist = me();
      await publish({
        kind: KIND_ATTESTATION,
        content: status === 'valid' ? 'Batch checked by a pharmacist: genuine package, matches the listing.' : 'Flagged by a pharmacist: do not trust this package.',
        tags: [
          ['d', batchCheckD(pharmacist, offer.id)],
          ['e', offer.id],
          ['p', offer.pubkey],
          ['k', String(KIND_LISTING)],
          ['s', status],
          ['t', APP_TAG],
          ['alt', `Remedy pharmacist batch check: ${status}`],
        ],
      });
      await refresh();
    },
  });

  /** Recommend someone as a verifier (Attestor Recommendation, kind 31873). */
  const recommend = useMutation({
    mutationFn: async ({ pubkey, note }: { pubkey: string; note?: string }) => {
      me();
      await publish({
        kind: KIND_ATTESTOR_RECOMMENDATION,
        content: note ?? 'Trusted to verify pharmacists and community members on Remedy.',
        tags: [
          ['d', recommendationD(pubkey)],
          ['p', pubkey],
          ['k', String(KIND_APP_DATA)],
          ['k', String(KIND_LISTING)],
          ['t', APP_TAG],
          ['alt', 'Remedy: recommended verifier'],
        ],
      });
      await refresh();
    },
  });

  /** Stop recommending a verifier (NIP-09 deletion of the 31873). */
  const unrecommend = useMutation({
    mutationFn: async (pubkey: string) => {
      const author = me();
      await publish({
        kind: 5,
        content: 'No longer a recommended verifier',
        tags: [
          ['a', `${KIND_ATTESTOR_RECOMMENDATION}:${author}:${recommendationD(pubkey)}`],
          ['k', String(KIND_ATTESTOR_RECOMMENDATION)],
        ],
      });
      await refresh();
    },
  });

  return { attestClaim, batchCheck, recommend, unrecommend };
}
