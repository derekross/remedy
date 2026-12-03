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
}

/** Subject of the private message that carries a pharmacist's registration number. */
export const LICENSE_SUBJECT = 'Pharmacist registration number (private)';

/**
 * The registration number never goes in the public claim. It is sent only to
 * verifiers, as an encrypted NIP-17 message (see VerifyPage), because a public,
 * permanent license number can identify and endanger a pharmacist.
 */
export function licenseMessage(license: string): string {
  return `Registration number: ${license}\n\nSent privately for my Remedy pharmacist verification. Please don't share it.`;
}

export function parseLicenseMessage(text: string): string | undefined {
  return /^Registration number: (.+)$/m.exec(text)?.[1]?.trim() || undefined;
}

export const claimAddress = (pubkey: string, role: VerificationRole) => `${KIND_APP_DATA}:${pubkey}:${CLAIM_D[role]}`;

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
  }
  tags.push([
    'alt',
    input.role === 'pharmacist'
      ? `Remedy pharmacist verification request: ${input.name}`
      : `Remedy member verification request: ${input.name}`,
  ]);
  return { kind: KIND_APP_DATA, content: '', tags };
}
