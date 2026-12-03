import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Trust badges: an icon and a label in a pill. Each step up the trust ladder is more solid.
 *
 * - `perforated`  grey pill, accent icon: the AI checker's first pass (AI approved)
 * - `sticker`     tinted accent pill: a verified person (Verified pharmacist / member / Verified)
 * - `seal`        solid accent pill: the strongest check (Batch checked, Trust root)
 * - `flag`        solid red pill: never used for anything but Flagged
 * - `caution`     amber tint: "not yet" states (Not approved, Disputed)
 * - `plain`       grey, secondary label: waiting states
 *
 * Variant names are kept from the earlier theme so pages don't need to change.
 */
export type SealVariant = 'perforated' | 'sticker' | 'seal' | 'flag' | 'caution' | 'plain';

const VARIANTS: Record<SealVariant, string> = {
  perforated: 'bg-fill text-foreground [&_svg]:text-tint',
  sticker: 'bg-tint-soft text-secondary-foreground',
  seal: 'bg-primary text-primary-foreground',
  flag: 'bg-flag text-flag-foreground',
  caution: 'bg-caution-soft text-caution-ink',
  plain: 'bg-fill text-muted-foreground',
};

export function SealBadge({ variant, icon, children, className }: { variant: SealVariant; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      data-seal={variant}
      className={cn(
        'inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold leading-none has-[>svg]:ps-2 [&_svg]:size-[15px] [&_svg]:shrink-0',
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Seal with a tick (like SF "checkmark.seal.fill"): Batch checked. Uses currentColor. */
export function SealIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 2.75l2.35 1.7 2.9-.15.95 2.75 2.4 1.65-.85 2.8.85 2.8-2.4 1.65-.95 2.75-2.9-.15L12 21.25l-2.35-1.7-2.9.15-.95-2.75-2.4-1.65.85-2.8-.85-2.8 2.4-1.65.95-2.75 2.9.15z" />
      <path d="M8.75 12.1l2.25 2.25 4.25-4.6" />
    </svg>
  );
}

/** Viewfinder with a tick (like SF "checkmark.viewfinder"): the AI checker's mark. */
export function ScanIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5" />
      <path d="M8.5 12.25l2.4 2.4 4.6-5" />
    </svg>
  );
}

/** Cross in a circle (like SF "cross.circle"): a verified person. */
export function PharmacistIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.75v8.5M7.75 12h8.5" />
    </svg>
  );
}

/** Filled warning triangle with a cut-out mark (like SF "exclamationmark.triangle.fill"): Flagged. */
export function HazardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M10.27 3.5a2 2 0 0 1 3.46 0l8.27 14.5A2 2 0 0 1 20.27 21H3.73A2 2 0 0 1 2 18l8.27-14.5zM11 8.75a1 1 0 0 1 2 0v5a1 1 0 0 1-2 0zM12 15.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5z"
      />
    </svg>
  );
}
