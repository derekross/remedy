import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { Check, EyeOff, LocateFixed, Loader2 } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { useToast } from '@/hooks/useToast';
import { AREAS, areaGeohash, findArea, nearestArea } from '@/lib/remedy/areas';
import { findCard, SEED_CARDS } from '@/lib/remedy/medicineCards';

const NeedPage = () => {
  useSeoMeta({
    title: 'Need a medicine · Remedy',
    description: 'Ask for a medicine without an account. Only the medicine and a rough area are public.',
  });

  const { toast } = useToast();
  const { needs, postNeed, closeNeed } = useMyNeeds();

  const [ingredient, setIngredient] = useState('');
  const [strength, setStrength] = useState('');
  const [form, setForm] = useState('');
  const [areaName, setAreaName] = useState('');
  const [locating, setLocating] = useState(false);

  const card = useMemo(() => (ingredient ? findCard(ingredient) : undefined), [ingredient]);
  const ready = Boolean(card && strength && form && areaName) && !postNeed.isPending;

  const chooseMedicine = (value: string) => {
    const c = findCard(value);
    setIngredient(value);
    setStrength(c?.strengths[0] ?? '');
    setForm(c?.forms[0] ?? '');
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast({ title: 'Location not available', description: 'Pick your area from the list instead.' });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // The precise position never leaves this device: it only picks the nearest preset area.
        setAreaName(nearestArea(pos.coords.latitude, pos.coords.longitude).name);
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast({ title: 'Couldn’t get your location', description: 'Pick your area from the list instead.' });
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const submit = () => {
    const area = findArea(areaName);
    if (!card || !area) return;
    postNeed.mutate(
      { ingredient: card.ingredient, nameEn: card.nameEn, strength, form, area: area.name, geohash: areaGeohash(area) },
      {
        onSuccess: () => toast({ title: 'Request posted', description: 'People with this medicine nearby can now see it.' }),
        onError: () => toast({ title: 'Couldn’t reach the relays', description: 'Your request is saved on this device. Try again in a moment.', variant: 'destructive' }),
      },
    );
  };

  const activeNeeds = needs.filter((n) => n.status === 'active');

  return (
    <RemedyLayout>
      <section className="mb-6 space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">I need a medicine</h1>
        <p className="text-lg text-muted-foreground" lang="ar" dir="rtl">أحتاج دواء</p>
      </section>

      <Card className="mb-8">
        <CardContent className="p-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="medicine">Medicine (by active ingredient)</Label>
            <Select value={ingredient} onValueChange={chooseMedicine}>
              <SelectTrigger className="w-full" id="medicine">
                <SelectValue placeholder="Choose a medicine" />
              </SelectTrigger>
              <SelectContent>
                {SEED_CARDS.map((c) => (
                  <SelectItem key={c.ingredient} value={c.ingredient} disabled={c.controlled}>
                    {c.nameEn} · {c.nameAr}
                    {c.brands.length > 0 && <span className="text-muted-foreground"> ({c.brands.join(', ')})</span>}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">Brand names don't matter: any brand with the same active ingredient is a match.</p>
          </div>

          {card && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="strength">Strength</Label>
                <Select value={strength} onValueChange={setStrength}>
                  <SelectTrigger className="w-full" id="strength"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {card.strengths.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="form">Form</Label>
                <Select value={form} onValueChange={setForm}>
                  <SelectTrigger id="form" className="w-full capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {card.forms.map((f) => <SelectItem key={f} value={f} className="capitalize">{f}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="area">Your area</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={areaName} onValueChange={setAreaName}>
                <SelectTrigger id="area" className="w-full sm:flex-1"><SelectValue placeholder="Choose your area" /></SelectTrigger>
                <SelectContent>
                  {AREAS.map((a) => (
                    <SelectItem key={a.name} value={a.name}>
                      {a.name}{a.nameAr ? ` · ${a.nameAr}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" onClick={useMyLocation} disabled={locating}>
                {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
                Use my approximate area
              </Button>
            </div>
          </div>

          <div className="rounded-lg bg-muted p-4 text-sm flex gap-3">
            <EyeOff className="size-5 shrink-0 text-teal-700" aria-hidden />
            <p>
              Posted from a <strong>one-time identity</strong>, not your account. Only the medicine, strength and a rough area
              (about 20 km) are public. Nothing else about you is shared.
            </p>
          </div>

          <Button onClick={submit} disabled={!ready} className="w-full bg-teal-700 hover:bg-teal-800" size="lg">
            {postNeed.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Post request
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Your requests on this device</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {needs.length === 0 ? (
            <p className="text-muted-foreground">None yet.</p>
          ) : (
            needs.map((n) => {
              const c = findCard(n.ingredient);
              return (
                <div key={n.d} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {c?.nameEn ?? n.ingredient} {n.strength} <span className="text-muted-foreground capitalize">· {n.form}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">{n.area}</p>
                  </div>
                  {n.status === 'active' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={closeNeed.isPending}
                      onClick={() => closeNeed.mutate(n.d, { onSuccess: () => toast({ title: 'Marked as found' }) })}
                    >
                      <Check className="size-4" aria-hidden /> Found it
                    </Button>
                  ) : (
                    <Badge variant="secondary">Found</Badge>
                  )}
                </div>
              );
            })
          )}
          {activeNeeds.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Matching offers show up first on <Link to="/" className="underline underline-offset-4">Browse</Link>.
            </p>
          )}
        </CardContent>
      </Card>
    </RemedyLayout>
  );
};

export default NeedPage;
