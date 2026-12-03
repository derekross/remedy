import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { useNostr } from '@nostrify/react';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, Loader2, LocateFixed, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';

import { LoginArea } from '@/components/auth/LoginArea';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { useUploadFile } from '@/hooks/useUploadFile';
import { AREAS, areaGeohash, findArea, nearestArea } from '@/lib/remedy/areas';
import { checkPackage, requestApproval, type CheckResult } from '@/lib/remedy/checker';
import { KIND_LISTING } from '@/lib/remedy/constants';
import { offerTags } from '@/lib/remedy/listings';
import { preparePhoto, type PreparedPhoto } from '@/lib/remedy/photos';

type Slot = 'front' | 'seal';

const SLOTS: { id: Slot; label: string; hint: string }[] = [
  { id: 'front', label: 'Front of the box', hint: 'Name, strength and expiry visible' },
  { id: 'seal', label: 'Seal or opening flap', hint: 'Show that it has never been opened' },
];

function PhotoSlot({ slot, photo, onPick }: { slot: (typeof SLOTS)[number]; photo?: PreparedPhoto; onPick: (f: File) => void }) {
  const inputId = `photo-${slot.id}`;
  return (
    <label
      htmlFor={inputId}
      className="relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed text-center hover:bg-muted focus-within:ring-2 focus-within:ring-ring"
    >
      {photo ? (
        <img src={photo.dataUrl} alt={slot.label} className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <Camera className="size-8 text-teal-700" aria-hidden />
          <span className="font-medium">{slot.label}</span>
          <span className="px-4 text-sm text-muted-foreground">{slot.hint}</span>
        </>
      )}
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
    </label>
  );
}

const OfferPage = () => {
  useSeoMeta({
    title: 'Share medicine · Remedy',
    description: 'Scan a full, unused package. The AI checker approves it before it is listed.',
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
      toast({ title: 'Couldn’t read that photo', description: 'Try taking it again.', variant: 'destructive' });
    }
  };

  const reset = () => {
    setPhotos({});
    setResult(null);
  };

  const runCheck = async () => {
    if (!user || !photos.front || !photos.seal) return;
    setChecking(true);
    try {
      setResult(await checkPackage(user.signer, [photos.front.dataUrl, photos.seal.dataUrl]));
    } catch (err) {
      toast({ title: 'AI checker unavailable', description: (err as Error).message, variant: 'destructive' });
    } finally {
      setChecking(false);
    }
  };

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setAreaName(nearestArea(pos.coords.latitude, pos.coords.longitude).name),
      () => toast({ title: 'Couldn’t get your location', description: 'Pick your area from the list instead.' }),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const publish = async () => {
    const area = findArea(areaName);
    if (!user || !result?.approved || !area || !photos.front) return;
    setPublishing(true);
    try {
      const { listing } = result;
      const file = new File([photos.front.blob], 'medicine.jpg', { type: 'image/jpeg' });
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
      toast({ title: 'Listed', description: 'People who need this medicine nearby can now find it.' });
      navigate('/');
    } catch (err) {
      toast({ title: 'Couldn’t list it', description: (err as Error).message, variant: 'destructive' });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <RemedyLayout>
      <section className="mb-6 space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Share medicine</h1>
        <p className="text-lg text-muted-foreground">
          Only full, unused packages. Take two photos; the AI checker reads the box and approves it before it's listed.
        </p>
        <p className="text-lg text-muted-foreground" lang="ar" dir="rtl">شارك دواء</p>
      </section>

      {!user ? (
        <Card className="border-dashed">
          <CardContent className="py-12 px-8 text-center space-y-4">
            <p className="text-muted-foreground max-w-sm mx-auto">
              Sharing medicine uses your Remedy identity, so neighbors and pharmacists can build trust in you over time. No email or ID needed.
            </p>
            <LoginArea className="max-w-60" />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SLOTS.map((s) => (
                <PhotoSlot key={s.id} slot={s} photo={photos[s.id]} onPick={(f) => pick(s.id, f)} />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Photos are stripped of location data on your phone. The AI checker doesn't keep them; only the front photo is published with an approved listing.
            </p>

            {!result && (
              <Button
                onClick={runCheck}
                disabled={!photos.front || !photos.seal || checking}
                className="w-full bg-teal-700 hover:bg-teal-800"
                size="lg"
              >
                {checking ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}
                {checking ? 'Checking the package…' : 'Check package'}
              </Button>
            )}

            {result && !result.approved && (
              <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-900 dark:bg-red-950 dark:text-red-100 space-y-3">
                <p className="flex items-center gap-2 font-semibold">
                  <XCircle className="size-5" aria-hidden /> Not approved
                </p>
                <p>{result.reason}</p>
                <Button variant="outline" onClick={reset}>
                  <RotateCcw className="size-4" aria-hidden /> Retake photos
                </Button>
              </div>
            )}

            {result?.approved && (
              <div className="space-y-6">
                <div className="rounded-lg border border-teal-600 bg-teal-50 p-4 text-teal-950 dark:bg-teal-950 dark:text-teal-50 space-y-2">
                  <p className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="size-5" aria-hidden /> AI approved
                  </p>
                  <p className="text-xl font-semibold">
                    {result.listing.nameEn} {result.listing.strength}{' '}
                    <span className="font-normal capitalize">{result.listing.form}</span>
                  </p>
                  <p lang="ar" dir="rtl">{result.listing.nameAr}</p>
                  <p className="text-sm">
                    Sealed, unused · Exp. {result.listing.expiry}
                    {result.listing.brand && <> · Box: {result.listing.brand}</>}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="offer-area">Your area</Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Select value={areaName} onValueChange={setAreaName}>
                      <SelectTrigger id="offer-area" className="w-full sm:flex-1"><SelectValue placeholder="Choose your area" /></SelectTrigger>
                      <SelectContent>
                        {AREAS.map((a) => (
                          <SelectItem key={a.name} value={a.name}>
                            {a.name}{a.nameAr ? ` · ${a.nameAr}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" onClick={useMyLocation}>
                      <LocateFixed className="size-4" aria-hidden /> Use my approximate area
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">Only the area is public. Exact place and time are agreed in a private message.</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Button onClick={publish} disabled={!areaName || publishing} className="sm:flex-1 bg-teal-700 hover:bg-teal-800" size="lg">
                    {publishing && <Loader2 className="size-4 animate-spin" aria-hidden />}
                    List it
                  </Button>
                  <Button variant="outline" size="lg" onClick={reset}>
                    <RotateCcw className="size-4" aria-hidden /> Start over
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
