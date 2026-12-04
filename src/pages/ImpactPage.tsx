import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Check, Copy, HandHeart, Maximize, MapPin, Minimize, PackageCheck, Search, ShieldCheck } from 'lucide-react';

import { Logo } from '@/components/remedy/brand/Logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { QRCodeCanvas } from '@/components/ui/qrcode';
import { Skeleton } from '@/components/ui/skeleton';
import { useImpact, impactFilters } from '@/hooks/useImpact';
import { LANGUAGES, LanguageSwitcher, useT } from '@/i18n';
import { findArea } from '@/lib/remedy/areas';
import { REMEDY_RELAYS } from '@/lib/remedy/feed';
import type { AreaCell } from '@/lib/remedy/geo';
import type { ImpactItem, ImpactStats } from '@/lib/remedy/impact';
import { medicineNames } from '@/lib/remedy/medicineName';
import { isNativeApp } from '@/lib/remedy/native';
import { cn } from '@/lib/utils';

const AreaMap = lazy(() => import('@/components/remedy/AreaMap'));

const LEBANON: [[number, number], [number, number]] = [[33.0, 35.0], [34.7, 36.7]];
const WORLD: [[number, number], [number, number]] = [[-40, -125], [62, 125]];
const PUBLIC_ORIGIN = 'https://rxemedy.net';

const card = 'rounded-[28px] border-0 bg-card shadow-[0_1px_0_rgba(0,0,0,0.04),0_12px_40px_-24px_rgba(0,64,140,0.35)]';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts from the last shown value to the new one, so live updates tick up instead of jumping. */
function useCountUp(target: number, durationMs = 1100) {
  const [value, setValue] = useState(0);
  const shown = useRef(0);
  const reduce = prefersReducedMotion();
  useEffect(() => {
    if (reduce) return;
    let frame = 0;
    const from = shown.current;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      shown.current = Math.round(from + (target - from) * eased);
      setValue(shown.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, reduce]);
  return reduce ? target : value;
}

function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[13px] font-semibold uppercase tracking-[0.08em] text-tint', className)}>{children}</p>;
}

function StatCard({ label, value, hint, icon: Icon, tone }: {
  label: string;
  value: number;
  hint: string;
  icon: typeof PackageCheck;
  tone: 'blue' | 'orange' | 'green' | 'neutral';
}) {
  const shown = useCountUp(value);
  const { lang } = useT();
  const tones = {
    blue: 'from-primary/15',
    orange: 'from-[var(--impact-need)]/20',
    green: 'from-verified-ink/15',
    neutral: 'from-foreground/5',
  };
  const icons = {
    blue: 'bg-primary text-primary-foreground',
    orange: 'bg-[var(--impact-need)] text-white',
    green: 'bg-verified-ink text-white',
    neutral: 'bg-foreground text-background',
  };
  return (
    <Card className={cn(card, 'bg-gradient-to-br to-card to-70%', tones[tone])}>
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[14px] font-semibold leading-tight text-muted-foreground sm:text-[15px]">{label}</p>
          <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full sm:size-9', icons[tone])}>
            <Icon className="size-4 sm:size-[18px]" aria-hidden />
          </span>
        </div>
        <p className="mt-3 text-[40px] font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-[56px]" aria-live="polite">
          {shown.toLocaleString(LANGUAGES[lang].locale)}
        </p>
        <p className="mt-3 text-[13px] leading-snug text-muted-foreground sm:text-[15px]">{hint}</p>
      </CardContent>
    </Card>
  );
}

function useRelativeTime() {
  const { lang } = useT();
  return useMemo(() => {
    const rtf = new Intl.RelativeTimeFormat(LANGUAGES[lang].locale, { numeric: 'auto', style: 'short' });
    return (at: number, now: number) => {
      const s = Math.max(0, now - at);
      if (s < 60) return rtf.format(0, 'second');
      if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute');
      if (s < 86400) return rtf.format(-Math.floor(s / 3600), 'hour');
      return rtf.format(-Math.floor(s / 86400), 'day');
    };
  }, [lang]);
}

/** An area name in the reader's language: preset areas are translated, searched towns shown as posted. */
function usePlaceName() {
  const { pick } = useT();
  return useCallback((name: string | undefined) => {
    if (!name) return undefined;
    const a = findArea(name);
    return a ? pick({ en: a.name, ar: a.nameAr, fr: a.nameFr }) : name;
  }, [pick]);
}

