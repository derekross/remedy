import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { Check, EyeOff, Loader2 } from 'lucide-react';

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
import { areaGeohash, findArea, type Area } from '@/lib/remedy/areas';
import { useLocateArea } from '@/hooks/useLocateArea';
import { AreaPicker } from '@/components/remedy/AreaPicker';
import { medicineNames } from '@/lib/remedy/medicineName';
import { MedicinePicker } from '@/components/remedy/MedicinePicker';
import type { MedicineChoice } from '@/lib/remedy/checker';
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

  const [medicine, setMedicine] = useState<MedicineChoice>();
  const [strength, setStrength] = useState('');
  const [form, setForm] = useState('');
  const [area, setArea] = useState<Area>();
  /** Bumped after a post, to reset the photo search and medicine picker. */
  const [formKey, setFormKey] = useState(0);
  const { locateArea, locating } = useLocateArea();
  /** Picks a preset by name ("use my location" snaps to the nearest preset). */

  /** The brand's registered strengths, and the forms registered at the chosen strength. */
  const strengths = useMemo(() => [...new Set((medicine?.products ?? []).map((p) => p.strength).filter(Boolean))], [medicine]);
  const forms = useMemo(
    () => [...new Set((medicine?.products ?? []).filter((p) => !strength || p.strength === strength).map((p) => p.form))],
    [medicine, strength],
  );
  const ready = Boolean(medicine && (strength || strengths.length === 0) && form && area) && !postNeed.isPending;

  const chooseMedicine = (m: MedicineChoice | undefined, picked?: { strength: string | null; form: string | null }) => {
    setMedicine(m);
    const s = picked?.strength ?? m?.products.find((p) => p.strength)?.strength ?? '';
    setStrength(s);
    setForm(picked?.form ?? m?.products.find((p) => !s || p.strength === s)?.form ?? '');
  };
  const chooseStrength = (s: string) => {
    setStrength(s);
    if (medicine && !medicine.products.some((p) => p.strength === s && p.form === form)) {
      setForm(medicine.products.find((p) => p.strength === s)?.form ?? '');
    }
  };

  const useMyLocation = async () => {
    try {
      setArea(await locateArea());
    } catch (e) {
      toast(e === 'denied'
        ? { title: t('common.location.denied'), description: t('common.location.deniedHelp') }
        : e === 'no_town'
          ? { title: t('common.location.noTown'), description: t('common.location.noTownHelp') }
          : { title: t('need.toast.locationFailed'), description: t('need.toast.pickArea') });
    }
  };


  const submit = () => {
    if (!medicine || !area) return;
    postNeed.mutate(
      { ingredient: medicine.ingredient, brand: medicine.brandKey || undefined, nameEn: medicine.nameEn, strength, form, area: area.name, geohash: areaGeohash(area) },
      {
        onSuccess: () => {
          toast({ title: t('need.toast.posted'), description: t('need.toast.postedDescription') });
          // Clear the medicine so a second tap can't post the same request again.
          chooseMedicine(undefined);
          setFormKey((k) => k + 1);
        },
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
          <NeedPhotoSearch key={`photo-${formKey}`} onFound={(r) => chooseMedicine(r, { strength: r.strength, form: r.form })} />

          <div className="space-y-2">
            <Label id="need-medicine">{t('need.medicineLabel')}</Label>
            <MedicinePicker key={`pick-${formKey}`} value={medicine} onChange={(m) => chooseMedicine(m)} labelledBy="need-medicine" />
            <p className="text-sm text-muted-foreground">{t('need.brandHint')}</p>
          </div>

          {medicine && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="strength">{t('need.strength')}</Label>
                <Select value={strength} onValueChange={chooseStrength} disabled={strengths.length === 0}>
                  <SelectTrigger className="w-full" id="strength" dir="ltr"><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {strengths.map((s) => <SelectItem key={s} value={s} dir="ltr">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="form">{t('need.form')}</Label>
                <Select value={form} onValueChange={setForm}>
                  <SelectTrigger id="form" className="w-full capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {forms.map((f) => <SelectItem key={f} value={f} className="capitalize">{formLabel(f, t)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label id="need-area">{t('need.areaLabel')}</Label>
            <AreaPicker
              value={area}
              onChange={setArea}
              labelledBy="need-area"
              onUseLocation={useMyLocation}
              locating={locating}
              useLocationLabel={t('need.useLocation')}
            />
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
              return (
                <div key={n.d} className="flex items-center justify-between gap-3 rounded-md border-[1.5px] border-ink p-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {pick(medicineNames({ ingredient: n.ingredient, name: n.nameEn }))} {n.strength} <span className="text-muted-foreground capitalize">· {formLabel(n.form, t)}</span>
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
