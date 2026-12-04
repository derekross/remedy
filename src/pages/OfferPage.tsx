import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { useNostr } from '@nostrify/react';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, Loader2, LocateFixed, RotateCcw, ShieldCheck } from 'lucide-react';

import { LoginArea } from '@/components/auth/LoginArea';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { CheckResultPanel } from '@/components/remedy/brand/CheckResultPanel';
import { EmptyState } from '@/components/remedy/brand/EmptyState';
import { WebcamCapture } from '@/components/remedy/WebcamCapture';
import { PageHeader, Pill } from '@/components/remedy/brand/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { useUploadFile } from '@/hooks/useUploadFile';
import { AREAS, areaGeohash, findArea, nearestArea } from '@/lib/remedy/areas';
import { locate } from '@/lib/remedy/location';
import { useT, type Key } from '@/i18n';
import { checkPackage, requestApproval, type CheckResult } from '@/lib/remedy/checker';
import { KIND_LISTING } from '@/lib/remedy/constants';
import { offerTags } from '@/lib/remedy/listings';
import { findCard } from '@/lib/remedy/medicineCards';
import { preparePhoto, type PreparedPhoto } from '@/lib/remedy/photos';
import { canUseWebcam, hasLiveCamera } from '@/lib/remedy/webcam';
import { watermarkPhoto } from '@/lib/remedy/watermark';
import { nip19 } from 'nostr-tools';
import { cn } from '@/lib/utils';

type Slot = 'front' | 'seal';

const SLOTS: { id: Slot; label: Key; hint: Key; optional?: boolean }[] = [
  { id: 'front', label: 'offer.slots.front.label', hint: 'offer.slots.front.hint' },
  { id: 'seal', label: 'offer.slots.seal.label', hint: 'offer.slots.seal.hint', optional: true },
];

/** Dosage form from the checker ("tablet") in the current language; unknown forms stay as given. */
function useFormLabel() {
  const { t } = useT();
  return (form: string) => {
    const key = `offer.forms.${form.toLowerCase()}` as Key;
    const label = t(key);
    return label === key ? form : label;
  };
}

function PhotoSlot({ slot, photo, onPick, onRemove }: { slot: (typeof SLOTS)[number]; photo?: PreparedPhoto; onPick: (f: File) => void; onRemove: () => void }) {
  const { t } = useT();
  const inputId = `photo-${slot.id}`;
  const label = t(slot.label);
  const [webcamOpen, setWebcamOpen] = useState(false);
  // Laptops: the tile opens the live camera (desktop browsers ignore `capture`
  // and would open a file picker). Phones: the tile opens the native camera.
  const [webcam] = useState(canUseWebcam);
  // Phones: the tile opens the native camera; a small link offers the in-app
  // live camera as a fallback (and for testing phone layouts in dev tools).
  const [liveCamera] = useState(hasLiveCamera);

  const tileClass = cn(
    'relative flex w-full aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-md text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
    photo ? 'border-2 border-band' : 'border-[1.5px] border-dashed border-ink bg-muted hover:bg-accent',
  );
  const tile = photo ? (
    <>
      <img src={photo.dataUrl} alt={label} className="absolute inset-0 size-full object-cover" />
      <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-band px-3 py-1.5 text-sm font-semibold text-band-foreground">
        {label}
        <CheckCircle2 className="size-4" aria-hidden />
      </span>
    </>
  ) : (
    <>
      <span className="flex size-14 items-center justify-center rounded-md bg-band text-band-foreground">
        <Camera className="size-7" aria-hidden />
      </span>
      <span className="flex flex-wrap items-center justify-center gap-2 px-4 font-semibold">
        {label}
        {slot.optional && <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground ring-1 ring-black/[0.06]">{t('offer.optional')}</span>}
      </span>
      <span className="px-4 text-sm text-muted-foreground">{t(slot.hint)}</span>
    </>
  );
  const input = (
    <input
      id={inputId}
      type="file"
      accept="image/*"
      capture="environment"
      className="sr-only"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onPick(f);
        e.target.value = '';
      }}
    />
  );
  const removeButton = slot.optional && photo && (
    <button
      type="button"
      onClick={onRemove}
      className="flex w-full items-center justify-center rounded-md py-1 text-sm font-medium text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {t('offer.removeOptional')}
    </button>
  );

  if (!webcam) {
    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className={tileClass}>
          {tile}
          {input}
        </label>
        {liveCamera && (
          <>
            <button type="button" onClick={() => setWebcamOpen(true)} className="flex w-full items-center justify-center rounded-md py-1 text-sm font-medium text-tint hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {t('offer.camera.useLive')}
            </button>
            <WebcamCapture open={webcamOpen} onOpenChange={setWebcamOpen} title={label} onCapture={onPick} />
          </>
        )}
        {removeButton}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <button type="button" className={tileClass} onClick={() => setWebcamOpen(true)}>
        {tile}
      </button>
      <label htmlFor={inputId} className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-1 text-sm font-medium text-tint hover:underline focus-within:ring-2 focus-within:ring-ring">
        {t('offer.camera.chooseFile')}
        {input}
      </label>
      <WebcamCapture open={webcamOpen} onOpenChange={setWebcamOpen} title={label} onCapture={onPick} />
      {removeButton}
    </div>
  );
}

