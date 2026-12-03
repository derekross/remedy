import { describe, expect, it } from 'vitest';
import { getPublicKey, nip19 } from 'nostr-tools';

import {
  backupFileText,
  checkPassword,
  decryptBackup,
  encryptNsec,
  findNcryptsec,
  newVisitorNsec,
} from './keyBackup';

describe('key backup', () => {
  // log_n 4 keeps scrypt fast in tests; the app uses 16.
  const FAST = 4;

  it('round-trips a key through a password-locked backup file', () => {
    const nsec = newVisitorNsec();
    const ncryptsec = encryptNsec(nsec, 'correct horse', FAST);
    const file = backupFileText(ncryptsec, 'npub1example');

    expect(file).not.toContain(nsec);
    expect(findNcryptsec(file)).toBe(ncryptsec);
    expect(decryptBackup(findNcryptsec(file)!, 'correct horse')).toBe(nsec);
  });

  it('rejects the wrong password', () => {
    const ncryptsec = encryptNsec(newVisitorNsec(), 'correct horse', FAST);
    expect(() => decryptBackup(ncryptsec, 'wrong horse')).toThrow();
  });

  it('makes a new valid key each time', () => {
    const a = newVisitorNsec();
    const b = newVisitorNsec();
    expect(a).not.toBe(b);
    const decoded = nip19.decode(a);
    expect(decoded.type).toBe('nsec');
    expect(getPublicKey(decoded.data as Uint8Array)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('checks the backup password', () => {
    expect(checkPassword('short', 'short')).toBe('too-short');
    expect(checkPassword('long enough', 'long enougH')).toBe('mismatch');
    expect(checkPassword('long enough', 'long enough')).toBeUndefined();
  });

  it('finds nothing in a file that is not a backup', () => {
    expect(findNcryptsec('nsec1abc hello')).toBeUndefined();
  });
});
