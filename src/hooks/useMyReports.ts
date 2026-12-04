import { useCallback, useSyncExternalStore } from 'react';

import { EMPTY_MY_REPORTS, MY_REPORTS_KEY, parseMyReports, type MyReports } from '@/lib/remedy/myReports';

/** One shared copy for every card on the page, kept in step with other tabs. */
let current: MyReports | undefined;
const listeners = new Set<() => void>();

function read(): MyReports {
  if (current) return current;
  try {
    current = parseMyReports(localStorage.getItem(MY_REPORTS_KEY));
  } catch {
    current = EMPTY_MY_REPORTS;
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== MY_REPORTS_KEY) return;
    current = parseMyReports(e.newValue);
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Reports and hides made on this device (see lib/remedy/myReports.ts). */
export function useMyReports() {
  const state = useSyncExternalStore(subscribe, read, () => EMPTY_MY_REPORTS);
  const update = useCallback((f: (m: MyReports) => MyReports) => {
    current = f(read());
    try {
      localStorage.setItem(MY_REPORTS_KEY, JSON.stringify(current));
    } catch {
      /* private mode: kept for this session only */
    }
    for (const l of listeners) l();
  }, []);
  return { state, update };
}
