import { cn } from '@/lib/utils';

/** The pulsing green dot that marks links to the live Impact page. */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn('relative flex size-2.5 shrink-0', className)} aria-hidden>
      <span className="absolute inline-flex size-full rounded-full bg-verified-ink opacity-75 motion-safe:animate-ping" />
      <span className="relative inline-flex size-2.5 rounded-full bg-verified-ink" />
    </span>
  );
}
