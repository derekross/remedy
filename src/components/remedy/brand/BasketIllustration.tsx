import { cn } from '@/lib/utils';

/**
 * A neighbour lowering a basket from the balcony with a sealed medicine box in it.
 * Used for empty states. The basket drops in once (motion-safe only).
 */
export function BasketIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" className={cn('h-auto w-full max-w-[220px]', className)} aria-hidden="true">
      {/* Wall and arched windows */}
      <rect x="18" y="0" width="182" height="62" className="fill-muted" />
      <path d="M40 62V34a18 18 0 0 1 36 0v28z" className="fill-blush stroke-ink" strokeWidth="1.5" />
      <path d="M130 62V34a18 18 0 0 1 36 0v28z" className="fill-card stroke-ink" strokeWidth="1.5" />
      <path d="M148 16v46M130 40h36" className="stroke-ink" strokeWidth="1.2" />
      {/* Balcony */}
      <rect x="10" y="60" width="110" height="8" rx="2" className="fill-ink" />
      <path d="M20 68v18M38 68v18M56 68v18M74 68v18M92 68v18M110 68v18" className="stroke-ink" strokeWidth="2.5" />
      <rect x="10" y="84" width="110" height="5" rx="2" className="fill-ink" />
      {/* Rope, basket and box */}
      <g className="basket-drop">
        <path d="M98 68q-4 34 0 58" fill="none" className="stroke-ink" strokeWidth="1.8" />
        <path d="M98 126l-20 10M98 126l20 10" className="stroke-ink" strokeWidth="1.5" />
        <rect x="86" y="118" width="24" height="18" rx="2" className="fill-card stroke-ink" strokeWidth="1.8" />
        <path d="M98 121v12M92 127h12" className="stroke-band" strokeWidth="2.6" />
        <path d="M74 134h48l-6 24H80z" className="fill-band stroke-ink" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M78 142h40M80 150h36" className="stroke-band-foreground" strokeWidth="1.2" opacity="0.6" />
      </g>
    </svg>
  );
}
