import { useEffect, useRef } from 'react';
import { NLogin, useNostrLogin } from '@nostrify/react/login';

import { rememberGeneratedKey } from '@/hooks/useKeyBackup';
import { newVisitorNsec } from '@/lib/remedy/keyBackup';

/**
 * No sign-up screen: a visitor with no account gets a fresh key, kept in this
 * browser. They can back it up from Settings, or bring their own key or signer
 * there instead.
 */
export function AutoAccount() {
  const { logins, addLogin } = useNostrLogin();
  const creating = useRef(false);

  useEffect(() => {
    if (logins.length > 0) {
      creating.current = false;
      return;
    }
    // Strict Mode runs effects twice; make exactly one key.
    if (creating.current) return;
    creating.current = true;
    const login = NLogin.fromNsec(newVisitorNsec());
    rememberGeneratedKey(login.pubkey);
    addLogin(login);
  }, [logins.length, addLogin]);

  return null;
}
