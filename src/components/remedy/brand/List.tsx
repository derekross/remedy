import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * iOS inset grouped list.
 *
 *   <ListSection header="Account" footer="Only you can see this.">
 *     <ListRow icon={<ListIcon tone="tint"><KeyRound /></ListIcon>} title="Back up key" to="/settings#key" />
 *     <ListRow title="Theme" detail="System" onClick={...} />
 *   </ListSection>
 *
 * Rows are separated by inset hairlines. Rows that navigate get a chevron,
 * mirrored in right-to-left pages.
 */
export function ListSection({
  header,
  footer,
  children,
  className,
  insetIcon,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Rows start with a ListIcon: indent separators past it. */
  insetIcon?: boolean;
}) {
  return (
    <section className={cn('space-y-1.5', className)}>
      {header && <h2 className="px-4 type-footnote text-muted-foreground">{header}</h2>}
      <div className="ios-group" data-inset={insetIcon ? 'icon' : undefined}>
        {children}
      </div>
      {footer && <div className="px-4 type-footnote text-muted-foreground">{footer}</div>}
    </section>
  );
}

const TONES = {
  tint: 'bg-primary text-primary-foreground',
  soft: 'bg-tint-soft text-tint',
  grey: 'bg-[#8e8e93] text-white',
  flag: 'bg-flag text-flag-foreground',
  caution: 'bg-caution-soft text-caution-ink',
} as const;

/** Rounded-square icon tile that leads a row, like the icons in iOS Settings. */
export function ListIcon({ tone = 'tint', children, className }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) {
  return (
    <span className={cn('flex size-[30px] shrink-0 items-center justify-center rounded-[7px] [&_svg]:size-[18px]', TONES[tone], className)} aria-hidden>
      {children}
    </span>
  );
}

/** Right-pointing chevron that flips in RTL. */
export function Chevron({ className }: { className?: string }) {
  return <ChevronRight className={cn('size-[18px] shrink-0 text-label-tertiary rtl:-scale-x-100', className)} strokeWidth={2.5} aria-hidden />;
}

export function ListRow({
  icon,
  title,
  subtitle,
  detail,
  to,
  href,
  onClick,
  chevron,
  destructive,
  children,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Trailing value (e.g. "On", a count). */
  detail?: ReactNode;
  /** In-app link. Adds a chevron. */
  to?: string;
  /** External link. Adds a chevron. */
  href?: string;
  onClick?: () => void;
  /** Force the chevron on or off. */
  chevron?: boolean;
  /** Red title, for actions like "Log out". */
  destructive?: boolean;
  /** Trailing control (Switch, Button) instead of a detail. */
  children?: ReactNode;
  className?: string;
}) {
  const interactive = Boolean(to || href || onClick);
  const showChevron = chevron ?? Boolean(to || href);
  const body = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className={cn('block type-body', destructive && 'text-destructive')}>{title}</span>
        {subtitle && <span className="block type-footnote text-muted-foreground">{subtitle}</span>}
      </span>
      {detail && <span className="shrink-0 type-body text-muted-foreground">{detail}</span>}
      {children}
      {showChevron && <Chevron />}
    </>
  );
  const cls = cn(
    'flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-start',
    interactive && 'transition-colors hover:bg-accent/60 active:bg-accent focus-visible:outline-none focus-visible:bg-accent',
    className,
  );
  if (to) return <Link to={to} className={cls}>{body}</Link>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}
