import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';

import { Identicon } from '@/components/remedy/Identicon';
import { PersonAvatar } from '@/components/remedy/PersonAvatar';
import { Button } from '@/components/ui/button';
import { useAuthor } from '@/hooks/useAuthor';
import { useSaveProfile } from '@/hooks/useSaveProfile';
import { useToast } from '@/hooks/useToast';
import { useUploadFile } from '@/hooks/useUploadFile';
import { useT } from '@/i18n';
import { prepareAvatar } from '@/lib/remedy/photos';

/**
 * The account's picture in Settings: the identicon by default, or a photo the
 * person chooses. Nothing leaves the device until they tap Save; Remove goes
 * back to the identicon. The identicon stays as a badge on any photo.
 */
export function ProfilePhoto({ pubkey, canPublish }: { pubkey: string; canPublish: boolean }) {
  const { t } = useT();
  const { toast } = useToast();
  const author = useAuthor(pubkey);
  const saveProfile = useSaveProfile();
  const upload = useUploadFile();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ blob: Blob; url: string } | undefined>(undefined);
  const busy = upload.isPending || saveProfile.isPending;
  const hasPhoto = Boolean(author.data?.metadata?.picture);

  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url); }, [draft]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      const blob = await prepareAvatar(file);
      setDraft({ blob, url: URL.createObjectURL(blob) });
    } catch {
      toast({ title: t('settings.profile.photo.unreadable'), variant: 'destructive' });
    }
  };

  const save = async () => {
    if (!draft) return;
    try {
      const tags = await upload.mutateAsync(new File([draft.blob], 'avatar.jpg', { type: 'image/jpeg' }));
      const url = tags.find(([n]) => n === 'url')?.[1] ?? tags[0]?.[1];
      if (!url) throw new Error('no url');
      await saveProfile.mutateAsync({ picture: url });
      setDraft(undefined);
      toast({ title: t('settings.profile.photo.saved') });
    } catch (e) {
      toast({ title: t('settings.profile.errorTitle'), description: (e as Error).message, variant: 'destructive' });
    }
  };

  const removePhoto = () =>
    saveProfile.mutate(
      { picture: undefined },
      {
        onSuccess: () => toast({ title: t('settings.profile.photo.removed') }),
        onError: (e) => toast({ title: t('settings.profile.errorTitle'), description: e.message, variant: 'destructive' }),
      },
    );

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4">
        {draft ? (
          <span className="relative inline-block size-14 shrink-0">
            <img src={draft.url} alt="" className="size-full rounded-full object-cover ring-1 ring-black/10" />
            <Identicon pubkey={pubkey} size={24} className="absolute -bottom-0.5 -end-0.5 ring-2 ring-card" />
          </span>
        ) : (
          <PersonAvatar pubkey={pubkey} size={56} />
        )}
        <div className="flex flex-wrap gap-2">
          {draft ? (
            <>
              <Button type="button" size="sm" onClick={save} disabled={busy || !canPublish}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {t('settings.profile.photo.save')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(undefined)} disabled={busy}>
                {t('settings.profile.photo.cancel')}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" size="sm" variant="outline" onClick={() => input.current?.click()} disabled={busy || !canPublish}>
                <Camera className="size-4" aria-hidden /> {hasPhoto ? t('settings.profile.photo.change') : t('settings.profile.photo.choose')}
              </Button>
              {hasPhoto && (
                <Button type="button" size="sm" variant="ghost" onClick={removePhoto} disabled={busy || !canPublish}>
                  {saveProfile.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
                  {t('settings.profile.photo.remove')}
                </Button>
              )}
            </>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      <p className="text-sm text-muted-foreground">{t('settings.profile.photo.hint')}</p>
      <p className="text-sm font-medium text-flag-ink">{t('settings.profile.photo.privacy')}</p>
    </div>
  );
}
