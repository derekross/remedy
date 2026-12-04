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

/**
 * The wordmark: "Remedy" as one word, the R drawn as the pharmacy Rx sign: its leg runs
 * down into a black X below the line (the domain is rxemedy.net). Sized in em, so it
 * follows the surrounding font size; screen readers hear "Remedy".
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 500 178"
      role="img"
      aria-label="Remedy"
      overflow="visible"
      className={cn('h-[1.33em] w-auto shrink-0 translate-y-[0.16em] text-primary', className)}
      style={{ fontFamily: 'inherit', direction: 'ltr' }}
    >
      <defs>
        <clipPath id="rx-top"><rect x="-10" y="0" width="160" height="98" /></clipPath>
        <clipPath id="rx-bot"><rect x="-10" y="98" width="160" height="80" /></clipPath>
        <clipPath id="rx-crs"><rect x="-10" y="96" width="160" height="90" /></clipPath>
      </defs>
      <rect x="0" y="0" width="17" height="98" fill="currentColor" />
      <path d="M8,8.5 H46 A24,24 0 0 1 46,56.5 H8" fill="none" stroke="currentColor" strokeWidth="17" />
      <line x1="32" y1="50" x2="122" y2="178" stroke="currentColor" strokeWidth="17.5" clipPath="url(#rx-top)" />
      <line x1="32" y1="50" x2="122" y2="178" stroke="var(--rx-x, #000)" strokeWidth="17.5" clipPath="url(#rx-bot)" />
      <line x1="126" y1="88" x2="48" y2="190" stroke="var(--rx-x, #000)" strokeWidth="17.5" clipPath="url(#rx-crs)" />
      <text x="80" y="98" fontSize="134" fontWeight="700" letterSpacing="-3" fill="currentColor">emedy</text>
    </svg>
  );
}

/** Mark + wordmark. `tile` is accepted for compatibility; the mark is always a tile now. */
export function Logo({ className }: { className?: string; tile?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 type-headline', className)}>
      <CartonMark className="size-7" />
      <Wordmark />
    </span>
  );
}
