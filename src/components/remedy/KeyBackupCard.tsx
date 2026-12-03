import { useState } from 'react';
import { nip19 } from 'nostr-tools';
import { CheckCircle2, Download, KeyRound, Loader2, ShieldAlert } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useKeyBackup } from '@/hooks/useKeyBackup';
import { useToast } from '@/hooks/useToast';
import { useT } from '@/i18n';
import {
  backupFileName,
  backupFileText,
  checkPassword,
  downloadTextFile,
  encryptNsec,
  MIN_PASSWORD_LENGTH,
} from '@/lib/remedy/keyBackup';

interface KeyBackupCardProps {
  /** Called after a backup file has been saved. */
  onSaved?: () => void;
}

/**
 * Saves the account key as a password-locked file (NIP-49). The raw key is never
 * shown or written out: the file is useless to anyone without the password.
 */
export function KeyBackupCard({ onSaved }: KeyBackupCardProps) {
  const { toast } = useToast();
  const { t, lang, formatDate } = useT();
  const { pubkey, nsec, holdsKey, backedUpAt, markBackedUp } = useKeyBackup();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!pubkey) return null;

  if (!holdsKey) {
    return (
      <Alert>
        <KeyRound className="size-4" />
        <AlertTitle className="line-clamp-none">{t('settings.keyBackup.signerTitle')}</AlertTitle>
        <AlertDescription>
          {t('settings.keyBackup.signerBody')}
        </AlertDescription>
      </Alert>
    );
  }

  const problem = checkPassword(password, confirm);

  const save = () => {
    setTouched(true);
    if (problem || !nsec) return;
    setSaving(true);
    // scrypt takes a second or two; let the spinner paint first.
    setTimeout(() => {
      try {
        const ncryptsec = encryptNsec(nsec, password);
        const npub = nip19.npubEncode(pubkey);
        downloadTextFile(backupFileName(npub), backupFileText(ncryptsec, npub, lang));
        markBackedUp();
        setPassword('');
        setConfirm('');
        setTouched(false);
        toast({ title: t('settings.keyBackup.savedTitle'), description: t('settings.keyBackup.savedBody') });
        onSaved?.();
      } catch {
        toast({ title: t('settings.keyBackup.failedTitle'), description: t('settings.keyBackup.failedBody'), variant: 'destructive' });
      } finally {
        setSaving(false);
      }
    }, 30);
  };

  return (
    <div className="space-y-4">
      {backedUpAt ? (
        <p className="flex items-center gap-2 text-sm font-medium text-band-ink">
          <CheckCircle2 className="size-4 shrink-0" />
          {t('settings.keyBackup.backedUpOn', { date: formatDate(backedUpAt * 1000) })}
        </p>
      ) : (
        <Alert className="border-2 border-caution-ink bg-caution-soft text-caution-ink [&>svg]:text-caution-ink [&_[data-slot=alert-description]]:text-caution-ink">
          <ShieldAlert className="size-4" />
          <AlertTitle className="line-clamp-none">{t('settings.keyBackup.notBackedUpTitle')}</AlertTitle>
          <AlertDescription>
            {t('settings.keyBackup.notBackedUpBody')}
          </AlertDescription>
        </Alert>
      )}

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="backup-password">{t('settings.keyBackup.password')}</Label>
          <Input
            id="backup-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="backup-confirm">{t('settings.keyBackup.confirm')}</Label>
          <Input
            id="backup-confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        {touched && problem === 'too-short' && (
          <p className="text-sm text-destructive">{t('settings.keyBackup.tooShort', { min: MIN_PASSWORD_LENGTH })}</p>
        )}
        {touched && problem === 'mismatch' && <p className="text-sm text-destructive">{t('settings.keyBackup.mismatch')}</p>}
        <p className="text-sm text-muted-foreground">
          {t('settings.keyBackup.hint')}
        </p>
        <Button type="submit" className="w-full sm:w-auto" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {t('settings.keyBackup.download')}
        </Button>
      </form>
    </div>
  );
}
