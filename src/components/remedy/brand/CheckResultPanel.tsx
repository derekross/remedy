import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

/** Filled emerald circle with a tick: the package passed the AI check. */
export function ApprovedSeal({ className }: { className?: string }) {
  return (
    <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground seal-press', className)} aria-hidden>
      <Check className="size-7" strokeWidth={3} />
    </span>
  );
}

/** Amber circle with an exclamation mark: the package did not pass. */
export function BrokenSeal({ className }: { className?: string }) {
  return (
    <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-full bg-caution-soft text-caution-ink', className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M12 6v8" />
        <path d="M12 18.5v.01" />
      </svg>
    </span>
  );
}

/**
 * The AI checker's answer as a grouped section: symbol, verdict (already translated
 * by the page), then whatever detail the page passes in under a hairline.
 * `titleAr` is optional and no longer passed: pages show one language at a time.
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
    <div role={approved ? 'status' : 'alert'} className={cn('overflow-hidden rounded-[12px] bg-card', className)}>
      <div className="flex items-center gap-4 p-4">
        {approved ? <ApprovedSeal /> : <BrokenSeal />}
        <div className="min-w-0">
          <p className={cn('type-title-2', approved ? 'text-tint' : 'text-caution-ink')}>{title}</p>
          {subtitle && <p className="type-callout">{subtitle}</p>}
          {titleAr && (
            <p lang="ar" dir="rtl" className="mt-0.5 type-subhead text-muted-foreground">
              {titleAr}
            </p>
          )}
        </div>
      </div>
      {children && <div className="hairline-t mx-4 space-y-3 py-4">{children}</div>}
    </div>
  );
}