function Feed({ items, fresh, now }: { items: ImpactItem[]; fresh: Set<string>; now: number }) {
  const { t, pick } = useT();
  const ago = useRelativeTime();
  const place = usePlaceName();
  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed px-4 py-10 text-center text-muted-foreground">{t('impact.feed.empty')}</p>;
  }
  return (
    <ol className="space-y-2" aria-live="polite">
      {items.map((item) => {
        const label = item.kind === 'posted'
          ? t(item.type === 'offer' ? 'impact.feed.offer' : 'impact.feed.need')
          : t(item.type === 'offer' ? 'impact.feed.given' : 'impact.feed.received');
        const isNew = fresh.has(item.key);
        const Icon = item.kind === 'closed' ? HandHeart : item.type === 'offer' ? PackageCheck : Search;
        return (
          <li
            key={item.key}
            className={cn(
              'flex items-center gap-3 rounded-2xl bg-fill/60 px-3 py-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-500',
              isNew && 'bg-tint-soft ring-1 ring-primary/30',
            )}
          >
            <span
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full',
                item.kind === 'closed' ? 'bg-verified-ink text-white' : item.type === 'offer' ? 'bg-primary text-primary-foreground' : 'bg-[var(--impact-need)] text-white',
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold" dir="auto">{pick(medicineNames(item))}</p>
              <p className="truncate text-[14px] text-muted-foreground">
                {label} · <MapPin className="inline size-3.5 -translate-y-px" aria-hidden /> {place(item.area) ?? t('impact.feed.somewhere')}
              </p>
            </div>
            <div className="shrink-0 text-end">
              {isNew && <span className="block text-[12px] font-bold uppercase tracking-wide text-tint">{t('impact.feed.new')}</span>}
              <span className="text-[13px] tabular-nums text-muted-foreground">{ago(item.at, now)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Growth({ timeline }: { timeline: ImpactStats['timeline'] }) {
  const { t, lang } = useT();
  const config = {
    offers: { label: t('impact.growth.offers'), color: 'var(--primary)' },
    needs: { label: t('impact.growth.needs'), color: 'var(--impact-need)' },
  } satisfies ChartConfig;
  const fmt = useMemo(
    () => new Intl.DateTimeFormat(LANGUAGES[lang].locale, timeline.unit === 'hour' ? { hour: 'numeric' } : { month: 'short', day: 'numeric' }),
    [lang, timeline.unit],
  );
  const data = useMemo(() => timeline.buckets.map((b) => ({ ...b, label: fmt.format(b.at * 1000) })), [timeline.buckets, fmt]);
  if (data.length < 2) return <p className="py-10 text-center text-muted-foreground">{t('impact.growth.empty')}</p>;
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full" dir="ltr">
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="impact-offers" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-offers)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--color-offers)" stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id="impact-needs" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-needs)" stopOpacity={0.5} />
            <stop offset="100%" stopColor="var(--color-needs)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={32} />
        <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area dataKey="needs" type="monotone" stackId="a" stroke="var(--color-needs)" strokeWidth={2} fill="url(#impact-needs)" isAnimationActive={!prefersReducedMotion()} />
        <Area dataKey="offers" type="monotone" stackId="a" stroke="var(--color-offers)" strokeWidth={2.5} fill="url(#impact-offers)" isAnimationActive={!prefersReducedMotion()} />
      </AreaChart>
    </ChartContainer>
  );
}

function Medicines({ items }: { items: ImpactStats['medicines'] }) {
  const { pick } = useT();
  const max = items[0]?.count ?? 1;
  return (
    <ol className="space-y-4">
      {items.map((m, i) => (
        <li key={m.ingredient}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[16px]">
            <span className="truncate font-semibold" dir="auto">{pick(medicineNames(m))}</span>
            <span className="tabular-nums text-muted-foreground">{m.count}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-fill">
            <div
              className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-out"
              style={{ width: `${Math.max(6, (m.count / max) * 100)}%`, opacity: 1 - i * 0.12 }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the text is on screen to select by hand.
    }
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[14px] font-semibold text-white/70">{label}</p>
        <Button size="sm" variant="ghost" onClick={copy} className="h-8 rounded-full text-white hover:bg-white/10 hover:text-white">
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? t('impact.verify.copied') : t('impact.verify.copy')}
        </Button>
      </div>
      <pre dir="ltr" className="overflow-x-auto whitespace-pre-wrap break-all rounded-2xl bg-white/10 p-4 text-start font-mono text-[13px] leading-relaxed text-white">{text}</pre>
    </div>
  );
}

function Verify() {
  const { t } = useT();
  const filters = impactFilters().map((f) => JSON.stringify(f)).join('\n');
  const command = `nak req -k 30402 -t t=medex-have -t t=medex-need -l 2000 ${REMEDY_RELAYS[0].replace(/\/$/, '')}`;
  return (
    <section className="rounded-[32px] bg-[#1d1d1f] p-6 text-white sm:p-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start">
        <div>
          <ShieldCheck className="size-10 text-[#64d2ff]" aria-hidden />
          <h2 className="mt-4 text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-[40px]">{t('impact.verify.title')}</h2>
          <p className="mt-4 text-[18px] leading-relaxed text-white/70">{t('impact.verify.lead')}</p>
          <p className="mt-6 text-[14px] font-semibold text-white/70">{t('impact.verify.relays')}</p>
          <ul dir="ltr" className="mt-2 flex flex-wrap gap-2">
            {REMEDY_RELAYS.map((r) => (
              <li key={r} className="rounded-full bg-white/10 px-3 py-1 font-mono text-[13px]">{r.replace(/^wss:\/\//, '').replace(/\/$/, '')}</li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 space-y-5">
          <CopyBlock label={t('impact.verify.filter')} text={filters} />
          <CopyBlock label={t('impact.verify.command')} text={command} />
        </div>
      </div>
    </section>
  );
}

function useFullscreen() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const supported = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  return { on, toggle, supported };
}

function LoadingGrid() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-[28px] sm:h-44" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <Skeleton className="h-[460px] rounded-[28px]" />
        <Skeleton className="h-[460px] rounded-[28px]" />
      </div>
    </div>
  );
}

export default function ImpactPage() {
  const { t, lang, pick } = useT();
  useSeoMeta({ title: t('impact.seo.title'), description: t('impact.seo.description') });
  const { stats, isLoading, isError, live, fresh, now, devMode } = useImpact();
  const fs = useFullscreen();
  const place = usePlaceName();
  const [focus, setFocus] = useState<'lebanon' | 'world'>('lebanon');

  const joinUrl = `${isNativeApp ? PUBLIC_ORIGIN : window.location.origin}/need`;

  // Cells that got a new listing while the page was open pulse on the map.
  const pulse = useMemo(() => {
    const s = new Set<string>();
    for (const i of stats?.recent ?? []) if (fresh.has(i.key) && i.cell) s.add(i.cell);
    return s;
  }, [stats, fresh]);

  const cellLabel = useCallback(
    (c: AreaCell) => t('impact.map.cell', {
      place: c.area ? pick({ en: c.area.name, ar: c.area.nameAr, fr: c.area.nameFr }) : place(c.name) ?? c.geohash,
      offers: c.offers,
      needs: c.needs,
    }),
    [t, pick, place],
  );
  const noop = useCallback(() => undefined, []);

  const since = stats?.since
    ? new Intl.DateTimeFormat(LANGUAGES[lang].locale, { month: 'long', day: 'numeric', year: 'numeric' }).format(stats.since * 1000)
    : undefined;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 bar-material hairline-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6">
          <Link to="/" className="rounded-lg py-1 pe-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t('common.nav.home')}>
            <Logo />
          </Link>
          <span
            className={cn(
              'ms-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold',
              live ? 'bg-verified-ink/10 text-verified-ink' : 'bg-fill text-muted-foreground',
            )}
          >
            <span className="relative flex size-2.5">
              {live && <span className="absolute inline-flex size-full rounded-full bg-verified-ink opacity-75 motion-safe:animate-ping" />}
              <span className={cn('relative inline-flex size-2.5 rounded-full', live ? 'bg-verified-ink' : 'bg-muted-foreground')} />
            </span>
            {live ? t('impact.status.live') : t('impact.status.connecting')}
          </span>
          <div className="ms-auto flex items-center gap-1">
            {fs.supported && (
              <Button variant="ghost" size="icon" onClick={fs.toggle} className="size-11 rounded-full text-tint hover:bg-tint-soft hover:text-tint" aria-label={fs.on ? t('impact.actions.exitFullscreen') : t('impact.actions.fullscreen')} title={fs.on ? t('impact.actions.exitFullscreen') : t('impact.actions.fullscreen')}>
                {fs.on ? <Minimize className="size-5" aria-hidden /> : <Maximize className="size-5" aria-hidden />}
              </Button>
            )}
            <LanguageSwitcher className="text-tint hover:bg-tint-soft hover:text-tint" />
            <Button asChild className="ms-1 hidden rounded-full font-semibold sm:inline-flex">
              <Link to="/browse">{t('impact.actions.open')}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-700">
          <Eyebrow>{t('impact.eyebrow')}{since ? ` · ${t('impact.since', { date: since })}` : ''}</Eyebrow>
          <h1 className="mt-2 text-[44px] font-bold leading-[1.04] tracking-[-0.035em] rtl:leading-[1.3] rtl:tracking-normal sm:text-[64px]">
            {t('impact.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">{t('impact.lead')}</p>
          {devMode && <p className="mt-3 text-[15px] font-semibold text-caution-ink">{t('impact.devMode')}</p>}
        </div>

        <div className="mt-8 sm:mt-10">
          {isError && (
            <Card className="border-dashed">
              <CardContent className="px-8 py-12 text-center">
                <p className="mx-auto max-w-sm text-muted-foreground">{t('impact.error')}</p>
              </CardContent>
            </Card>
          )}
          {isLoading && <LoadingGrid />}
          {stats && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 [&>*]:min-w-0">
                <StatCard tone="blue" icon={PackageCheck} label={t('impact.stats.offers.label')} value={stats.offers} hint={t('impact.stats.offers.hint')} />
                <StatCard tone="orange" icon={Search} label={t('impact.stats.needs.label')} value={stats.needs} hint={t('impact.stats.needs.hint')} />
                <StatCard tone="green" icon={HandHeart} label={t('impact.stats.closed.label')} value={stats.closed} hint={t('impact.stats.closed.hint')} />
                <StatCard tone="neutral" icon={MapPin} label={t('impact.stats.areas.label')} value={stats.areas} hint={t('impact.stats.areas.hint', { count: stats.lebanon })} />
              </div>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] [&>*]:min-w-0">
                <Card className={cn(card, 'overflow-hidden')}>
                  <CardContent className="flex h-full flex-col p-4 sm:p-5">
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
                      <div>
                        <h2 className="text-[22px] font-bold tracking-[-0.01em]">{t('impact.map.title')}</h2>
                        <p className="text-[15px] text-muted-foreground">{t('impact.map.hint')}</p>
                      </div>
                      <div className="inline-flex rounded-full bg-fill p-1" role="group" aria-label={t('impact.map.title')}>
                        {(['lebanon', 'world'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            aria-pressed={focus === f}
                            onClick={() => setFocus(f)}
                            className={cn(
                              'rounded-full px-4 py-1.5 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              focus === f ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {t(f === 'lebanon' ? 'impact.map.lebanon' : 'impact.map.world')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Suspense fallback={<Skeleton className="min-h-[380px] flex-1 rounded-2xl" />}>
                      <AreaMap
                        cells={stats.cells}
                        label={cellLabel}
                        onSelect={noop}
                        pulse={pulse}
                        focus={focus === 'lebanon' ? LEBANON : WORLD}
                        className="remedy-map isolate min-h-[380px] flex-1 overflow-hidden rounded-2xl sm:min-h-[440px]"
                      />
                    </Suspense>
                  </CardContent>
                </Card>

                <Card className={card}>
                  <CardContent className="p-5">
                    <h2 className="mb-4 flex items-center gap-2 text-[22px] font-bold tracking-[-0.01em]">{t('impact.feed.title')}</h2>
                    <Feed items={stats.recent} fresh={fresh} now={now} />
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
                <Card className={card}>
                  <CardContent className="p-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h2 className="text-[22px] font-bold tracking-[-0.01em]">{t('impact.growth.title')}</h2>
                      <div className="flex gap-3 text-[13px] font-semibold">
                        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" aria-hidden />{t('impact.growth.offers')}</span>
                        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--impact-need)]" aria-hidden />{t('impact.growth.needs')}</span>
                      </div>
                    </div>
                    <Growth timeline={stats.timeline} />
                  </CardContent>
                </Card>

                <Card className={card}>
                  <CardContent className="p-5">
                    <h2 className="mb-5 text-[22px] font-bold tracking-[-0.01em]">{t('impact.medicines.title')}</h2>
                    <Medicines items={stats.medicines} />
                  </CardContent>
                </Card>

                <div className="grid gap-4">
                  <Card className={cn(card, 'bg-gradient-to-br from-verified-ink/12 to-card to-70%')}>
                    <CardContent className="p-5">
                      <h2 className="flex items-center gap-2 text-[22px] font-bold tracking-[-0.01em]">
                        <ShieldCheck className="size-6 text-verified-ink" aria-hidden />
                        {t('impact.trust.title')}
                      </h2>
                      <ul className="mt-3 space-y-1.5 text-[16px] font-semibold">
                        <li>{t('impact.trust.ai', { count: stats.offers })}</li>
                        {stats.registered > 0 && <li>{t('impact.trust.moph', { count: stats.registered })}</li>}
                      </ul>
                      <p className="mt-2 text-[15px] text-muted-foreground">{t('impact.trust.note')}</p>
                    </CardContent>
                  </Card>
                  <Card className={card}>
                    <CardContent className="flex items-center gap-4 p-5">
                      <div className="shrink-0 rounded-2xl bg-white p-2 ring-1 ring-black/5" role="img" aria-label={t('impact.qr.label', { url: joinUrl })}>
                        <QRCodeCanvas value={joinUrl} size={112} className="block size-28" />
                      </div>
                      <div>
                        <h2 className="text-[20px] font-bold tracking-[-0.01em]">{t('impact.qr.title')}</h2>
                        <p className="mt-1 text-[15px] leading-snug text-muted-foreground">{t('impact.qr.lead')}</p>
                        <p dir="ltr" className="mt-1 text-[13px] font-semibold text-tint">{joinUrl.replace(/^https?:\/\//, '')}</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>

              <div className="pt-4">
                <Verify />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
