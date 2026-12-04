import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { useNostrLogin } from '@nostrify/react/login';
import { getPublicKey, nip19 } from 'nostr-tools';
import { BadgeCheck, ChevronRight, Copy, Download, Globe, KeyRound, Loader2, LogOut, ShieldCheck, Upload } from 'lucide-react';

import AuthDialog from '@/components/auth/AuthDialog';
import { InstallButton } from '@/components/remedy/InstallButton';
import { ProfilePhoto } from '@/components/remedy/ProfilePhoto';
import { AdvancedSettings } from '@/components/remedy/AdvancedSettings';
import { KeyBackupCard } from '@/components/remedy/KeyBackupCard';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthor } from '@/hooks/useAuthor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useOpenReportCount } from '@/hooks/useReports';
import { useTrust } from '@/hooks/useTrust';
import { useInstallState } from '@/hooks/useInstallState';
import { recordBackup, useKeyBackup } from '@/hooks/useKeyBackup';
import { useLoginActions } from '@/hooks/useLoginActions';
import { useSaveProfile } from '@/hooks/useSaveProfile';
import { useToast } from '@/hooks/useToast';
import { LANGUAGES, useT } from '@/i18n';
import { decryptBackup, findNcryptsec } from '@/lib/remedy/keyBackup';

