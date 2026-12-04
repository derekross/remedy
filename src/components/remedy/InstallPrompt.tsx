import { useEffect, useState } from 'react';
import { Share, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useInstallState } from '@/hooks/useInstallState';
import { useT } from '@/i18n';
import { promptInstall } from '@/lib/remedy/pwa';

const KEY = 'remedy:install-prompt-dismissed';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000; // "Not now" hides it for two weeks
const DELAY_MS = 6000; // let people see the app before asking

function snoozed() {
  try {
    const at = Number(localStorage.getItem(KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * A small "Install Remedy" card that appears a few seconds into using the app, when this
 * browser can install it: the browser's install dialog, or the Share > Add to Home Screen
 * steps on iPhone. Never in the Android app or once installed; "Not now" snoozes it.
 */
export function InstallPrompt() {
  const { t } = useT();
  const state = useInstallState();
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(snoozed);

  useEffect(() => {
    if (!state || closed) return;
    const id = window.setTimeout(() => setReady(true), DELAY_MS);
    return () => window.clearTimeout(id);
  }, [state, closed]);

  if (!state || closed || !ready) return null;

  const dismiss = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked */ }
    setClosed(true);
  };

  return (
    <div
      role="dialog"
      aria-labelledby="install-prompt-title"
      className="fixed inset-x-3 bottom-[calc(62px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-2xl bg-card p-4 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5 sm:inset-x-auto sm:end-6 sm:bottom-6"
    >
      <button
        type="button"
        onClick={dismiss}
        className="absolute end-2 top-2 rounded-full p-1.5 text-muted-foreground hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t('common.install.notNow')}
      >
        <X className="size-4" aria-hidden />
      </button>
      <div className="flex items-start gap-3 pe-6">
        <img src="/icons/icon-192.png" alt="" className="size-12 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p id="install-prompt-title" className="font-semibold">{t('common.install.title')}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {state === 'ios' ? (
              <>
                {t('common.install.iosStep1')} <Share className="inline size-4 align-[-3px]" aria-label="Share" />{' '}
                {t('common.install.iosStep2')}
              </>
            ) : (
              t('common.install.description')
            )}
          </p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
          {t('common.install.notNow')}
        </Button>
        {state === 'prompt' && (
          <Button type="button" size="sm" onClick={() => void promptInstall()}>
            {t('common.install.button')}
          </Button>
        )}
      </div>
    </div>
  );
}
