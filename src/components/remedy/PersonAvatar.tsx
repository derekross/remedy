import { useState } from 'react';

import { Identicon } from '@/components/remedy/Identicon';
import { useAuthor } from '@/hooks/useAuthor';
import { isAllowedAvatarUrl } from '@/lib/remedy/avatar';
import { cn } from '@/lib/utils';

/** Below this size a photo is too small to recognise: show the identicon alone. */
const PHOTO_MIN = 28;

/**
 * Someone's picture: their profile photo when it's on Remedy's own Blossom
 * servers (see avatar.ts), otherwise their identicon. A photo always carries
 * the identicon as a corner badge, so two accounts using the same photo still
 * look different.
 */
export function PersonAvatar({ pubkey, size = 32, labelled = true, className }: { pubkey: string; size?: number; labelled?: boolean; className?: string }) {
  const showPhotos = size >= PHOTO_MIN;
  const author = useAuthor(showPhotos ? pubkey : undefined);
  const picture = author.data?.metadata?.picture;
  const [failed, setFailed] = useState<string | undefined>(undefined);
  const photo = showPhotos && isAllowedAvatarUrl(picture) && failed !== picture ? picture : undefined;

  if (!photo) return <Identicon pubkey={pubkey} size={size} labelled={labelled} className={className} />;
  const badge = Math.max(14, Math.round(size * 0.42));
  return (
    <span className={cn('relative inline-block shrink-0', className)} style={{ width: size, height: size }}>
      <img
        src={photo}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(photo)}
        className="size-full rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15"
      />
      <Identicon pubkey={pubkey} size={badge} labelled={labelled} className="absolute -bottom-0.5 -end-0.5 ring-2 ring-card" />
    </span>
  );
}
