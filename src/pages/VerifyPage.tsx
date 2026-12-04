import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { AlertTriangle, BadgeCheck, CheckCircle2, KeyRound, Loader2, Pill, UserCheck } from 'lucide-react';

import { KeyBackupCard } from '@/components/remedy/KeyBackupCard';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuthor } from '@/hooks/useAuthor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useSendMessage } from '@/hooks/useMessages';
import { useTrust } from '@/hooks/useTrust';
import { useKeyBackup } from '@/hooks/useKeyBackup';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { useSaveProfile } from '@/hooks/useSaveProfile';
import { useToast } from '@/hooks/useToast';
import { useT, type Key } from '@/i18n';
import { AREAS } from '@/lib/remedy/areas';
import { claimAddress, claimTemplate, LICENSE_SUBJECT, licenseMessage, type VerificationRole } from '@/lib/remedy/verification';

type Step = 'role' | 'warning' | 'backup' | 'details' | 'done';

const ROLE_LABEL: Record<VerificationRole, Key> = {
  member: 'verify.role.member',
  pharmacist: 'verify.role.pharmacist',
};

/** Things a person must accept before their key becomes worth protecting. */
const PROMISES = [
  { id: 'key', text: 'verify.promises.key' },
  { id: 'profile', text: 'verify.promises.profile' },
  { id: 'secret', text: 'verify.promises.secret' },
] as const satisfies readonly { id: string; text: Key }[];

function StepHeader({ n, title }: { n: number; title: string }) {
  const { t } = useT();
  return <p className="text-sm font-medium text-muted-foreground">{t('verify.step', { n, title })}</p>;
}

