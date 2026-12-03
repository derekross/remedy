import { APP_TAG, KIND_APP_DATA } from './constants';

export type VerificationRole = 'member' | 'pharmacist';

export const CLAIM_D: Record<VerificationRole, string> = {
  member: 'medex:member-claim',
  pharmacist: 'medex:pharmacist-claim',
};

export interface ClaimInput {
  role: VerificationRole;
  name: string;
  area: string;
  /** Pharmacists only. */
  pharmacy?: string;
  /** Pharmacists only: registration number with the Order of Pharmacists. */
  license?: string;
}

/**
 * A verification claim: "this key belongs to <name>, a pharmacist at <pharmacy>".
 * It is only a request. Trust comes from attestations (kind 31871) that
 * verifiers publish about the claim's author.
 */
export function claimTemplate(input: ClaimInput) {
  const tags: string[][] = [
    ['d', CLAIM_D[input.role]],
    ['t', APP_TAG],
    ['role', input.role],
    ['name', input.name],
    ['location', input.area],
  ];
  if (input.role === 'pharmacist') {
    if (input.pharmacy) tags.push(['pharmacy', input.pharmacy]);
    if (input.license) tags.push(['license', input.license]);
  }
  tags.push([
    'alt',
    input.role === 'pharmacist'
      ? `Remedy pharmacist verification request: ${input.name}`
      : `Remedy member verification request: ${input.name}`,
  ]);
  return { kind: KIND_APP_DATA, content: '', tags };
}
