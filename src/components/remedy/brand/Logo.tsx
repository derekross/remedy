import { cn } from '@/lib/utils';

/** The Remedy mark: a folded medicine carton with a blush tamper seal. */
export function CartonMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <path d="M5 10l11-5 11 5v13l-11 5-11-5z" className="fill-card stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M16 15l11-5v13l-11 5z" className="fill-band" />
      <path d="M5 10l11 5 11-5M16 15v13" fill="none" className="stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="10.5" cy="19.5" r="3.6" className="fill-blush stroke-ink" strokeWidth="1.2" />
    </svg>
  );
}

/** Mark + wordmark. Inherits text colour. `tile` sets the mark on a white card for coloured grounds. */
export function Logo({ className, tile }: { className?: string; tile?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-xl font-bold tracking-tight', className)}>
      {tile ? (
        <span className="flex size-9 items-center justify-center rounded-md bg-card">
          <CartonMark className="size-7" />
        </span>
      ) : (
        <CartonMark className="size-8" />
      )}
      Remedy
    </span>
  );
}
