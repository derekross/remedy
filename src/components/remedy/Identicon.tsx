import { useMemo } from 'react';
import { nip19 } from 'nostr-tools';

import { identiconSpec } from '@/lib/remedy/identicon';
import { useT } from '@/i18n';
import { cn } from '@/lib/utils';

/**
 * A different picture for every account, so two people never look the same
 * even with no name or profile (one-time keys included). Decorative next to a
 * name; pass `labelled` when it stands alone so screen readers hear the npub.
 */
export function Identicon({ pubkey, size = 24, labelled = false, className }: { pubkey: string; size?: number; labelled?: boolean; className?: string }) {
  const { t } = useT();
  const spec = useMemo(() => identiconSpec(pubkey), [pubkey]);
  const label = useMemo(() => {
    if (!labelled) return undefined;
    try {
      const n = nip19.npubEncode(pubkey);
      return t('common.identicon', { npub: `${n.slice(0, 9)}…${n.slice(-4)}` });
    } catch {
      return undefined;
    }
  }, [labelled, pubkey, t]);
  const fg = `hsl(${spec.hue} ${spec.saturation}% ${spec.lightness}%)`;
  const bg = `hsl(${spec.hue} 70% 93%)`;
  return (
    <svg
      viewBox="0 0 7 7"
      width={size}
      height={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('inline-block shrink-0 rounded-[28%] ring-1 ring-black/10 dark:ring-white/15', className)}
      style={{ background: bg }}
      shapeRendering="crispEdges"
    >
      {spec.cells.map((on, i) =>
        on ? <rect key={i} x={1 + (i % 5)} y={1 + Math.floor(i / 5)} width={1} height={1} fill={fg} /> : null,
      )}
    </svg>
  );
}
