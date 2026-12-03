import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { useNostr } from '@nostrify/react';
import type { NostrEvent } from '@nostrify/nostrify';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, Loader2, LocateFixed, RotateCcw, ScanLine, X } from 'lucide-react';

import { LoginArea } from '@/components/auth/LoginArea';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { PackageAssessment } from '@/components/remedy/PackageAssessment';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { useUploadFile } from '@/hooks/useUploadFile';
import { AREAS, areaGeohash, findArea, nearestArea } from '@/lib/remedy/areas';
import { PHOTO_GUIDANCE, PHOTO_SLOTS, REQUIRED_PHOTO_SLOTS, type CheckResult, type Declaration, type PhotoSlot } from '@/lib/remedy/assessment';
import { checkPackage, isCheckExpired, requestApproval } from '@/lib/remedy/checker';
import { CHECKER_PUBKEYS } from '@/lib/remedy/constants';
import { offerEventTemplate } from '@/lib/remedy/listings';
import { preparePhoto, type PreparedPhoto } from '@/lib/remedy/photos';

function PhotoInput({ slot, photo, disabled, onPick, onRemove }: {
  slot: PhotoSlot; photo?: PreparedPhoto; disabled: boolean; onPick: (file: File) => void; onRemove: () => void;
}) {
  const guidance = PHOTO_GUIDANCE[slot];
  return (
    <div className="space-y-2">
      <Label htmlFor={`photo-${slot}`} className="text-lg">{guidance.label}</Label>
      <p id={`hint-${slot}`} className="text-sm text-muted-foreground">{guidance.hint}</p>
      {photo && <img src={photo.dataUrl} alt={`${guidance.label} preview`} className="aspect-[4/3] w-full rounded-xl border bg-muted object-contain" />}
      <div className="flex items-center gap-2">
        <Input id={`photo-${slot}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled}
          aria-describedby={`hint-${slot}`} className="h-auto py-2" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onPick(file);
          }} />
        {photo && <Button type="button" variant="outline" size="icon" disabled={disabled} onClick={onRemove} aria-label={`Remove ${guidance.label}`}><X className="size-4" aria-hidden /></Button>}
      </div>
    </div>
  );
}

type User = NonNullable<ReturnType<typeof useCurrentUser>['user']>;

function OfferForm({ user }: { user: User }) {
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
  const invalidate = () => { sequence.current++; abort.current?.abort(); setResult(null); setReviewAccepted(false); setError(null); publication.current = null; setPublicationPrepared(false); };
  const reset = () => { if (busy.current) return; invalidate(); setPhotos({}); setConsent(false); };
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'The operation could not be completed. Try again.');

  const pick = async (slot: PhotoSlot, file: File) => {
    if (busy.current || publication.current) return;
    busy.current = true;
    invalidate();
    const id = sequence.current;
    setPhase('preparing');
    try {
      const prepared = await preparePhoto(file);
      if (id !== sequence.current) return;
      if (Object.entries(photos).some(([key, photo]) => key !== slot && photo?.sha256 === prepared.sha256)) throw new Error('Use a different photo for each view.');
      setPhotos((current) => ({ ...current, [slot]: prepared }));
    } catch (err) { if (id === sequence.current) fail(err); }
    finally { if (id === sequence.current) { busy.current = false; setPhase('idle'); } }
  };

  const runCheck = async () => {
    if (busy.current || !consent || REQUIRED_PHOTO_SLOTS.some((s) => !photos[s])) return;
    busy.current = true;
    invalidate();
    const id = sequence.current;
    const controller = new AbortController();
    abort.current = controller;
    setPhase('checking');
    try {
      const next = await checkPackage(user.signer, {
        pubkey: user.pubkey, photos: PHOTO_SLOTS.flatMap((slot) => photos[slot] ? [{ slot, dataUrl: photos[slot]!.dataUrl }] : []),
        declaration, consent: true,
      }, controller.signal);
      if (id !== sequence.current) return;
      if (next.approved && (next.evidence.length !== Object.keys(photos).length || next.evidence.some((e) => photos[e.slot]?.sha256 !== e.sha256))) throw new Error('The assessment does not match the selected photos. Rescan the package.');
      setResult(next);
    } catch (err) { if (id === sequence.current && !controller.signal.aborted) fail(err); }
    finally { if (id === sequence.current) { busy.current = false; setPhase('idle'); } }
  };

  const cancel = () => { invalidate(); busy.current = false; setPhase('idle'); };
  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setAreaName(nearestArea(pos.coords.latitude, pos.coords.longitude).name),
      () => toast({ title: 'Couldn’t get your location', description: 'Pick your area instead.' }),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const publish = async () => {
    const area = findArea(areaName);
    if (busy.current || !result?.approved || !area || !photos.front || !consent || !reviewAccepted) return;
    if (isCheckExpired(result.expiresAt)) { invalidate(); setError('This assessment expired. Check the package again.'); return; }
    busy.current = true;
    setPhase('publishing');
    setError(null);
    const id = sequence.current;
    const current = () => { if (id !== sequence.current) throw new Error('The form changed. Start again.'); };
    try {
      if (!publication.current) {
        const uploaded = await upload.mutateAsync(new File([photos.front.blob], 'medicine.jpg', { type: 'image/jpeg' }));
        current();
        const urls = uploaded.filter(([name]) => name === 'url');
        const hashes = uploaded.filter(([name]) => name === 'x');
        if (urls.length !== 1 || hashes.length !== 1 || hashes[0][1] !== photos.front.sha256) throw new Error('The photo host returned a different file. Nothing was listed.');
        const url = new URL(urls[0][1]);
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
          || !new RegExp(`/${photos.front.sha256}(?:\\.(?:jpg|jpeg))?$`).test(url.pathname)) throw new Error('The photo host did not return a secure, content-addressed image URL.');
        const { listing } = result;
        const event = await user.signer.signEvent(offerEventTemplate({ ...listing, area: area.name, geohash: areaGeohash(area),
          evidence: result.evidence, imeta: [`url ${url.href}`, `x ${photos.front.sha256}`, 'm image/jpeg'],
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
      toast({ title: 'Photo-screened offer listed', description: 'A pharmacist must inspect it before any transfer.' });
      navigate('/');
    } catch (err) { if (id === sequence.current) fail(err); }
    finally { if (id === sequence.current) { busy.current = false; setPhase('idle'); } }
  };

  return (
    <Card><CardContent className="space-y-6 p-4 sm:p-6">
      <p className="text-lg">Photograph one package in good light. Keep the full label in frame and avoid glare. Never open it for this check.</p>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {PHOTO_SLOTS.map((slot) => <PhotoInput key={slot} slot={slot} photo={photos[slot]} disabled={locked} onPick={(file) => pick(slot, file)} onRemove={() => {
          invalidate(); setPhotos((current) => { const next = { ...current }; delete next[slot]; return next; });
        }} />)}
      </div>
      <div className="space-y-3">
        <Label htmlFor="condition" className="text-lg">Has this package been opened or used?</Label>
        <Select value={declaration.condition} disabled={locked} onValueChange={(condition: Declaration['condition']) => { invalidate(); setDeclaration({ condition, remaining: null }); }}>
          <SelectTrigger id="condition" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="unknown">I am not sure</SelectItem><SelectItem value="sealed">Never opened or used, as far as I know</SelectItem>
            <SelectItem value="opened">Opened, but no medicine used</SelectItem><SelectItem value="partial">Partially used / some units removed</SelectItem>
          </SelectContent>
        </Select>
        {declaration.condition === 'partial' && <div className="space-y-2"><Label htmlFor="remaining">Remaining units (optional, self-reported)</Label>
          <Input id="remaining" type="number" min="0" max="1000000" step="1" disabled={locked} value={declaration.remaining ?? ''} onChange={(event) => {
            invalidate(); const value = event.target.value === '' ? null : Number(event.target.value);
            setDeclaration((d) => ({ ...d, remaining: value !== null && Number.isInteger(value) && value >= 0 && value <= 1_000_000 ? value : null }));
          }} /></div>}
      </div>
      <p>Photos are re-encoded to remove location metadata. The checker processes them in memory and sends them to its configured AI provider, whose retention policy may differ. Cover personal identifiers before selecting photos. Only the front image is uploaded publicly if you list it; Nostr records and public images may be copied permanently.</p>
      <div className="flex items-start gap-3"><Checkbox id="analysis-consent" checked={consent} disabled={locked} onCheckedChange={(value) => { invalidate(); setConsent(value === true); }} />
        <Label htmlFor="analysis-consent" className="text-base leading-relaxed">I have covered personal information and agree to send these photos for AI assessment.</Label></div>
      {CHECKER_PUBKEYS.length === 0 && <p role="alert">Photo screening is not available until the app operator connects a trusted checker.</p>}
      {error && <p role="alert" className="rounded-lg border border-destructive p-4 text-destructive">{error}</p>}
      {phase === 'checking' && <div aria-live="polite" className="space-y-3"><p>Reading labels and reviewing packaging in two passes. This can take a few minutes.</p><Skeleton className="h-6 w-3/4" /><Skeleton className="h-6 w-1/2" /><Button variant="outline" onClick={cancel}>Cancel assessment</Button></div>}
      {result && <PackageAssessment assessment={result.assessment} />}
      {!result?.approved && phase !== 'checking' && <Button size="lg" className="w-full bg-teal-700 hover:bg-teal-800" onClick={runCheck} disabled={locked || !consent || CHECKER_PUBKEYS.length === 0 || REQUIRED_PHOTO_SLOTS.some((s) => !photos[s])}>
        {phase === 'preparing' ? <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden /> : <ScanLine className="size-5" aria-hidden />}
        {phase === 'preparing' ? 'Preparing photo…' : 'Analyze package photos'}
      </Button>}
      {result?.approved && <div className="space-y-4">
        <p className="text-xl font-semibold">{result.listing.nameEn} {result.listing.strength} {result.listing.form} · Exp. {result.listing.expiry}</p>
        <p lang="ar" dir="rtl">{result.listing.nameAr}</p>
        <Label htmlFor="offer-area" className="text-lg">Your approximate area</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={areaName} disabled={locked} onValueChange={setAreaName}>
            <SelectTrigger id="offer-area" className="w-full sm:flex-1"><SelectValue placeholder="Choose your area" /></SelectTrigger>
            <SelectContent>{AREAS.map((a) => <SelectItem key={a.name} value={a.name}>{a.name}{a.nameAr ? ` · ${a.nameAr}` : ''}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" disabled={locked} onClick={useMyLocation}><LocateFixed className="size-4" aria-hidden /> Use approximate area</Button>
        </div>
        <div className="flex items-start gap-3"><Checkbox id="review-required" checked={reviewAccepted} disabled={locked} onCheckedChange={(value) => setReviewAccepted(value === true)} />
          <Label htmlFor="review-required" className="text-base leading-relaxed">I understand this only publishes a photo-screened candidate. A pharmacist must inspect the medicine and confirm local rules before transfer.</Label></div>
        <Button size="lg" className="w-full bg-teal-700 hover:bg-teal-800" onClick={() => void publish()} disabled={phase !== 'idle' || !areaName || !reviewAccepted}>
          {phase === 'publishing' && <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />}{publicationPrepared ? 'Retry publishing the same offer' : 'Publish photo-screened offer'}
        </Button>
      </div>}
      <Button variant="outline" onClick={reset} disabled={phase !== 'idle'}><RotateCcw className="size-4" aria-hidden /> Start over</Button>
    </CardContent></Card>
  );
}

export default function OfferPage() {
  const { user } = useCurrentUser();
  useSeoMeta({ title: 'Assess a medicine package · Remedy', description: 'Inspect visible medicine labels and packaging, with uncertainty and pharmacist review made explicit.' });
  return <RemedyLayout>
    <section className="mb-6 space-y-3"><h1 className="text-4xl font-bold tracking-tight">Share medicine</h1>
      <p className="text-lg text-muted-foreground">Four required views help identify the label and spot visible opening or partial use. Photos cannot confirm authenticity, absence of tampering or safety.</p>
      <p className="text-lg text-muted-foreground" lang="ar" dir="rtl">شارك دواء</p>
    </section>
    {user ? <OfferForm key={user.pubkey} user={user} /> : <Card className="border-dashed"><CardContent className="space-y-4 px-8 py-12 text-center"><Camera className="mx-auto size-8" aria-hidden /><p>Use your Remedy identity to assess a package and list a photo-screened offer.</p><LoginArea className="max-w-60" /></CardContent></Card>}
  </RemedyLayout>;
}
