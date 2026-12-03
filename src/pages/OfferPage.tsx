import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { useNostr } from '@nostrify/react';
import type { NostrEvent } from '@nostrify/nostrify';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, Loader2, LocateFixed, RotateCcw, ScanLine, X } from 'lucide-react';
import { nip19 } from 'nostr-tools';

import { LoginArea } from '@/components/auth/LoginArea';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { EmptyState } from '@/components/remedy/brand/EmptyState';
import { PageHeader, Pill } from '@/components/remedy/brand/PageHeader';
import { PackageAssessment } from '@/components/remedy/PackageAssessment';
import { WebcamCapture } from '@/components/remedy/WebcamCapture';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { useUploadFile } from '@/hooks/useUploadFile';
import { useT, type Key } from '@/i18n';
import { AREAS, areaGeohash, findArea, nearestArea } from '@/lib/remedy/areas';
import { PHOTO_SLOTS, REQUIRED_PHOTO_SLOTS, type CheckResult, type Declaration, type PhotoSlot } from '@/lib/remedy/assessment';
import { checkPackage, isCheckExpired, requestApproval } from '@/lib/remedy/checker';
import { CHECKER_PUBKEYS } from '@/lib/remedy/constants';
import { offerEventTemplate } from '@/lib/remedy/listings';
import { findCard } from '@/lib/remedy/medicineCards';
import { preparePhoto, sha256, type PreparedPhoto } from '@/lib/remedy/photos';
import { watermarkPhoto } from '@/lib/remedy/watermark';
import { canUseWebcam, hasLiveCamera } from '@/lib/remedy/webcam';
import { cn } from '@/lib/utils';

type User = NonNullable<ReturnType<typeof useCurrentUser>['user']>;

/** Dosage form from the checker ("tablet") in the current language; unknown forms stay as given. */
function useFormLabel() {
  const { t } = useT();
  return (form: string) => {
    const key = `offer.forms.${form.toLowerCase()}` as Key;
    const label = t(key);
    return label === key ? form : label;
  };
}

function PhotoInput({ slot, photo, disabled, onPick, onRemove }: {
  slot: PhotoSlot;
  photo?: PreparedPhoto;
  disabled: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const { t } = useT();
  const inputId = `photo-${slot}`;
  const labelKey = `offer.slots.${slot}.label` as Key;
  const hintKey = `offer.slots.${slot}.hint` as Key;
  const label = t(labelKey);
  const [webcamOpen, setWebcamOpen] = useState(false);
  // Laptops: the tile opens the live camera. Phones: the native camera, with a
  // small live-camera link as a fallback (and for testing phone layouts in dev tools).
  const [webcam] = useState(canUseWebcam);
  const [liveCamera] = useState(hasLiveCamera);

  const tileClass = cn(
    'relative flex w-full aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-md bg-muted text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
    photo ? 'border-2 border-band' : 'border-[1.5px] border-dashed border-ink hover:bg-accent',
    disabled && 'cursor-not-allowed opacity-60 hover:bg-muted',
  );
  const tile = photo ? (
    <>
      <img src={photo.dataUrl} alt={label} className="absolute inset-0 size-full object-contain" />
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
      <span className="font-semibold">{label}</span>
      <span id={`hint-${slot}`} className="px-4 text-sm text-muted-foreground">{t(hintKey)}</span>
    </>
  );
  const input = (
    <input
      id={inputId}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      capture="environment"
      className="sr-only"
      disabled={disabled}
      aria-describedby={`hint-${slot}`}
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) onPick(file);
        event.target.value = '';
      }}
    />
  );
  const remove = photo && (
    <Button type="button" variant="outline" size="icon" disabled={disabled} onClick={onRemove} aria-label={t('offer.photoRemove', { label })}>
      <X className="size-4" aria-hidden />
    </Button>
  );
  const capture = (file: File) => { if (!disabled) onPick(file); };

  if (!webcam) {
    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className={tileClass} aria-disabled={disabled}>
          {tile}
          {input}
        </label>
        <div className="flex min-h-8 items-center justify-center gap-2">
          {liveCamera && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setWebcamOpen(true)}
              className="flex flex-1 items-center justify-center rounded-md py-1 text-sm font-medium text-tint hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              {t('offer.camera.useLive')}
            </button>
          )}
          {remove}
        </div>
        {liveCamera && <WebcamCapture open={webcamOpen} onOpenChange={setWebcamOpen} title={label} onCapture={capture} />}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <button type="button" className={tileClass} disabled={disabled} onClick={() => setWebcamOpen(true)}>
        {tile}
      </button>
      <div className="flex min-h-8 items-center justify-center gap-2">
        <label htmlFor={inputId} className={cn('flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md py-1 text-sm font-medium text-tint hover:underline focus-within:ring-2 focus-within:ring-ring', disabled && 'cursor-not-allowed opacity-60')}>
          {t('offer.camera.chooseFile')}
          {input}
        </label>
        {remove}
      </div>
      <WebcamCapture open={webcamOpen} onOpenChange={setWebcamOpen} title={label} onCapture={capture} />
    </div>
  );
}

