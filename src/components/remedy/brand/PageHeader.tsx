import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

import { useT } from '@/i18n';
import { cn } from '@/lib/utils';

/**
 * iOS navigation: an optional "‹ Back" row with a status pill, then the large
 * title, optional intro copy and actions.
 */
export function PageHeader({
  title,
  eyebrow,
  back,
  pill,
  children,
  className,
}: {
  title: ReactNode;
  /** @deprecated One language on screen at a time; ignored. */
  titleAr?: string;
  /** Small line above the title, e.g. "When shelves empty". */
  eyebrow?: ReactNode;
  /** Where "‹ Back" goes. Omit on top-level screens. */
  back?: string;
  /** Status pill on the right of the back row (Ready, Approx, Sealed…). */
  pill?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { t } = useT();
  return (
    <section className={cn('mb-6 space-y-3', className)}>
      {(back || pill) && (
        <div className="-mx-1 flex min-h-11 items-center justify-between">
          {back ? (
            <Link
              to={back}
              className="inline-flex items-center rounded-full py-1 pe-2 text-[17px] text-tint hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="size-6 rtl:-scale-x-100" strokeWidth={2.4} aria-hidden />
              {t('common.back')}
            </Link>
          ) : <span />}
          {pill}
        </div>
      )}
      <div>
        {eyebrow && <p className="type-subhead font-medium text-muted-foreground">{eyebrow}</p>}
        <h1 className="type-large-title text-balance sm:text-[2.5rem]">{title}</h1>
      </div>
      {children}
    </section>
  );
}

/** Small rounded status label, iOS style. */
export function Pill({ tone = 'blue', children, className }: { tone?: 'blue' | 'green' | 'gray' | 'red' | 'amber'; children: ReactNode; className?: string }) {
  const tones = {
    blue: 'bg-tint-soft text-tint',
    green: 'bg-verified-soft text-verified-ink',
    gray: 'bg-fill text-muted-foreground',
    red: 'bg-flag-soft text-flag-ink',
    amber: 'bg-caution-soft text-caution-ink',
  } as const;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tracking-wide [&_svg]:size-3.5', tones[tone], className)}>
      {children}
    </span>
  );
}
