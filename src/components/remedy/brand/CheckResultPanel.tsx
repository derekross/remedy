import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** Big green seal: the package passed the AI check. */
export function ApprovedSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={cn('size-16 shrink-0 seal-press', className)} aria-hidden="true">
      <path
        d="M40 4l7 5 9-1 3 8 8 5-3 8 3 8-8 5-3 8-9-1-7 5-7-5-9 1-3-8-8-5 3-8-3-8 8-5 3-8 9 1z"
        transform="translate(0 6) scale(1 0.92)"
        className="fill-band"
      />
      <path d="M27 40l9 9 17-19" fill="none" className="stroke-band-foreground" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Perforated seal with a red tear: the package did not pass. */
export function BrokenSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={cn('size-16 shrink-0', className)} aria-hidden="true">
      <circle cx="40" cy="40" r="30" fill="none" className="stroke-ink" strokeWidth="4" strokeDasharray="10 6" />
      <path d="M52 18L38 40l10 2-14 22" fill="none" className="stroke-flag" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The AI checker's answer, printed as a panel: seal, verdict (already translated
 * by the page), then whatever detail the page passes in. `titleAr` is optional and
 * no longer passed: pages show one language at a time.
 */
export function CheckResultPanel({
  approved,
  title,
  titleAr,
  subtitle,
  children,
  className,
}: {
  approved: boolean;
  title: string;
  titleAr?: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={approved ? 'status' : 'alert'}
      className={cn('overflow-hidden rounded-md border-2 bg-card', approved ? 'border-band' : 'border-ink', className)}
    >
      <div className="flex items-center gap-4 p-4">
        {approved ? <ApprovedSeal /> : <BrokenSeal />}
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-tight">{title}</p>
          {subtitle && <p className="text-lg font-medium leading-snug">{subtitle}</p>}
          {titleAr && (
            <p lang="ar" dir="rtl" className="mt-1 text-base">
              {titleAr}
            </p>
          )}
        </div>
      </div>
      {children && (
        <div className={cn('space-y-3 border-t-[1.5px] p-4', approved ? 'border-band' : 'border-ink bg-blush text-blush-foreground')}>{children}</div>
      )}
    </div>
  );
}
