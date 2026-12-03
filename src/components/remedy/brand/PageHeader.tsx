import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Page title printed like a carton face: the English name large on the left,
 * the Arabic name on the right (stacked on narrow screens), with optional
 * intro copy and actions underneath.
 */
export function PageHeader({
  title,
  titleAr,
  children,
  className,
}: {
  title: ReactNode;
  titleAr?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('mb-6 space-y-3', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b-[1.5px] border-ink pb-3">
        <h1 className="text-[2rem] font-bold leading-[1.05] tracking-[-0.02em] text-balance sm:text-[2.5rem]">{title}</h1>
        {titleAr && (
          <p lang="ar" dir="rtl" className="text-xl font-medium text-muted-foreground sm:text-2xl">
            {titleAr}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}
