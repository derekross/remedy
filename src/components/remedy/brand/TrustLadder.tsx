import type { ReactNode } from 'react';
import { UserRound } from 'lucide-react';

import { useT, type Key } from '@/i18n';
import { cn } from '@/lib/utils';

import { ListIcon } from './List';
import { PharmacistIcon, SealIcon } from './SealBadge';

const STEPS: { title: Key; body: Key; icon: ReactNode }[] = [
  {
    title: 'trust.ladder.rootTitle',
    body: 'trust.ladder.rootBody',
    icon: (
      <ListIcon tone="grey">
        <UserRound />
      </ListIcon>
    ),
  },
  {
    title: 'trust.ladder.verifiersTitle',
    body: 'trust.ladder.verifiersBody',
    icon: (
      <ListIcon tone="soft">
        <PharmacistIcon />
      </ListIcon>
    ),
  },
  {
    title: 'trust.ladder.batchTitle',
    body: 'trust.ladder.batchBody',
    icon: (
      <ListIcon tone="tint">
        <SealIcon />
      </ListIcon>
    ),
  },
];

/** The three steps of trust as an inset grouped list; the icon tiles get more solid at each step. */
export function TrustLadder({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <ol className={cn('ios-group', className)} data-inset="icon">
      {STEPS.map((s) => (
        <li key={s.title} className="flex items-start gap-3 px-4 py-3">
          {s.icon}
          <p className="type-subhead text-muted-foreground">
            <strong className="block type-headline text-foreground">{t(s.title)}</strong>
            {t(s.body)}
          </p>
        </li>
      ))}
    </ol>
  );
}
