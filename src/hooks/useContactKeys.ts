import { useSyncExternalStore } from 'react';

import { CONTACT_KEYS_STORAGE_KEY, type StoredContactKey } from '@/lib/remedy/messages';

/**
 * One-time conversation keys, shared by every component on the page (a plain
 * useLocalStorage copy per hook would miss a key added by another component).
 */
const listeners = new Set<() => void>();
let cache: StoredContactKey[] | undefined;

function read(): StoredContactKey[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CONTACT_KEYS_STORAGE_KEY) ?? '[]');
    cache = Array.isArray(parsed) ? (parsed as StoredContactKey[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

export function addContactKey(key: StoredContactKey) {
  cache = [...read(), key];
  localStorage.setItem(CONTACT_KEYS_STORAGE_KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONTACT_KEYS_STORAGE_KEY) {
      cache = undefined;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useContactKeys(): StoredContactKey[] {
  return useSyncExternalStore(subscribe, read, () => []);
}
