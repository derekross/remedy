import { UserRound } from 'lucide-react';

import { cn } from '@/lib/utils';

import { ListIcon } from './List';
import { PharmacistIcon, SealIcon } from './SealBadge';

const STEPS = [
  {
    title: 'Trust root',
    body: 'A pharmacist the community knows vouches for the first verifiers.',
    icon: (
      <ListIcon tone="grey">
        <UserRound />
      </ListIcon>
    ),
  },
  {
    title: 'Verifiers',
    body: 'They check people in person and verify pharmacists and members.',
    icon: (
      <ListIcon tone="soft">
        <PharmacistIcon />
      </ListIcon>
    ),
  },
  {
    title: 'Batch checked',
    body: 'Verified pharmacists confirm packages are genuine. No company decides.',
    icon: (
      <ListIcon tone="tint">
        <SealIcon />
      </ListIcon>
    ),
  },
];

/** The three steps of trust as an inset grouped list; the icon tiles get more solid at each step. */
export function TrustLadder({ className }: { className?: string }) {
  return (
    <ol className={cn('ios-group', className)} data-inset="icon">
      {STEPS.map((s) => (
        <li key={s.title} className="flex items-start gap-3 px-4 py-3">
          {s.icon}
          <p className="type-subhead text-muted-foreground">
            <strong className="block type-headline text-foreground">{s.title}</strong>
            {s.body}
          </p>
        </li>
      ))}
    </ol>
  );
}
