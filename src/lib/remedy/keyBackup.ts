import { generateSecretKey, nip19 } from 'nostr-tools';
import { decrypt, encrypt } from 'nostr-tools/nip49';

import { translate, type Lang } from '@/i18n/core';

/**
 * Remedy gives every new visitor a key straight away, so nobody has to "sign up".
 * The key lives in this browser (the login store in localStorage). A backup is
 * always password-encrypted (NIP-49 `ncryptsec`): the raw secret key is never
 * written to a file, so a backup that leaks from a phone's Downloads folder or a
 * chat is useless without the password.
 */

export const MIN_PASSWORD_LENGTH = 8;

/** scrypt cost 2^16: slow enough to resist guessing, still a second or two on a phone. */
const SCRYPT_LOG_N = 16;

/** pubkeys whose key this browser has backed up, with the unix time it was saved. */
export const BACKUP_STORAGE_KEY = 'remedy:key-backups';
/** pubkeys of keys this app made for the visitor (as opposed to keys they brought). */
export const GENERATED_STORAGE_KEY = 'remedy:generated-keys';

export function newVisitorNsec(): `nsec1${string}` {
  return nip19.nsecEncode(generateSecretKey());
}

export type PasswordProblem = 'too-short' | 'mismatch';

export function checkPassword(password: string, confirm: string): PasswordProblem | undefined {
  if (password.length < MIN_PASSWORD_LENGTH) return 'too-short';
  if (password !== confirm) return 'mismatch';
  return undefined;
}

export function encryptNsec(nsec: string, password: string, logN = SCRYPT_LOG_N): string {
  const decoded = nip19.decode(nsec);
  if (decoded.type !== 'nsec') throw new Error('Not a secret key');
  // ksb 0x02: the key was never handled insecurely as far as this app knows.
  return encrypt(decoded.data, password, logN, 0x02);
}

/** Throws if the backup is malformed or the password is wrong. */
export function decryptBackup(ncryptsec: string, password: string): `nsec1${string}` {
  return nip19.nsecEncode(decrypt(ncryptsec, password));
}

/** Pulls the `ncryptsec1…` out of a backup file, or a pasted string. */
export function findNcryptsec(text: string): string | undefined {
  return text.match(/ncryptsec1[02-9ac-hj-np-z]+/)?.[0];
}

export function backupFileName(npub: string): string {
  return `remedy-key-backup-${npub.slice(5, 13)}.txt`;
}

/**
 * The backup file: a short note in the language in use (`lang`), then the
 * Public ID and the `ncryptsec`. Restoring only reads the `ncryptsec1…` line
 * (findNcryptsec), so the note's language doesn't matter.
 */
export function backupFileText(ncryptsec: string, npub: string, lang: Lang = 'en'): string {
  return [
    'REMEDY KEY BACKUP',
    '',
    translate(lang, 'settings.backupFile.intro'),
    '',
    translate(lang, 'settings.backupFile.restore'),
    '',
    translate(lang, 'settings.backupFile.publicId', { npub }),
    '',
    ncryptsec,
    '',
  ].join('\n');
}

export function downloadTextFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
