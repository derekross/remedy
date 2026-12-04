import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { Check, EyeOff, LocateFixed, Loader2 } from 'lucide-react';

import { NeedPhotoSearch } from '@/components/remedy/NeedPhotoSearch';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { useToast } from '@/hooks/useToast';
import { AREAS, areaGeohash, findArea, nearestArea } from '@/lib/remedy/areas';
import { findCard, SEED_CARDS } from '@/lib/remedy/medicineCards';
import { useT, type Key } from '@/i18n';

/** A medicine form in the current language; forms we don't know are shown as published. */
function formLabel(form: string, t: (key: Key) => string): string {
  const key = `listing.forms.${form.toLowerCase()}` as Key;
  const label = t(key);
  return label === key ? form : label;
}

const NeedPage = () => {
  const { t, pick } = useT();
  useSeoMeta({
    title: t('need.seo.title'),
    description: t('need.seo.description'),
  });
  const areaLabel = (name: string) => {
    const a = findArea(name);
    return a ? pick({ en: a.name, ar: a.nameAr, fr: a.nameFr }) : name;
  };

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
      toast({ title: t('need.toast.noLocation'), description: t('need.toast.pickArea') });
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
        toast({ title: t('need.toast.locationFailed'), description: t('need.toast.pickArea') });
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
        onSuccess: () => toast({ title: t('need.toast.posted'), description: t('need.toast.postedDescription') }),
        onError: () => toast({ title: t('need.toast.relaysFailed'), description: t('need.toast.relaysFailedDescription'), variant: 'destructive' }),
      },
    );
  };

  const activeNeeds = needs.filter((n) => n.status === 'active');

  return (
    <RemedyLayout>
      <PageHeader title={t('need.title')} back="/browse" />

      <Card className="mb-8 border-ink">
        <CardContent className="p-4 sm:p-6 space-y-6">
          <NeedPhotoSearch
            onFound={(r) => {
              const c = findCard(r.ingredient);
              setIngredient(r.ingredient);
              setStrength(r.strength ?? c?.strengths[0] ?? '');
              setForm(r.form ?? c?.forms[0] ?? '');
            }}
          />

          <div className="space-y-2">
            <Label htmlFor="medicine">{t('need.medicineLabel')}</Label>
            <Select value={ingredient} onValueChange={chooseMedicine}>
              <SelectTrigger className="w-full" id="medicine">
                <SelectValue placeholder={t('need.medicinePlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {SEED_CARDS.map((c) => (
                  <SelectItem key={c.ingredient} value={c.ingredient} disabled={c.controlled}>
                    {pick({ en: c.nameEn, ar: c.nameAr, fr: c.nameFr })}
                    {c.brands.length > 0 && <span className="text-muted-foreground"> ({c.brands.join(', ')})</span>}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">{t('need.brandHint')}</p>
          </div>

          {card && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="strength">{t('need.strength')}</Label>
                <Select value={strength} onValueChange={setStrength}>
                  <SelectTrigger className="w-full" id="strength"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {card.strengths.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="form">{t('need.form')}</Label>
                <Select value={form} onValueChange={setForm}>
                  <SelectTrigger id="form" className="w-full capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {card.forms.map((f) => <SelectItem key={f} value={f} className="capitalize">{formLabel(f, t)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="area">{t('need.areaLabel')}</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={areaName} onValueChange={setAreaName}>
                <SelectTrigger id="area" className="w-full sm:flex-1"><SelectValue placeholder={t('need.areaPlaceholder')} /></SelectTrigger>
                <SelectContent>
                  {AREAS.map((a) => (
                    <SelectItem key={a.name} value={a.name}>
                      {pick({ en: a.name, ar: a.nameAr, fr: a.nameFr })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" onClick={useMyLocation} disabled={locating}>
                {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
                {t('need.useLocation')}
              </Button>
            </div>
          </div>

          <div className="rounded-md border-[1.5px] border-ink bg-blush p-4 text-sm text-blush-foreground flex gap-3">
            <EyeOff className="size-5 shrink-0" aria-hidden />
            <p>
              {t('need.privacy.before')}<strong>{t('need.privacy.strong')}</strong>{t('need.privacy.after')}
            </p>
          </div>

          <Button onClick={submit} disabled={!ready} className="w-full" size="lg">
            {postNeed.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {t('need.post')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-bold">{t('need.yourRequests')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {needs.length === 0 ? (
            <p className="text-muted-foreground">{t('need.none')}</p>
          ) : (
            needs.map((n) => {
              const c = findCard(n.ingredient);
              return (
                <div key={n.d} className="flex items-center justify-between gap-3 rounded-md border-[1.5px] border-ink p-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {c ? pick({ en: c.nameEn, ar: c.nameAr, fr: c.nameFr }) : n.ingredient} {n.strength} <span className="text-muted-foreground capitalize">· {formLabel(n.form, t)}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">{areaLabel(n.area)}</p>
                  </div>
                  {n.status === 'active' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={closeNeed.isPending}
                      onClick={() => closeNeed.mutate(n.d, { onSuccess: () => toast({ title: t('need.toast.markedFound') }) })}
                    >
                      <Check className="size-4" aria-hidden /> {t('need.foundIt')}
                    </Button>
                  ) : (
                    <Badge variant="secondary">{t('need.found')}</Badge>
                  )}
                </div>
              );
            })
          )}
          {activeNeeds.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {t('need.matchesHint.before')}<Link to="/browse" className="underline underline-offset-4">{t('need.matchesHint.link')}</Link>{t('need.matchesHint.after')}
            </p>
          )}
        </CardContent>
      </Card>
    </RemedyLayout>
  );
};

export default NeedPage;
