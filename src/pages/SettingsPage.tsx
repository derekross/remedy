import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { useNostrLogin } from '@nostrify/react/login';
import { getPublicKey, nip19 } from 'nostr-tools';
import { BadgeCheck, Copy, KeyRound, Loader2, LogOut, Upload } from 'lucide-react';

import AuthDialog from '@/components/auth/AuthDialog';
import { KeyBackupCard } from '@/components/remedy/KeyBackupCard';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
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
import { recordBackup, useKeyBackup } from '@/hooks/useKeyBackup';
import { useLoginActions } from '@/hooks/useLoginActions';
import { useSaveProfile } from '@/hooks/useSaveProfile';
import { useToast } from '@/hooks/useToast';
import { decryptBackup, findNcryptsec } from '@/lib/remedy/keyBackup';

function ProfileCard() {
  const { toast } = useToast();
  const { pubkey, holdsKey } = useKeyBackup();
  const author = useAuthor(pubkey);
  const saveProfile = useSaveProfile();
  const [name, setName] = useState<string | undefined>(undefined);
  const shownName = name ?? author.data?.metadata?.name ?? '';
  const npub = pubkey ? nip19.npubEncode(pubkey) : '';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your account · حسابك</CardTitle>
        <CardDescription>
          {holdsKey
            ? 'Your Remedy account lives in this browser. No email or phone number needed.'
            : 'You’re signed in through your own Nostr signer.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="public-id">Public ID</Label>
          <div className="flex gap-2">
            <Input id="public-id" readOnly value={npub} dir="ltr" className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Copy public ID"
              onClick={() => navigator.clipboard.writeText(npub).then(() => toast({ title: 'Copied' }))}
            >
              <Copy className="size-4" />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">Safe to share. This is how people recognise you.</p>
        </div>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            saveProfile.mutate(
              { name: shownName.trim() },
              {
                onSuccess: () => toast({ title: 'Name saved' }),
                onError: () => toast({ title: 'Couldn’t reach the relays', description: 'Try again in a moment.', variant: 'destructive' }),
              },
            );
          }}
        >
          <Label htmlFor="display-name">Display name (optional)</Label>
          <div className="flex gap-2">
            <Input id="display-name" dir="auto" value={shownName} onChange={(e) => setName(e.target.value)} maxLength={60} />
            <Button type="submit" variant="outline" disabled={saveProfile.isPending || !shownName.trim()}>
              {saveProfile.isPending && <Loader2 className="size-4 animate-spin" />}
              Save
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function RestoreCard() {
  const { toast } = useToast();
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
      setError(found ? '' : 'That file isn’t a Remedy backup.');
    });
  };

  const restore = () => {
    const ncryptsec = findNcryptsec(backup);
    if (!ncryptsec) {
      setError('Choose your backup file first.');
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
        toast({ title: 'Account restored', description: 'You’re using your backed-up account on this device.' });
      } catch {
        setError('Wrong password, or the backup is damaged.');
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Restore from backup · استعادة</CardTitle>
        <CardDescription>On a new phone or browser, open your backup file and enter its password.</CardDescription>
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
            <Label htmlFor="restore-file">Backup file</Label>
            <Input id="restore-file" type="file" accept=".txt,text/plain" onChange={(e) => readFile(e.target.files?.[0])} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="restore-password">Backup password</Label>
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
            Restore
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SignOutCard() {
  const { logins, removeLogin } = useNostrLogin();
  const { atRisk } = useKeyBackup();
  const [open, setOpen] = useState(false);
  const current = logins[0];
  if (!current) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign out</CardTitle>
        <CardDescription>Removes this account from this browser. You’ll get a fresh, empty account.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" className="text-destructive" onClick={() => setOpen(true)}>
          <LogOut className="size-4" />
          Sign out
        </Button>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{atRisk ? 'You will lose this account' : 'Sign out?'}</AlertDialogTitle>
              <AlertDialogDescription>
                {atRisk
                  ? 'This account has no backup. If you sign out, it’s gone for good, along with any trust or verification on it. Download a backup first.'
                  : 'You can come back to this account later from Settings → Restore from backup, with your backup file and password.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => removeLogin(current.id)}
              >
                {atRisk ? 'Sign out and lose it' : 'Sign out'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

const SettingsPage = () => {
  useSeoMeta({ title: 'Settings · Remedy', description: 'Back up or restore your Remedy account.' });
  const [signerOpen, setSignerOpen] = useState(false);

  return (
    <RemedyLayout>
      <section className="mb-6 space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Settings</h1>
        <p className="text-lg text-muted-foreground" lang="ar" dir="rtl">الإعدادات</p>
      </section>

      <div className="space-y-6">
        <ProfileCard />

        <Card id="backup">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-5" />
              Back up your key · احفظ مفتاحك
            </CardTitle>
            <CardDescription>
              Your key is your account. Download it as a password-locked file so you can get your account back on another phone.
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
              Get verified · التحقق
            </CardTitle>
            <CardDescription>Verified members and pharmacists get a badge people can trust.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/verify">Start verification</Link>
            </Button>
          </CardContent>
        </Card>

        <RestoreCard />

        <Card>
          <CardHeader>
            <CardTitle>Already use Nostr?</CardTitle>
            <CardDescription>Sign in with your own key, a browser extension or a signer app instead.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => setSignerOpen(true)}>Use my own key or signer</Button>
            <AuthDialog isOpen={signerOpen} onClose={() => setSignerOpen(false)} initialStep="login" />
          </CardContent>
        </Card>

        <SignOutCard />
      </div>
    </RemedyLayout>
  );
};

export default SettingsPage;