const OfferPage = () => {
  const { t, pick: pickLang } = useT();
  const formLabel = useFormLabel();
  useSeoMeta({
    title: t('offer.seo.title'),
    description: t('offer.seo.description'),
  });

  const { user } = useCurrentUser();
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const upload = useUploadFile();

  const [photos, setPhotos] = useState<Partial<Record<Slot, PreparedPhoto>>>({});
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [areaName, setAreaName] = useState('');
  const [publishing, setPublishing] = useState(false);

  const pick = async (slot: Slot, file: File) => {
    try {
      const prepared = await preparePhoto(file);
      setPhotos((p) => ({ ...p, [slot]: prepared }));
      setResult(null);
    } catch {
      toast({ title: t('offer.toast.photoError'), description: t('offer.toast.photoErrorHelp'), variant: 'destructive' });
    }
  };

  const remove = (slot: Slot) => {
    setPhotos((current) => {
      const next = { ...current };
      delete next[slot];
      return next;
    });
    setResult(null);
  };

  const reset = () => {
    setPhotos({});
    setResult(null);
  };

  const runCheck = async () => {
    if (!user || !photos.front) return;
    setChecking(true);
    try {
      const packagePhotos: [string] | [string, string] = photos.seal
        ? [photos.front.dataUrl, photos.seal.dataUrl]
        : [photos.front.dataUrl];
      setResult(await checkPackage(user.signer, packagePhotos));
    } catch (err) {
      toast({ title: t('offer.toast.checkerUnavailable'), description: (err as Error).message, variant: 'destructive' });
    } finally {
      setChecking(false);
    }
  };

  const useMyLocation = async () => {
    try {
      const { lat, lon } = await locate();
      setAreaName(nearestArea(lat, lon).name);
    } catch (e) {
      toast(e === 'denied'
        ? { title: t('common.location.denied'), description: t('common.location.deniedHelp') }
        : { title: t('offer.toast.locationError'), description: t('offer.toast.locationErrorHelp') });
    }
  };

  const publish = async () => {
    const area = findArea(areaName);
    if (!user || !result?.approved || !area || !photos.front) return;
    setPublishing(true);
    try {
      const { listing } = result;
      // The public copy carries the poster's short npub (after the AI read the clean photo).
      const npub = nip19.npubEncode(user.pubkey);
      const marked = await watermarkPhoto(photos.front.blob, `${npub.slice(0, 9)}…${npub.slice(-4)}`);
      const file = new File([marked], 'medicine.jpg', { type: 'image/jpeg' });
      const uploaded = await upload.mutateAsync(file);
      const event = await user.signer.signEvent({
        kind: KIND_LISTING,
        content: '',
        created_at: Math.floor(Date.now() / 1000),
        tags: offerTags({
          d: crypto.randomUUID(),
          ingredient: listing.ingredient,
          nameEn: listing.nameEn,
          strength: listing.strength,
          form: listing.form,
          expiry: listing.expiry,
          area: area.name,
          geohash: areaGeohash(area),
          imeta: uploaded.map((t) => t.join(' ')),
        }),
      });
      const attestation = await requestApproval(user.signer, result.checkId, event);
      await nostr.event(event, { signal: AbortSignal.timeout(8000) });
      await nostr.event(attestation, { signal: AbortSignal.timeout(8000) });
      await queryClient.invalidateQueries({ queryKey: ['remedy', 'offers'] });
      toast({ title: t('offer.toast.listed'), description: t('offer.toast.listedHelp') });
      navigate('/browse');
    } catch (err) {
      toast({ title: t('offer.toast.listError'), description: (err as Error).message, variant: 'destructive' });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <RemedyLayout>
      <PageHeader
        title={t('offer.title')}
        back="/browse"
        pill={result ? (result.approved ? <Pill tone="green">{t('offer.confirm.ready')}</Pill> : <Pill tone="amber">{t('offer.rejected.title')}</Pill>) : undefined}
      >
        <p className="text-lg text-muted-foreground">{t('offer.intro')}</p>
      </PageHeader>

      {!user ? (
        <EmptyState action={<LoginArea className="max-w-60" />}>
          {t('offer.signIn')}
        </EmptyState>
      ) : (
        <Card className="border-ink">
          <CardContent className="p-4 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SLOTS.map((s) => (
                <PhotoSlot key={s.id} slot={s} photo={photos[s.id]} onPick={(f) => pick(s.id, f)} onRemove={() => remove(s.id)} />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{t('offer.sealOptionalHelp')}</p>
            <p className="text-sm text-muted-foreground">{t('offer.photoPrivacy')}</p>

            {!result && (
              <Button
                onClick={runCheck}
                disabled={!photos.front || checking}
                className="w-full"
                size="lg"
              >
                {checking ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}
                {checking ? t('offer.checking') : t('offer.check')}
              </Button>
            )}

            {result && !result.approved && (
              <CheckResultPanel
                approved={false}
                title={t('offer.rejected.title')}
                subtitle={
                  <>
                    <span className="block text-sm font-normal">{t('offer.rejected.reasonHeading')}</span>
                    {/* The checker service writes its reason in English: shown as-is. */}
                    <span lang="en" dir="auto">{result.reason}</span>
                  </>
                }
              >
                <p>{t('offer.rejected.help')}</p>
                <Button variant="outline" onClick={reset} className="bg-card">
                  <RotateCcw className="size-4" aria-hidden /> {t('offer.rejected.retake')}
                </Button>
              </CheckResultPanel>
            )}

            {result?.approved && (
              <div className="space-y-6">
                {/* Confirm (mock style): photo preview, then what the AI read as an iOS table. */}
                <div className="overflow-hidden rounded-[24px] bg-gradient-to-br from-tint-soft to-background p-3 ring-1 ring-black/[0.04]">
                  <div className="flex items-center gap-3 rounded-2xl bg-card/80 p-3 backdrop-blur">
                    {photos.front && <img src={photos.front.dataUrl} alt="" className="size-20 shrink-0 rounded-xl object-cover" />}
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t('offer.approved.title')}</p>
                      <p className="text-[24px] font-semibold leading-tight tracking-tight">
                        {result.listing.brand ?? pickLang({ en: result.listing.nameEn, ar: result.listing.nameAr, fr: findCard(result.listing.ingredient)?.nameFr })}
                      </p>
                      <p className="type-subhead text-muted-foreground">
                        {pickLang({ en: result.listing.nameEn, ar: result.listing.nameAr, fr: findCard(result.listing.ingredient)?.nameFr })} · <span dir="ltr">{result.listing.strength}</span> · {formLabel(result.listing.form)}
                      </p>
                    </div>
                  </div>
                </div>
                <dl className="ios-group">
                  {([
                    [t('offer.confirm.medicine'), pickLang({ en: result.listing.nameEn, ar: result.listing.nameAr, fr: findCard(result.listing.ingredient)?.nameFr })],
                    ...(result.listing.brand ? [[t('offer.confirm.brand'), result.listing.brand]] : []),
                    [t('offer.confirm.strength'), `\u2066${result.listing.strength}\u2069`],
                    [t('offer.confirm.form'), formLabel(result.listing.form)],
                    [t('offer.confirm.expiry'), `\u2066${result.listing.expiry}\u2069`],
                    [t('offer.confirm.package'), result.sealSeen === false ? t('offer.confirm.sealNotShown') : t('offer.confirm.sealed')],
                    ...(result.registry?.status === 'registered'
                      ? [[t('offer.confirm.registry'), `${result.registry.marketed ? t('offer.confirm.registered') : t('offer.confirm.registeredNotMarketed')} · \u2066${result.registry.regNo}\u2069`]]
                      : result.registry?.status === 'not_found' ? [[t('offer.confirm.registry'), t('offer.confirm.notRegistered')]] : []),
                  ] as [string, string][]).map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
                      <dt className="text-[15px] text-muted-foreground">{label}</dt>
                      <dd className="text-[15px] font-semibold" dir="auto">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="space-y-1">
                  <p className="type-footnote text-muted-foreground">{t('offer.confirm.watermarkNote')}</p>
                  <p className="type-footnote text-muted-foreground">{t('offer.confirm.optionalBatchCheck')}</p>
                </div>

                <div className="space-y-2">
                  <Label id="offer-area">{t('offer.area.label')}</Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex flex-1 flex-wrap gap-2" role="radiogroup" aria-labelledby="offer-area">
                      {AREAS.map((a) => (
                        <button
                          key={a.name}
                          type="button"
                          role="radio"
                          aria-checked={areaName === a.name}
                          onClick={() => setAreaName(a.name)}
                          className={cn(
                            'rounded-full px-3.5 py-2 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            areaName === a.name ? 'bg-foreground text-background' : 'bg-card shadow-sm ring-1 ring-black/[0.06]',
                          )}
                        >
                          {pickLang({ en: a.name, ar: a.nameAr, fr: a.nameFr })}
                        </button>
                      ))}
                    </div>
                    <Button type="button" variant="outline" onClick={useMyLocation}>
                      <LocateFixed className="size-4" aria-hidden /> {t('offer.area.useLocation')}
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">{t('offer.area.help')}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Button onClick={publish} disabled={!areaName || publishing} className="sm:flex-1" size="lg">
                    {publishing && <Loader2 className="size-4 animate-spin" aria-hidden />}
                    {t('offer.list')}
                  </Button>
                  <Button variant="outline" size="lg" onClick={reset}>
                    <RotateCcw className="size-4" aria-hidden /> {t('offer.startOver')}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </RemedyLayout>
  );
};

export default OfferPage;
