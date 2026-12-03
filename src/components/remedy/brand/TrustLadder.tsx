import type { ReactNode } from 'react';

import { useT, type Key } from '@/i18n';
import { cn } from '@/lib/utils';

import { PharmacistIcon, SealIcon } from './SealBadge';

const STEPS: { title: Key; body: Key; mark: ReactNode }[] = [
  {
    title: 'trust.ladder.rootTitle',
    body: 'trust.ladder.rootBody',
    mark: <span className="flex size-10 items-center justify-center rounded-full bg-ink text-sm font-bold text-background">R</span>,
  },
  {
    title: 'trust.ladder.verifiersTitle',
    body: 'trust.ladder.verifiersBody',
    mark: (
      <span className="flex size-10 items-center justify-center rounded-full border-2 border-ink bg-blush text-blush-foreground">
        <PharmacistIcon className="size-5" />
      </span>
    ),
  },
  {
    title: 'trust.ladder.batchTitle',
    body: 'trust.ladder.batchBody',
    mark: (
      <span className="flex size-10 items-center justify-center rounded-full bg-band text-band-foreground">
        <SealIcon className="size-6" />
      </span>
    ),
  },
];

/** The three steps of trust, drawn as a chain of seals joined by one printed rule. */
export function TrustLadder({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <ol className={cn('relative grid gap-3 sm:grid-cols-3 sm:gap-4', className)}>
      <span aria-hidden className="absolute start-5 top-5 bottom-5 w-0.5 bg-ink sm:inset-x-5 sm:top-5 sm:bottom-auto sm:h-0.5 sm:w-auto" />
      {STEPS.map((s) => (
        <li key={s.title} className="relative flex gap-3 sm:flex-col sm:gap-2">
          {s.mark}
          <p className="text-sm leading-snug">
            <strong className="block text-base font-semibold">{t(s.title)}</strong>
            {t(s.body)}
          </p>
        </li>
      ))}
    </ol>
  );
}
