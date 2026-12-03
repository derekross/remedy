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
import { AREAS } from '@/lib/remedy/areas';
import { claimAddress, claimTemplate, LICENSE_SUBJECT, licenseMessage, type VerificationRole } from '@/lib/remedy/verification';

type Step = 'role' | 'warning' | 'backup' | 'details' | 'done';

const ROLE_LABEL: Record<VerificationRole, { en: string; ar: string }> = {
  member: { en: 'Verified member', ar: 'عضو موثّق' },
  pharmacist: { en: 'Verified pharmacist', ar: 'صيدلي موثّق' },
};

/** Things a person must accept before their key becomes worth protecting. */
const PROMISES = [
  {
    id: 'key',
    en: 'My verification belongs to this account’s key, not to my name or phone number. If I lose the key, I lose the verification and have to start again from nothing.',
    ar: 'التحقق مرتبط بمفتاح هذا الحساب، لا باسمي أو رقمي. إذا فقدت المفتاح أفقد التحقق وأبدأ من جديد.',
  },
  {
    id: 'profile',
    en: 'I will keep using this one profile. Trust is built on it over time, and a new account starts with none.',
    ar: 'سأستمر باستخدام هذا الحساب نفسه. الثقة تُبنى عليه مع الوقت، والحساب الجديد يبدأ بلا ثقة.',
  },
  {
    id: 'secret',
    en: 'Nobody can recover my key for me, not Remedy and not a verifier. I will never share my backup password with anyone.',
    ar: 'لا أحد يستطيع استعادة مفتاحي، ولا حتى Remedy. لن أشارك كلمة مرور النسخة الاحتياطية مع أحد.',
  },
] as const;

function StepHeader({ n, title }: { n: number; title: string }) {
  return (
    <p className="text-sm font-medium text-muted-foreground">
      Step {n} of 3 · {title}
    </p>
  );
}

const VerifyPage = () => {
  useSeoMeta({
    title: 'Get verified · Remedy',
    description: 'Become a verified member or pharmacist on Remedy.',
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
      toast({ title: 'Couldn’t reach the relays', description: 'Nothing was lost. Try again in a moment.', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <RemedyLayout>
      <PageHeader title="Get verified" titleAr="احصل على التحقق" />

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
              <p className="text-xl font-bold">{ROLE_LABEL[r].en}</p>
              <p className="text-muted-foreground" lang="ar" dir="rtl">{ROLE_LABEL[r].ar}</p>
              <p className="text-sm text-muted-foreground">
                {r === 'member'
                  ? 'For people who share medicine often. A badge shows others you’ve been checked.'
                  : 'For licensed pharmacists. You can vouch for medicine and answer questions.'}
              </p>
            </button>
          ))}
        </div>
      )}

      {step === 'warning' && (
        <Card>
          <CardHeader>
            <StepHeader n={1} title="Before you start" />
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-caution-ink" />
              Your key will carry your reputation
            </CardTitle>
            <CardDescription>
              Once you’re a {ROLE_LABEL[role].en.toLowerCase()}, people trust this account. Read and tick each one.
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
                  <span className="block">{p.en}</span>
                  <span className="block text-sm text-muted-foreground" lang="ar" dir="rtl">{p.ar}</span>
                </span>
              </label>
            ))}
            {role === 'pharmacist' && (
              <Alert>
                <AlertTriangle className="size-4" />
                <AlertTitle className="line-clamp-none">If someone gets your key, they can act as you</AlertTitle>
                <AlertDescription>
                  As a pharmacist, they could vouch for fake or expired medicine in your name. Keep your phone locked and your backup private.
                </AlertDescription>
              </Alert>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('role')}>Back</Button>
              <Button disabled={!allAccepted} onClick={() => setStep('backup')}>I understand</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'backup' && (
        <Card>
          <CardHeader>
            <StepHeader n={2} title="Back up your key" />
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-5" />
              Save your key before you continue · احفظ مفتاحك
            </CardTitle>
            <CardDescription>
              You can’t be verified without a backup. Without one, a lost or reset phone means your verification is gone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <KeyBackupCard onSaved={() => setStillHaveBackup(true)} />
            {holdsKey && backedUpAt && (
              <label className="flex gap-3 items-start cursor-pointer">
                <Checkbox className="mt-1" checked={stillHaveBackup} onCheckedChange={(v) => setStillHaveBackup(v === true)} />
                <span>I have the backup file and I remember its password.</span>
              </label>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('warning')}>Back</Button>
              <Button disabled={!backupReady} onClick={() => setStep('details')}>Continue</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'details' && (
        <Card>
          <CardHeader>
            <StepHeader n={3} title="Your details" />
            <CardTitle>{ROLE_LABEL[role].en} · {ROLE_LABEL[role].ar}</CardTitle>
            <CardDescription>
              Your name, area and pharmacy are public, so people can check who vouched for what. Don’t add your phone number or home address.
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
                <Label htmlFor="verify-name">{role === 'pharmacist' ? 'Full name' : 'Name people know you by'}</Label>
                <Input id="verify-name" dir="auto" value={shownName} onChange={(e) => setName(e.target.value)} maxLength={60} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="verify-area">Area</Label>
                <Select value={area} onValueChange={setArea}>
                  <SelectTrigger id="verify-area" className="w-full"><SelectValue placeholder="Choose your area" /></SelectTrigger>
                  <SelectContent>
                    {AREAS.map((a) => (
                      <SelectItem key={a.name} value={a.name}>
                        {a.name}{a.nameAr ? ` · ${a.nameAr}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {role === 'pharmacist' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="verify-pharmacy">Pharmacy or hospital</Label>
                    <Input id="verify-pharmacy" dir="auto" value={pharmacy} onChange={(e) => setPharmacy(e.target.value)} maxLength={80} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="verify-license">Order of Pharmacists registration number</Label>
                    <Input id="verify-license" dir="ltr" value={license} onChange={(e) => setLicense(e.target.value)} maxLength={30} />
                    <p className="text-sm text-muted-foreground">
                      Private: sent encrypted only to the trust root and the verifiers they chose, never published.
                    </p>
                  </div>
                </>
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep('backup')}>Back</Button>
                <Button type="submit" disabled={!detailsReady || sending}>
                  {sending && <Loader2 className="size-4 animate-spin" />}
                  Send for verification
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
              Request sent · تم إرسال الطلب
            </p>
            {role === 'pharmacist' && (
              <p className="text-sm text-muted-foreground">
                {licenseSentTo > 0
                  ? `Your registration number was sent privately (encrypted) to ${licenseSentTo} verifier${licenseSentTo === 1 ? '' : 's'}. It isn't in your public request.`
                  : 'No verifier could be reached yet, so your registration number wasn\u2019t sent. Show it to a verifier in person; it isn\u2019t in your public request.'}
              </p>
            )}
            <p>
              A verifier will check your details. When they approve, the <BadgeCheck className="inline size-4 text-band-ink" /> badge shows on this account.
            </p>
            <Alert>
              <KeyRound className="size-4" />
              <AlertTitle className="line-clamp-none">Keep this account</AlertTitle>
              <AlertDescription>
                Your badge and the trust you build live on this key. Keep your backup file and password safe, and if you switch phones, restore this account from Settings instead of starting a new one.
              </AlertDescription>
            </Alert>
            <Button asChild variant="outline">
              <Link to="/">Back to Remedy</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </RemedyLayout>
  );
};

export default VerifyPage;
