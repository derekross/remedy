import { useState } from 'react';
import { NSecSigner } from '@nostrify/nostrify';
import { generateSecretKey } from 'nostr-tools';
import { Camera, Loader2 } from 'lucide-react';

import { WebcamCapture } from '@/components/remedy/WebcamCapture';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { identifyMedicine, type IdentifyResult } from '@/lib/remedy/checker';
import { preparePhoto } from '@/lib/remedy/photos';
import { canUseWebcam } from '@/lib/remedy/webcam';

type Found = Extract<IdentifyResult, { found: true }>;

/**
 * "Search with a photo": snap an empty bottle, a strip or a label and the AI
 * fills in the medicine. Only a shortcut for the form below it. The photo goes
 * to the checker to be read and is never stored or published. Needs are posted
 * without an account, so a logged-out person signs this request with a one-off key.
 */
export function NeedPhotoSearch({ onFound }: { onFound: (r: Found) => void }) {
  const { t, pick } = useT();
  const { user } = useCurrentUser();
  const [webcam] = useState(canUseWebcam);
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const identify = async (file: File) => {
    setBusy(true);
    setStatus(null);
    try {
      const { dataUrl } = await preparePhoto(file);
      const signer = user?.signer ?? new NSecSigner(generateSecretKey());
      const r = await identifyMedicine(signer, dataUrl);
      if (r.found) {
        onFound(r);
        setStatus({ ok: true, text: t('need.photo.found', { name: pick({ en: r.nameEn, ar: r.nameAr, fr: r.nameFr }) }) });
      } else if (r.reason === 'controlled') {
        setStatus({ ok: false, text: t('need.photo.controlled') });
      } else if (r.reason === 'unavailable') {
        setStatus({ ok: false, text: t('need.photo.unavailable') });
      } else if (r.reason === 'no_ingredient') {
        setStatus({ ok: false, text: t('need.photo.noIngredient') });
      } else if (r.reason === 'not_listed') {
        setStatus({ ok: false, text: r.name ? t('need.photo.notListed', { name: r.name }) : t('need.photo.notListedNoName') });
      } else {
        setStatus({ ok: false, text: t('need.photo.unreadable') });
      }
    } catch (e) {
      setStatus({ ok: false, text: `${t('need.photo.failed')} ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  };

  const input = (
    <input
      id="need-photo"
      type="file"
      accept="image/*"
      capture="environment"
      className="sr-only"
      disabled={busy}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void identify(f);
        e.target.value = '';
      }}
    />
  );
  // Phones: `capture` opens the camera straight away, so a second input without it
  // lets people pick a photo they already took (gallery / files).
  const libraryInput = (
    <input
      id="need-photo-library"
      type="file"
      accept="image/*"
      className="sr-only"
      disabled={busy}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void identify(f);
        e.target.value = '';
      }}
    />
  );
  const icon = busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />;
  const label = busy ? t('need.photo.checking') : t('need.photo.button');

  return (
    <div className="space-y-2 rounded-md bg-muted p-3">
      {webcam ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="outline" onClick={() => setWebcamOpen(true)} disabled={busy}>
            {icon}
            {label}
          </Button>
          <label htmlFor="need-photo" className="cursor-pointer text-sm font-medium text-tint hover:underline focus-within:ring-2 focus-within:ring-ring">
            {t('offer.camera.chooseFile')}
            {input}
          </label>
          <WebcamCapture open={webcamOpen} onOpenChange={setWebcamOpen} title={t('need.photo.button')} onCapture={(f) => void identify(f)} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="outline" asChild disabled={busy}>
            <label htmlFor="need-photo" className="cursor-pointer">
              {icon}
              {label}
              {input}
            </label>
          </Button>
          <label htmlFor="need-photo-library" className="cursor-pointer text-sm font-medium text-tint hover:underline focus-within:ring-2 focus-within:ring-ring">
            {t('need.photo.fromLibrary')}
            {libraryInput}
          </label>
        </div>
      )}
      <p className="text-sm text-muted-foreground">{t('need.photo.help')}</p>
      <p aria-live="polite" className={status ? (status.ok ? 'text-sm font-medium' : 'text-sm font-medium text-destructive') : 'sr-only'}>
        {status?.text}
      </p>
    </div>
  );
}
