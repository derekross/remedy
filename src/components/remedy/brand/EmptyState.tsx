import type { ReactNode } from 'react';
import { Inbox, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/** Empty list, like iOS ContentUnavailableView: a quiet symbol, one sentence of direction, an optional action. */
export function EmptyState({
  children,
  action,
  icon: Icon = Inbox,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  /** A lucide icon. Defaults to an empty tray. */
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}>
      <Icon className="size-11 text-label-tertiary" strokeWidth={1.5} aria-hidden />
      <div className="max-w-sm type-subhead text-muted-foreground">{children}</div>
      {action}
    </div>
  );
}
