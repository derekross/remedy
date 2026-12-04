import { useCallback, useSyncExternalStore } from 'react';

import { EMPTY_PREFS, parsePrefs, type InboxPrefs } from '@/lib/remedy/inboxPrefs';

const KEY = 'remedy:inbox:v1';
const EVENT = 'remedy:inbox-changed';

let cachedRaw: string | null | undefined;
let cached: InboxPrefs = EMPTY_PREFS;

function read(): InboxPrefs {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked: nothing archived or muted */ }
  if (raw !== cachedRaw) { cachedRaw = raw; cached = parsePrefs(raw); }
  return cached;
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) onChange(); };
  window.addEventListener('storage', onStorage);
  window.addEventListener(EVENT, onChange);
  return () => { window.removeEventListener('storage', onStorage); window.removeEventListener(EVENT, onChange); };
}

/** Archive/mute prefs on this device, shared by every component (and other tabs). */
export function useInboxPrefs() {
  const prefs = useSyncExternalStore(subscribe, read, () => EMPTY_PREFS);
  const update = useCallback((change: (p: InboxPrefs) => InboxPrefs) => {
    try { localStorage.setItem(KEY, JSON.stringify(change(read()))); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { prefs, update };
}