const VerifyPage = () => {
  const { t, pick } = useT();
  useSeoMeta({
    title: t('verify.seo.title'),
    description: t('verify.seo.description'),
  });

  const { toast } = useToast();
  const { pubkey, holdsKey, backedUpAt } = useKeyBackup();
  const author = useAuthor(pubkey);
  const saveProfile = useSaveProfile();
  const { mutateAsync: publish } = useNostrPublish();
  const { user } = useCurrentUser();
  const trust = useTrust();
  const sendMessage = useSendMessage();
  // The license goes only to the trust roots and the verifiers they chose directly.
  const licenseRecipients = [...(trust.data?.verifiers ?? new Map<string, number>())]
    .filter(([pk, hop]) => hop <= 1 && pk !== user?.pubkey)
    .map(([pk]) => pk);
  const [licenseSentTo, setLicenseSentTo] = useState(0);

  const [step, setStep] = useState<Step>('role');
  const [role, setRole] = useState<VerificationRole>('member');
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [stillHaveBackup, setStillHaveBackup] = useState(false);
  const [name, setName] = useState<string | undefined>(undefined);
  const [area, setArea] = useState('');
  const [pharmacy, setPharmacy] = useState('');
  const [license, setLicense] = useState('');
  const [sending, setSending] = useState(false);

  const shownName = name ?? author.data?.metadata?.name ?? '';
  const allAccepted = PROMISES.every((p) => accepted[p.id]);
  // A backup made before this visit counts only if they confirm they still have it.
  const backupReady = !holdsKey || (Boolean(backedUpAt) && stillHaveBackup);
  const detailsReady =
    shownName.trim().length > 1 && Boolean(area) && (role === 'member' || (pharmacy.trim() && license.trim()));

  const submit = async () => {
    if (!detailsReady) return;
    setSending(true);
    try {
      await saveProfile.mutateAsync({ name: shownName.trim() });
      await publish(claimTemplate({ role, name: shownName.trim(), area, pharmacy: pharmacy.trim() }));
      if (role === 'pharmacist' && user) {
        let sent = 0;
        for (const peer of licenseRecipients) {
          try {
            await sendMessage.mutateAsync({
              useAccount: true,
              peer,
              coordinate: claimAddress(user.pubkey, 'pharmacist'),
              subject: LICENSE_SUBJECT,
              text: licenseMessage(license.trim()),
            });
            sent++;
          } catch {
            // Keep going: one unreachable verifier shouldn't block the others.
          }
        }
        setLicenseSentTo(sent);
      }
      setStep('done');
    } catch {
      toast({ title: t('verify.errorTitle'), description: t('verify.errorBody'), variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <RemedyLayout>
      <PageHeader title={t('verify.title')} back="/trust" />

      {step === 'role' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(['member', 'pharmacist'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRole(r);
                setStep('warning');
              }}
              className="text-start rounded-md border-[1.5px] border-ink bg-card p-6 space-y-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span className={r === 'member' ? 'flex size-12 items-center justify-center rounded-full border-2 border-ink bg-blush text-blush-foreground' : 'flex size-12 items-center justify-center rounded-full bg-band text-band-foreground'}>
                {r === 'member' ? <UserCheck className="size-6" /> : <Pill className="size-6" />}
              </span>
              <p className="text-xl font-bold">{t(ROLE_LABEL[r])}</p>
              <p className="text-sm text-muted-foreground">
                {r === 'member' ? t('verify.role.memberBody') : t('verify.role.pharmacistBody')}
              </p>
            </button>
          ))}
        </div>
      )}

      {step === 'warning' && (
        <Card>
          <CardHeader>
            <StepHeader n={1} title={t('verify.warning.step')} />
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-caution-ink" />
              {t('verify.warning.title')}
            </CardTitle>
            <CardDescription>
              {role === 'pharmacist' ? t('verify.warning.descriptionPharmacist') : t('verify.warning.descriptionMember')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {PROMISES.map((p) => (
              <label key={p.id} className="flex gap-3 rounded-md border-[1.5px] border-border p-4 cursor-pointer has-[:checked]:border-band has-[:checked]:bg-accent">
                <Checkbox
                  className="mt-1"
                  checked={Boolean(accepted[p.id])}
                  onCheckedChange={(v) => setAccepted((prev) => ({ ...prev, [p.id]: v === true }))}
                />
                <span className="space-y-1">
                  <span className="block">{t(p.text)}</span>
                </span>
              </label>
            ))}
            {role === 'pharmacist' && (
              <Alert>
                <AlertTriangle className="size-4" />
                <AlertTitle className="line-clamp-none">{t('verify.warning.pharmacistTitle')}</AlertTitle>
                <AlertDescription>
                  {t('verify.warning.pharmacistBody')}
                </AlertDescription>
              </Alert>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('role')}>{t('verify.back')}</Button>
              <Button disabled={!allAccepted} onClick={() => setStep('backup')}>{t('verify.warning.accept')}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'backup' && (
        <Card>
          <CardHeader>
            <StepHeader n={2} title={t('verify.backup.step')} />
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-5" />
              {t('verify.backup.title')}
            </CardTitle>
            <CardDescription>
              {t('verify.backup.description')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <KeyBackupCard onSaved={() => setStillHaveBackup(true)} />
            {holdsKey && backedUpAt && (
              <label className="flex gap-3 items-start cursor-pointer">
                <Checkbox className="mt-1" checked={stillHaveBackup} onCheckedChange={(v) => setStillHaveBackup(v === true)} />
                <span>{t('verify.backup.stillHave')}</span>
              </label>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('warning')}>{t('verify.back')}</Button>
              <Button disabled={!backupReady} onClick={() => setStep('details')}>{t('verify.continue')}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'details' && (
        <Card>
          <CardHeader>
            <StepHeader n={3} title={t('verify.details.step')} />
            <CardTitle>{t(ROLE_LABEL[role])}</CardTitle>
            <CardDescription>
              {t('verify.details.description')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="verify-name">{role === 'pharmacist' ? t('verify.details.fullName') : t('verify.details.knownName')}</Label>
                <Input id="verify-name" dir="auto" value={shownName} onChange={(e) => setName(e.target.value)} maxLength={60} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="verify-area">{t('verify.details.area')}</Label>
                <Select value={area} onValueChange={setArea}>
                  <SelectTrigger id="verify-area" className="w-full"><SelectValue placeholder={t('verify.details.areaPlaceholder')} /></SelectTrigger>
                  <SelectContent>
                    {AREAS.map((a) => (
                      <SelectItem key={a.name} value={a.name}>
                        {pick({ en: a.name, ar: a.nameAr })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {role === 'pharmacist' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="verify-pharmacy">{t('verify.details.pharmacy')}</Label>
                    <Input id="verify-pharmacy" dir="auto" value={pharmacy} onChange={(e) => setPharmacy(e.target.value)} maxLength={80} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="verify-license">{t('verify.details.license')}</Label>
                    <Input id="verify-license" dir="ltr" value={license} onChange={(e) => setLicense(e.target.value)} maxLength={30} />
                    <p className="text-sm text-muted-foreground">
                      {t('verify.details.licenseHint')}
                    </p>
                  </div>
                </>
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep('backup')}>{t('verify.back')}</Button>
                <Button type="submit" disabled={!detailsReady || sending}>
                  {sending && <Loader2 className="size-4 animate-spin" />}
                  {t('verify.details.submit')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 'done' && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <p className="flex items-center gap-2 text-xl font-semibold">
              <CheckCircle2 className="size-6 text-band-ink seal-press" />
              {t('verify.done.title')}
            </p>
            {role === 'pharmacist' && (
              <p className="text-sm text-muted-foreground">
                {licenseSentTo > 0 ? t('verify.done.licenseSent', { count: licenseSentTo }) : t('verify.done.licenseNotSent')}
              </p>
            )}
            <p>
              {t('verify.done.badgeBefore')} <BadgeCheck className="inline size-4 text-band-ink" /> {t('verify.done.badgeAfter')}
            </p>
            <Alert>
              <KeyRound className="size-4" />
              <AlertTitle className="line-clamp-none">{t('verify.done.keepTitle')}</AlertTitle>
              <AlertDescription>
                {t('verify.done.keepBody')}
              </AlertDescription>
            </Alert>
            <Button asChild variant="outline">
              <Link to="/browse">{t('verify.done.home')}</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </RemedyLayout>
  );
};

export default VerifyPage;
