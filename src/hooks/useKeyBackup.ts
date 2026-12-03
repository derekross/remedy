import { useCallback, useSyncExternalStore } from 'react';
import { useNostrLogin } from '@nostrify/react/login';

import { BACKUP_STORAGE_KEY, GENERATED_STORAGE_KEY } from '@/lib/remedy/keyBackup';

/**
 * A tiny localStorage-backed store that every component sees change at once
 * (useLocalStorage only syncs across tabs, so the header badge and the Settings
 * page would disagree within one tab).
 */
const CHANGE_EVENT = 'remedy:key-store';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Records that this app made the key for `pubkey`, rather than the visitor bringing one. */
export function rememberGeneratedKey(pubkey: string) {
  const list = read<string[]>(GENERATED_STORAGE_KEY, []);
  if (!list.includes(pubkey)) write(GENERATED_STORAGE_KEY, [...list, pubkey]);
}

/** Records that `pubkey`'s key has a backup (just saved, or restored from one). */
export function recordBackup(pubkey: string) {
  write(BACKUP_STORAGE_KEY, { ...read<Record<string, number>>(BACKUP_STORAGE_KEY, {}), [pubkey]: Math.floor(Date.now() / 1000) });
}

/**
 * Backup state for the current account.
 *
 * - `holdsKey`: the secret key is in this browser (an nsec login), so clearing
 *   the browser's data loses the account unless it was backed up.
 * - `backedUpAt`: when this browser last saved an encrypted backup of it.
 */
export function useKeyBackup() {
  const { logins } = useNostrLogin();
  const backupsRaw = useSyncExternalStore(subscribe, () => localStorage.getItem(BACKUP_STORAGE_KEY));
  const generatedRaw = useSyncExternalStore(subscribe, () => localStorage.getItem(GENERATED_STORAGE_KEY));

  const login = logins[0];
  const pubkey = login?.pubkey;
  const nsec = login?.type === 'nsec' ? login.data.nsec : undefined;
  const holdsKey = Boolean(nsec);

  const backups = parse<Record<string, number>>(backupsRaw, {});
  const generated = parse<string[]>(generatedRaw, []);
  const backedUpAt = pubkey ? backups[pubkey] : undefined;

  const markBackedUp = useCallback(() => {
    if (pubkey) recordBackup(pubkey);
  }, [pubkey]);

  return {
    pubkey,
    nsec,
    holdsKey,
    generatedHere: pubkey ? generated.includes(pubkey) : false,
    backedUpAt,
    /** True when the account would be lost with this browser's data. */
    atRisk: holdsKey && !backedUpAt,
    markBackedUp,
  };
}

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