function OfferForm({ user }: { user: User }) {
  const { t, pick: pickLang } = useT();
  const formLabel = useFormLabel();
  const { nostr } = useNostr();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const upload = useUploadFile();
  const [photos, setPhotos] = useState<Partial<Record<PhotoSlot, PreparedPhoto>>>({});
  const [phase, setPhase] = useState<'idle' | 'preparing' | 'checking' | 'publishing'>('idle');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [declaration, setDeclaration] = useState<Declaration>({ condition: 'unknown', remaining: null });
  const [consent, setConsent] = useState(false);
  const [reviewAccepted, setReviewAccepted] = useState(false);
  const [areaName, setAreaName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [publicationPrepared, setPublicationPrepared] = useState(false);
  const sequence = useRef(0);
  const busy = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const publication = useRef<{ event: NostrEvent; attestation?: NostrEvent } | null>(null);
  const locked = phase !== 'idle' || publicationPrepared;

  useEffect(() => () => { sequence.current++; abort.current?.abort(); }, []);

  const invalidate = () => {
    sequence.current++;
    abort.current?.abort();
    setResult(null);
    setReviewAccepted(false);
    setError(null);
    publication.current = null;
    setPublicationPrepared(false);
  };
  const reset = () => {
    if (busy.current) return;
    invalidate();
    setPhotos({});
    setDeclaration({ condition: 'unknown', remaining: null });
    setConsent(false);
    setAreaName('');
  };
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : t('offer.error.generic'));

  const pick = async (slot: PhotoSlot, file: File) => {
    if (busy.current || publication.current) return;
    busy.current = true;
    invalidate();
    const id = sequence.current;
    setPhase('preparing');
    try {
      const prepared = await preparePhoto(file);
      if (id !== sequence.current) return;
      if (Object.entries(photos).some(([key, photo]) => key !== slot && photo?.sha256 === prepared.sha256)) {
        throw new Error(t('offer.error.duplicatePhoto'));
      }
      setPhotos((current) => ({ ...current, [slot]: prepared }));
    } catch (err) {
      if (id === sequence.current) fail(err);
    } finally {
      if (id === sequence.current) { busy.current = false; setPhase('idle'); }
    }
  };

  const runCheck = async () => {
    if (busy.current || !consent || REQUIRED_PHOTO_SLOTS.some((slot) => !photos[slot])) return;
    busy.current = true;
    invalidate();
    const id = sequence.current;
    const controller = new AbortController();
    abort.current = controller;
    setPhase('checking');
    try {
      const selected = PHOTO_SLOTS.flatMap((slot) => photos[slot] ? [{ slot, sha256: photos[slot]!.sha256 }] : []);
      const next = await checkPackage(user.signer, {
        pubkey: user.pubkey,
        photos: PHOTO_SLOTS.flatMap((slot) => photos[slot] ? [{ slot, dataUrl: photos[slot]!.dataUrl }] : []),
        declaration,
        consent: true,
      }, controller.signal);
      if (id !== sequence.current) return;
      const evidenceMatches = next.approved
        && next.evidence.length === selected.length
        && new Set(next.evidence.map((item) => item.slot)).size === selected.length
        && selected.every((item) => next.evidence.some((candidate) => candidate.slot === item.slot && candidate.sha256 === item.sha256));
      if (next.approved && !evidenceMatches) throw new Error(t('offer.error.evidenceMismatch'));
      setResult(next);
    } catch (err) {
      if (id === sequence.current && !controller.signal.aborted) fail(err);
    } finally {
      if (id === sequence.current) { busy.current = false; setPhase('idle'); }
    }
  };

  const cancel = () => { invalidate(); busy.current = false; setPhase('idle'); };
  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setAreaName(nearestArea(pos.coords.latitude, pos.coords.longitude).name),
      () => toast({ title: t('offer.toast.locationError'), description: t('offer.toast.locationErrorHelp') }),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const publish = async () => {
    const area = findArea(areaName);
    const front = photos.front;
    if (busy.current || !result?.approved || !area || !front || !consent || !reviewAccepted) return;
    if (isCheckExpired(result.expiresAt)) {
      invalidate();
      setError(t('offer.error.expired'));
      return;
    }
    busy.current = true;
    setPhase('publishing');
    setError(null);
    const id = sequence.current;
    const current = () => { if (id !== sequence.current) throw new Error(t('offer.error.changed')); };
    try {
      if (!publication.current) {
        // Bind the clean assessed source (ox) and the watermarked public derivative (x) separately.
        const npub = nip19.npubEncode(user.pubkey);
        const marked = await watermarkPhoto(front.blob, `${npub.slice(0, 9)}…${npub.slice(-4)}`);
        const markedHash = await sha256(await marked.arrayBuffer());
        current();
        const uploaded = await upload.mutateAsync(new File([marked], 'medicine.jpg', { type: 'image/jpeg' }));
        current();
        const urls = uploaded.filter(([name]) => name === 'url');
        const hashes = uploaded.filter(([name]) => name === 'x');
        if (urls.length !== 1 || hashes.length !== 1 || hashes[0][1] !== markedHash) {
          throw new Error(t('offer.error.uploadHash'));
        }
        let url: URL;
        try {
          url = new URL(urls[0][1]);
        } catch {
          throw new Error(t('offer.error.uploadUrl'));
        }
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
          || !new RegExp(`/${markedHash}(?:\\.(?:jpg|jpeg))?$`).test(url.pathname)) {
          throw new Error(t('offer.error.uploadUrl'));
        }
        const { listing } = result;
        const event = await user.signer.signEvent(offerEventTemplate({
          ...listing,
          area: area.name,
          geohash: areaGeohash(area),
          evidence: result.evidence,
          imeta: [`url ${url.href}`, `x ${markedHash}`, `ox ${front.sha256}`, 'm image/jpeg'],
        }));
        current();
        publication.current = { event };
        setPublicationPrepared(true);
      }
      const saved = publication.current;
      if (!saved.attestation) saved.attestation = await requestApproval(user.signer, result.checkId, saved.event, result.checker);
      current();
      await nostr.event(saved.event, { signal: AbortSignal.timeout(8000) });
      current();
      await nostr.event(saved.attestation, { signal: AbortSignal.timeout(8000) });
      current();
      await queryClient.invalidateQueries({ queryKey: ['remedy', 'offers'] });
      toast({ title: t('offer.toast.listed'), description: t('offer.toast.listedHelp') });
      navigate('/');
    } catch (err) {
      if (id === sequence.current) fail(err);
    } finally {
      if (id === sequence.current) { busy.current = false; setPhase('idle'); }
    }
  };

  const localizedName = result?.approved ? pickLang({
    en: result.listing.nameEn,
    ar: result.listing.nameAr,
    fr: findCard(result.listing.ingredient)?.nameFr,
  }) : '';

  return (
    <>
      <PageHeader
        title={t('offer.title')}
        back="/"
        pill={result ? (result.approved ? <Pill tone="blue">{t('offer.confirm.ready')}</Pill> : <Pill tone="amber">{t('offer.rejected.title')}</Pill>) : undefined}
      >
        <p className="text-lg text-muted-foreground">{t('offer.intro')}</p>
      </PageHeader>

      <Card className="border-ink">
        <CardContent className="space-y-6 p-4 sm:p-6">
          <p className="text-sm text-muted-foreground">{t('offer.guide')}</p>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {PHOTO_SLOTS.map((slot) => (
              <PhotoInput
                key={slot}
                slot={slot}
                photo={photos[slot]}
                disabled={locked}
                onPick={(file) => pick(slot, file)}
                onRemove={() => {
                  invalidate();
                  setPhotos((current) => {
                    const next = { ...current };
                    delete next[slot];
                    return next;
                  });
                }}
              />
            ))}
          </div>

          <div className="space-y-3">
            <Label htmlFor="condition" className="text-lg">{t('offer.declaration.label')}</Label>
            <Select
              value={declaration.condition}
              disabled={locked}
              onValueChange={(condition: Declaration['condition']) => {
                invalidate();
                setDeclaration({ condition, remaining: null });
              }}
            >
              <SelectTrigger id="condition" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unknown">{t('offer.declaration.unknown')}</SelectItem>
                <SelectItem value="sealed">{t('offer.declaration.sealed')}</SelectItem>
                <SelectItem value="opened">{t('offer.declaration.opened')}</SelectItem>
                <SelectItem value="partial">{t('offer.declaration.partial')}</SelectItem>
              </SelectContent>
            </Select>
            {declaration.condition === 'partial' && (
              <div className="space-y-2">
                <Label htmlFor="remaining">{t('offer.declaration.remaining')}</Label>
                <Input
                  id="remaining"
                  type="number"
                  min="0"
                  max="1000000"
                  step="1"
                  disabled={locked}
                  value={declaration.remaining ?? ''}
                  onChange={(event) => {
                    invalidate();
                    const value = event.target.value === '' ? null : Number(event.target.value);
                    setDeclaration((current) => ({
                      ...current,
                      remaining: value !== null && Number.isInteger(value) && value >= 0 && value <= 1_000_000 ? value : null,
                    }));
                  }}
                />
              </div>
            )}
          </div>

          <p className="text-sm text-muted-foreground">{t('offer.photoPrivacy')}</p>
          <div className="flex items-start gap-3">
            <Checkbox
              id="analysis-consent"
              checked={consent}
              disabled={locked}
              onCheckedChange={(value) => { invalidate(); setConsent(value === true); }}
            />
            <Label htmlFor="analysis-consent" className="text-base leading-relaxed">{t('offer.consent.analysis')}</Label>
          </div>

          {CHECKER_PUBKEYS.length === 0 && (
            <p role="alert" className="rounded-lg bg-caution-soft p-4 text-caution-ink">{t('offer.checkerUnavailable')}</p>
          )}
          {error && <p role="alert" dir="auto" className="rounded-lg border border-destructive p-4 text-destructive">{error}</p>}
          {phase === 'checking' && (
            <div aria-live="polite" className="space-y-3">
              <p>{t('offer.checking')}</p>
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-6 w-1/2" />
              <Button variant="outline" onClick={cancel}>{t('offer.cancel')}</Button>
            </div>
          )}

          {result && <PackageAssessment assessment={result.assessment} />}

          {!result?.approved && phase !== 'checking' && (
            <Button
              size="lg"
              className="w-full"
              onClick={runCheck}
              disabled={locked || !consent || CHECKER_PUBKEYS.length === 0 || REQUIRED_PHOTO_SLOTS.some((slot) => !photos[slot])}
            >
              {phase === 'preparing' ? <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden /> : <ScanLine className="size-5" aria-hidden />}
              {phase === 'preparing' ? t('offer.preparing') : t('offer.check')}
            </Button>
          )}

          {result?.approved && (
            <div className="space-y-6">
              <div className="overflow-hidden rounded-[24px] bg-gradient-to-br from-tint-soft to-background p-3 ring-1 ring-black/[0.04]">
                <div className="flex items-center gap-3 rounded-2xl bg-card/80 p-3 backdrop-blur">
                  {photos.front && <img src={photos.front.dataUrl} alt="" className="size-20 shrink-0 rounded-xl bg-muted object-contain" />}
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t('offer.approved.title')}</p>
                    <p className="text-[24px] font-semibold leading-tight tracking-tight">{result.listing.brand ?? localizedName}</p>
                    <p className="type-subhead text-muted-foreground">
                      {localizedName} · <span dir="ltr">{result.listing.strength}</span> · {formLabel(result.listing.form)}
                    </p>
                  </div>
                </div>
              </div>

              <dl className="ios-group">
                {([
                  [t('offer.confirm.medicine'), localizedName],
                  ...(result.listing.brand ? [[t('offer.confirm.brand'), result.listing.brand]] : []),
                  [t('offer.confirm.strength'), `\u2066${result.listing.strength}\u2069`],
                  [t('offer.confirm.form'), formLabel(result.listing.form)],
                  [t('offer.confirm.expiry'), `\u2066${result.listing.expiry}\u2069`],
                  [t('offer.confirm.package'), t('offer.confirm.sealed')],
                ] as [string, string][]).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
                    <dt className="text-[15px] text-muted-foreground">{label}</dt>
                    <dd className="text-[15px] font-semibold" dir="auto">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="type-footnote text-muted-foreground">{t('offer.confirm.watermarkNote')}</p>

              <div className="space-y-2">
                <Label id="offer-area">{t('offer.area.label')}</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex flex-1 flex-wrap gap-2" role="radiogroup" aria-labelledby="offer-area">
                    {AREAS.map((area) => (
                      <button
                        key={area.name}
                        type="button"
                        role="radio"
                        aria-checked={areaName === area.name}
                        disabled={locked}
                        onClick={() => setAreaName(area.name)}
                        className={cn(
                          'rounded-full px-3.5 py-2 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60',
                          areaName === area.name ? 'bg-foreground text-background' : 'bg-card shadow-sm ring-1 ring-black/[0.06]',
                        )}
                      >
                        {pickLang({ en: area.name, ar: area.nameAr, fr: area.nameFr })}
                      </button>
                    ))}
                  </div>
                  <Button type="button" variant="outline" disabled={locked} onClick={useMyLocation}>
                    <LocateFixed className="size-4" aria-hidden /> {t('offer.area.useLocation')}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{t('offer.area.help')}</p>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox id="review-required" checked={reviewAccepted} disabled={locked} onCheckedChange={(value) => setReviewAccepted(value === true)} />
                <Label htmlFor="review-required" className="text-base leading-relaxed">{t('offer.consent.review')}</Label>
              </div>
              <Button size="lg" className="w-full" onClick={() => void publish()} disabled={phase !== 'idle' || !areaName || !reviewAccepted}>
                {phase === 'publishing' && <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />}
                {publicationPrepared ? t('offer.retry') : t('offer.list')}
              </Button>
            </div>
          )}

          <Button variant="outline" onClick={reset} disabled={phase !== 'idle'}>
            <RotateCcw className="size-4" aria-hidden /> {t('offer.startOver')}
          </Button>
        </CardContent>
      </Card>
    </>
  );
}

export default function OfferPage() {
  const { user } = useCurrentUser();
  const { t } = useT();
  useSeoMeta({ title: t('offer.seo.title'), description: t('offer.seo.description') });

  return (
    <RemedyLayout>
      {user ? (
        <OfferForm key={user.pubkey} user={user} />
      ) : (
        <>
          <PageHeader title={t('offer.title')} back="/">
            <p className="text-lg text-muted-foreground">{t('offer.intro')}</p>
          </PageHeader>
          <EmptyState action={<LoginArea className="max-w-60" />}>
            {t('offer.signIn')}
          </EmptyState>
        </>
      )}
    </RemedyLayout>
  );
}
