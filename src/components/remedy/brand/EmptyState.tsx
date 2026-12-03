import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { BasketIllustration } from './BasketIllustration';

/** Empty list: the balcony basket, one sentence of direction, and an optional action. */
export function EmptyState({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-4 rounded-md border-[1.5px] border-dashed border-ink/40 bg-card px-6 py-8 text-center', className)}>
      <BasketIllustration className="max-w-[180px]" />
      <div className="max-w-sm text-muted-foreground">{children}</div>
      {action}
    </div>
  );
}
