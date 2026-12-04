import { useSyncExternalStore } from 'react';

import { isNativeApp } from '@/lib/remedy/native';
import { canPromptInstall, isIOS, isStandalone, subscribeInstall } from '@/lib/remedy/pwa';

/** Whether this browser can install Remedy right now ('prompt'), only by hand ('ios'), or not. */
export function useInstallState(): 'prompt' | 'ios' | null {
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false);
  if (isNativeApp || typeof window === 'undefined' || isStandalone()) return null;
  if (canPrompt) return 'prompt';
  return isIOS() ? 'ios' : null;
}
