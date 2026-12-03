import { cn } from '@/lib/utils';

/**
 * The Remedy mark: a white pharmacy cross on an emerald app-icon tile.
 * Same drawing as public/icon.svg.
 */
export function CartonMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="7.5" className="fill-primary" />
      <path
        d="M13.25 7.5h5.5a1 1 0 0 1 1 1v4.75h4.75a1 1 0 0 1 1 1v5.5a1 1 0 0 1-1 1h-4.75v4.75a1 1 0 0 1-1 1h-5.5a1 1 0 0 1-1-1v-4.75H7.5a1 1 0 0 1-1-1v-5.5a1 1 0 0 1 1-1h4.75V8.5a1 1 0 0 1 1-1z"
        className="fill-primary-foreground"
      />
    </svg>
  );
}

/** Mark + wordmark. Inherits text colour. `tile` is accepted for compatibility; the mark is always a tile now. */
export function Logo({ className }: { className?: string; tile?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 type-headline', className)}>
      <CartonMark className="size-7" />
      Remedy
    </span>
  );
}