function ProfileCard() {
  const { toast } = useToast();
  const { t } = useT();
  const { pubkey, holdsKey } = useKeyBackup();
  const { user } = useCurrentUser();
  const author = useAuthor(pubkey);
  const saveProfile = useSaveProfile();
  const [name, setName] = useState<string | undefined>(undefined);
  const shownName = name ?? author.data?.metadata?.name ?? '';
  const npub = pubkey ? nip19.npubEncode(pubkey) : '';

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.profile.title')}</CardTitle>
        <CardDescription>
          {holdsKey ? t('settings.profile.descriptionKey') : t('settings.profile.descriptionSigner')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pubkey && <ProfilePhoto pubkey={pubkey} canPublish={Boolean(user)} />}
        <div className="space-y-2">
          <Label htmlFor="public-id">{t('settings.profile.publicId')}</Label>
          <div className="flex gap-2">
            <Input id="public-id" readOnly value={npub} dir="ltr" className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t('settings.profile.copy')}
              onClick={() => navigator.clipboard.writeText(npub).then(() => toast({ title: t('settings.profile.copied') }))}
            >
              <Copy className="size-4" />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">{t('settings.profile.publicIdHint')}</p>
        </div>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            saveProfile.mutate(
              { name: shownName.trim() },
              {
                onSuccess: () => toast({ title: t('settings.profile.saved') }),
                onError: () => toast({ title: t('settings.profile.errorTitle'), description: t('settings.profile.errorBody'), variant: 'destructive' }),
              },
            );
          }}
        >
          <Label htmlFor="display-name">{t('settings.profile.displayName')}</Label>
          <div className="flex gap-2">
            <Input id="display-name" dir="auto" value={shownName} onChange={(e) => setName(e.target.value)} maxLength={60} />
            <Button type="submit" variant="outline" disabled={saveProfile.isPending || !shownName.trim()}>
              {saveProfile.isPending && <Loader2 className="size-4 animate-spin" />}
              {t('settings.profile.save')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function RestoreCard() {
  const { toast } = useToast();
  const { t } = useT();
  const login = useLoginActions();
  const [backup, setBackup] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const readFile = (file: File | undefined) => {
    if (!file) return;
    file.text().then((text) => {
      const found = findNcryptsec(text);
      setBackup(found ?? '');
      setError(found ? '' : t('settings.restore.notBackup'));
    });
  };

  const restore = () => {
    const ncryptsec = findNcryptsec(backup);
    if (!ncryptsec) {
      setError(t('settings.restore.chooseFirst'));
      return;
    }
    setBusy(true);
    setError('');
    setTimeout(() => {
      try {
        const nsec = decryptBackup(ncryptsec, password);
        login.nsec(nsec);
        recordBackup(getPublicKey(nip19.decode(nsec).data as Uint8Array));
        setBackup('');
        setPassword('');
        toast({ title: t('settings.restore.restoredTitle'), description: t('settings.restore.restoredBody') });
      } catch {
        setError(t('settings.restore.wrongPassword'));
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.restore.title')}</CardTitle>
        <CardDescription>{t('settings.restore.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            restore();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="restore-file">{t('settings.restore.file')}</Label>
            <Input id="restore-file" type="file" accept=".txt,text/plain" onChange={(e) => readFile(e.target.files?.[0])} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="restore-password">{t('settings.restore.password')}</Label>
            <Input
              id="restore-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" variant="outline" disabled={busy || !backup || !password}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {t('settings.restore.button')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SignOutCard() {
  const { logins, removeLogin } = useNostrLogin();
  const { atRisk } = useKeyBackup();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const current = logins[0];
  if (!current) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.signOut.title')}</CardTitle>
        <CardDescription>{t('settings.signOut.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" className="text-destructive" onClick={() => setOpen(true)}>
          <LogOut className="size-4" />
          {t('settings.signOut.button')}
        </Button>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{atRisk ? t('settings.signOut.loseTitle') : t('settings.signOut.confirmTitle')}</AlertDialogTitle>
              <AlertDialogDescription>
                {atRisk ? t('settings.signOut.loseBody') : t('settings.signOut.confirmBody')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('settings.signOut.cancel')}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => removeLogin(current.id)}
              >
                {atRisk ? t('settings.signOut.loseAction') : t('settings.signOut.button')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

const SettingsPage = () => {
  const { t, lang } = useT();
  useSeoMeta({ title: t('settings.seo.title'), description: t('settings.seo.description') });
  const [signerOpen, setSignerOpen] = useState(false);
  // Verified pharmacists see how many reports wait for review.
  const { user } = useCurrentUser();
  const trust = useTrust();
  const openReportCount = useOpenReportCount(user?.pubkey, Boolean(user && trust.data?.pharmacists.has(user.pubkey)));

  return (
    <RemedyLayout>
      <PageHeader title={t('settings.title')} back="/browse" />

      <div className="space-y-6">
        <ProfileCard />

        <Card id="backup">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-5" />
              {t('settings.backup.title')}
            </CardTitle>
            <CardDescription>
              {t('settings.backup.description')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <KeyBackupCard />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BadgeCheck className="size-5" />
              {t('settings.verify.title')}
            </CardTitle>
            <CardDescription>{t('settings.verify.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/verify">{t('settings.verify.start')}</Link>
            </Button>
          </CardContent>
        </Card>

        <InstallCard />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5" />
              {t('settings.trust.title')}
            </CardTitle>
            <CardDescription>{t('settings.trust.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/trust">
                {t('settings.trust.open')}
                {openReportCount > 0 && (
                  <span className="rounded-full bg-flag px-2 py-0.5 text-xs font-semibold text-white" aria-label={t('settings.trust.openReports', { count: openReportCount })}>
                    {openReportCount}
                  </span>
                )}
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="size-5" />
              {t('settings.language.title')}
            </CardTitle>
            <CardDescription>{t('settings.language.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium">{t('settings.language.current', { language: LANGUAGES[lang].name })}</p>
          </CardContent>
        </Card>

        <RestoreCard />

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.nostr.title')}</CardTitle>
            <CardDescription>{t('settings.nostr.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => setSignerOpen(true)}>{t('settings.nostr.button')}</Button>
            <AuthDialog isOpen={signerOpen} onClose={() => setSignerOpen(false)} initialStep="login" />
          </CardContent>
        </Card>

        <AdvancedSettings />

        <SignOutCard />
      </div>
    </RemedyLayout>
  );
};

export default SettingsPage;

/** Shown only when this browser can install Remedy (or on iPhone, with the steps). */
function InstallCard() {
  const { t } = useT();
  if (!useInstallState()) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="size-5" />
          {t('common.install.title')}
        </CardTitle>
        <CardDescription>{t('common.install.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <InstallButton className="h-10 text-base" />
      </CardContent>
    </Card>
  );
}
