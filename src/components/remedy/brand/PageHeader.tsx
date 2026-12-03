import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Large title, iOS style. The English title in Large Title weight, the Arabic
 * name under it in a secondary colour, then optional intro copy and actions.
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
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 className="type-large-title text-balance sm:text-[2.5rem]">{title}</h1>
        {titleAr && (
          <p lang="ar" dir="rtl" className="type-title-3 font-medium text-muted-foreground">
            {titleAr}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}
