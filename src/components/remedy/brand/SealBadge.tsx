import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Badges are tamper seals: each step up in trust is more solid.
 *
 * - `perforated`  dashed outline, the AI checker's first pass (AI approved)
 * - `sticker`     blush sticker, a verified person (Verified pharmacist / member / Verified)
 * - `seal`        solid green seal, the strongest check (Batch checked, Trust root, Match)
 * - `flag`        solid red with a double ring; never used for anything but Flagged
 * - `caution`     amber outline for "not yet" states (Not approved, Disputed)
 * - `plain`       neutral outline for waiting states
 */
export type SealVariant = 'perforated' | 'sticker' | 'seal' | 'flag' | 'caution' | 'plain';

const VARIANTS: Record<SealVariant, string> = {
  perforated: 'bg-card text-foreground border-[1.5px] border-dashed border-ink',
  sticker: 'bg-blush text-blush-foreground border-[1.5px] border-ink dark:border-blush',
  seal: 'bg-band text-band-foreground border-[1.5px] border-band',
  flag: 'bg-flag text-flag-foreground font-bold ring-2 ring-flag ring-offset-2 ring-offset-card',
  caution: 'bg-caution-soft text-caution-ink border-[1.5px] border-caution-ink',
  plain: 'bg-card text-muted-foreground border-[1.5px] border-border',
};

export function SealBadge({ variant, icon, children, className }: { variant: SealVariant; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      data-seal={variant}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[4px] px-2 text-[13px] font-semibold leading-none [&_svg]:size-4 [&_svg]:shrink-0',
        VARIANTS[variant],
        variant === 'flag' && 'mx-[3px]',
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Scalloped seal with a tick: the Batch checked mark. Uses currentColor. */
export function SealIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3l2.2 1.6 2.7-.2.9 2.6 2.3 1.4-.8 2.6.8 2.6-2.3 1.4-.9 2.6-2.7-.2L12 21l-2.2-1.6-2.7.2-.9-2.6-2.3-1.4.8-2.6-.8-2.6 2.3-1.4.9-2.6 2.7.2z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}

/** Scan frame with a tick: the AI checker's mark. */
export function ScanIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3" />
      <path d="M8 12l3 3 5-6" />
    </svg>
  );
}

/** Pharmacy cross in a ring: a verified person. */
export function PharmacistIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

/** Warning triangle: Flagged. */
export function HazardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3.5l9.5 17h-19z" />
      <path d="M12 10v4.5M12 17.5v.01" />
    </svg>
  );
}
