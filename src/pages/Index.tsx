import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { ArrowRight, Info, List, Map as MapIcon, X } from 'lucide-react';

import { LiveDot } from '@/components/remedy/LiveDot';
import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { ReportOfferButton } from '@/components/remedy/ReportOfferButton';
import { useMyReports } from '@/hooks/useMyReports';
import { isHiddenByMe } from '@/lib/remedy/myReports';
import { EmptyState } from '@/components/remedy/brand/EmptyState';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { ListingCard } from '@/components/remedy/ListingCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useInboxPrefs } from '@/hooks/useInboxPrefs';
import { useIdentities } from '@/hooks/useMessages';
import { useImpact } from '@/hooks/useImpact';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { useNeeds, useOffers, type Offer } from '@/hooks/useRemedyListings';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { useOfferTrust, useTrust } from '@/hooks/useTrust';
import { useTrustActions } from '@/hooks/useTrustActions';
import { AREAS, findArea } from '@/lib/remedy/areas';
import { CHECKER_PUBKEYS } from '@/lib/remedy/constants';
import { isMuted } from '@/lib/remedy/inboxPrefs';
import { areaCells, listingCell, type AreaCell } from '@/lib/remedy/geo';
import type { Listing } from '@/lib/remedy/listings';
import { medicineNames } from '@/lib/remedy/medicineName';
import { sameMedicine } from '@/lib/remedy/medicineKey';
import { useT } from '@/i18n';

// Leaflet loads only when someone opens the map.
const AreaMap = lazy(() => import('@/components/remedy/AreaMap'));

const ALL = '__all__';

/** A big tappable card on the home screen, after the team's Apple-style mock. */
function HomeAction({ to, kicker, title, text, dark }: { to: string; kicker: string; title: string; text: string; dark?: boolean }) {
  const className = cn(
    'group block rounded-[28px] p-4 shadow-sm ring-1 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    dark ? 'bg-[#1d1d1f] text-white ring-black/10 dark:bg-[#2c2c2e]' : 'bg-card text-card-foreground ring-black/[0.04]',
  );
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className={cn('text-[12px] font-semibold uppercase tracking-[0.08em]', dark ? 'text-white/60' : 'text-tint')}>{kicker}</div>
        <div className="mt-1 text-[20px] font-semibold tracking-tight">{title}</div>
        <p className={cn('mt-1 text-[14px]', dark ? 'text-white/70' : 'text-muted-foreground')}>{text}</p>
      </div>
      <ArrowRight className={cn('mt-1 size-6 shrink-0 transition group-hover:translate-x-0.5 rtl:-scale-x-100', dark ? 'text-white/80' : 'text-tint')} aria-hidden />
    </div>
  );
  // In-page jumps (#board) are plain anchors; routes use the router.
  return to.startsWith('#') ? <a href={to} className={className}>{body}</a> : <Link to={to} className={className}>{body}</Link>;
}
const devMode = CHECKER_PUBKEYS.length === 0;

/** "● Live · 28 shared · 11 requests · 5 handed over →", linking to the Impact page. */
function LiveStrip() {
  const { t } = useT();
  const { stats } = useImpact();
  const parts = stats
    ? [
        t('browse.home.live.shared', { count: stats.offers }),
        t('browse.home.live.requests', { count: stats.needs }),
        t('browse.home.live.handed', { count: stats.closed }),
      ]
    : [];
  return (
    <Link
      to="/impact"
      aria-label={stats ? t('browse.home.live.aria', { shared: parts[0], requests: parts[1], handed: parts[2] }) : t('common.liveLink')}
      className="group mb-3 flex items-center gap-3 rounded-[28px] bg-card px-4 py-3 shadow-sm ring-1 ring-black/[0.04] transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-verified-ink">
          <LiveDot className="size-2" />
          {t('browse.home.live.label')}
        </span>
        {stats
          ? <span className="mt-0.5 block text-[15px] font-semibold tabular-nums text-foreground">{parts.join(' · ')}</span>
          : <Skeleton className="mt-1.5 h-4 w-52" />}
      </span>
      <ArrowRight className="size-5 shrink-0 text-tint transition group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden />
    </Link>
  );
}

/** Longest the offer list waits for trust and flags before showing anyway (ms). */
const FLAG_WAIT_MS = 4000;

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="gap-0 py-0">
          <CardContent className="p-4 space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}


const Index = () => {
  const { t, pick } = useT();
  useSeoMeta({
    title: t('browse.seo.title'),
    description: t('browse.seo.description'),
  });

  const [ingredient, setIngredient] = useState(ALL);
  const [area, setArea] = useState(ALL);
  const [searchParams] = useSearchParams();
  const [view, setView] = useState<'list' | 'map'>(searchParams.get('view') === 'map' ? 'map' : 'list');
  /** A map square the user tapped: its geohash cell and label. */
  const [cell, setCell] = useState<{ geohash: string; name: string } | null>(null);
  const offers = useOffers();
  const needs = useNeeds();
  const { needs: myNeeds } = useMyNeeds();
  const identities = useIdentities();
  const myPubkeys = useMemo(() => new Set(identities.map((i) => i.pubkey)), [identities]);
  const contactHref = (l: Listing) =>
    myPubkeys.has(l.event.pubkey)
      ? undefined
      : `/messages?${new URLSearchParams({ listing: l.coordinate, peer: l.event.pubkey })}`;

  const filter = <T extends Listing>(items: T[] | undefined): T[] =>
    (items ?? []).filter(
      (l) =>
        (ingredient === ALL || l.ingredient === ingredient)
        && (area === ALL || l.area === area)
        && (!cell || listingCell(l) === cell.geohash),
    );

  // Production: only AI-approved offers are shown. Dev mode (no checker configured): show all, labelled.
  // People muted in Messages (this device only) disappear from Browse too.
  const { prefs: inboxPrefs } = useInboxPrefs();
  const approvedOffers = useMemo(
    () => (offers.data ?? []).filter((o) => (devMode || o.approved) && !isMuted(inboxPrefs, o.event.pubkey)),
    [offers.data, inboxPrefs],
  );
  const openNeeds = useMemo(
    () => (needs.data ?? []).filter((n) => !isMuted(inboxPrefs, n.event.pubkey)),
    [needs.data, inboxPrefs],
  );

  // Pharmacist trust: verified posters, batch checks and flags.
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const trust = useTrust();
  const offerRefs = useMemo(() => approvedOffers.map((o) => ({ id: o.event.id, pubkey: o.event.pubkey })), [approvedOffers]);
  const offerTrust = useOfferTrust(offerRefs, trust.data);
  // Fail closed: no badges and no batch checks until trust has loaded.
  const trustReady = trust.isSuccess;
  // Offers wait for trust (and the flags on them) so a flagged offer never shows
  // and then vanishes behind the flag gate. If trust is slow or down, show the
  // offers after FLAG_WAIT_MS anyway: no badges, flags unknown, but the feed works.
  const trustSettled = trust.isFetched && (offerTrust.isFetched || offerTrust.fetchStatus === 'idle');
  const [flagWaitOver, setFlagWaitOver] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setFlagWaitOver(true), FLAG_WAIT_MS);
    return () => clearTimeout(id);
  }, []);
  const offersReady = !offers.isLoading && (trustSettled || flagWaitOver);
  const [showFlagged, setShowFlagged] = useState(false);
  const { batchCheck } = useTrustActions();
  const iAmPharmacist = Boolean(user && trust.data?.pharmacists.has(user.pubkey));
  const nameOf = (pk: string) => trust.data?.claims.find((c) => c.pubkey === pk && c.role === 'pharmacist')?.name ?? t('browse.aPharmacist');

  const trustProps = (o: Offer) => {
    const ot = offerTrust.data?.get(o.event.id);
    const posterBadge: 'pharmacist' | 'member' | undefined = !trustReady
      ? undefined
      : trust.data?.pharmacists.has(o.event.pubkey)
      ? 'pharmacist'
      : trust.data?.members.has(o.event.pubkey)
        ? 'member'
        : undefined;
    const checkedBy = ot?.batchCheckedBy ?? [];
    const canCheck = trustReady && iAmPharmacist && user && o.event.pubkey !== user.pubkey && !checkedBy.includes(user.pubkey);
    return {
      posterBadge,
      flagged: Boolean(ot?.flagged || trust.data?.flagged.has(o.event.pubkey)),
      batchCheckedBy: checkedBy.map(nameOf),
      batchCheckPending: batchCheck.isPending && batchCheck.variables?.offer.id === o.event.id,
      onBatchCheck: canCheck
        ? () =>
            batchCheck.mutate(
              { offer: o.event, status: 'valid' },
              {
                onSuccess: () => toast({ title: t('browse.batchChecked') }),
                onError: (e) => toast({ title: t('browse.publishFailed'), description: e.message, variant: 'destructive' }),
              },
            )
        : undefined,
    };
  };

  // Rank: batch checked first, then verified pharmacists, then verified members.
  const rank = (o: Offer) => {
    const p = trustProps(o);
    if (p.batchCheckedBy.length > 0) return 0;
    if (p.posterBadge === 'pharmacist') return 1;
    if (p.posterBadge === 'member') return 2;
    return 3;
  };
  // Flagged offers sit behind a soft gate instead of mixing into the list.
  const flaggedOffers = approvedOffers.filter((o) => trustProps(o).flagged);
  // Offers this device reported and chose to hide (this device only; see myReports.ts).
  const mine = useMyReports();
  const [showMineHidden, setShowMineHidden] = useState(false);
  const hiddenByMe = approvedOffers.filter((o) => isHiddenByMe(mine.state, o.event.id));
  const visibleOffers = [...approvedOffers]
    .filter((o) => showFlagged || !trustProps(o).flagged)
    .filter((o) => showMineHidden || !isHiddenByMe(mine.state, o.event.id))
    .sort((a, b) => rank(a) - rank(b));

  const myActiveNeeds = useMemo(() => myNeeds.filter((n) => n.status === 'active'), [myNeeds]);
  /** Same medicine as one of my needs: same ingredients, or the same Ministry brand. */
  const matchesMyNeed = (o: Listing) => myActiveNeeds.some((n) => sameMedicine(n, o));
  const matches = visibleOffers.filter(matchesMyNeed);
  /** Medicine chips: every medicine on the board (any Ministry-listed medicine, not just the seed cards), by name. */
  const boardMedicines = useMemo(() => {
    const byKey = new Map<string, Listing>();
    for (const l of [...approvedOffers, ...openNeeds]) if (!byKey.has(l.ingredient)) byKey.set(l.ingredient, l);
    return new Map([...byKey].sort(([, a], [, b]) => medicineNames(a).en.localeCompare(medicineNames(b).en)));
  }, [approvedOffers, openNeeds]);

  const shownOffers = filter(visibleOffers);
  const shownNeeds = filter(openNeeds);

  // The map ignores the tapped square (it shows all of them) but follows the other filters.
  const mapFilter = <T extends Listing>(items: T[] | undefined): T[] =>
    (items ?? []).filter((l) => (ingredient === ALL || l.ingredient === ingredient) && (area === ALL || l.area === area));
  const cells = useMemo(
    () => (view === 'map' ? areaCells(mapFilter(visibleOffers), mapFilter(openNeeds)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, ingredient, area, offers.data, openNeeds, inboxPrefs, showFlagged, trust.data, offerTrust.data],
  );
  /** Presets first, then every searched town that loaded listings use (sorted). */
  const otherAreas = useMemo(() => {
    const names = new Set<string>();
    for (const l of [...(offers.data ?? []), ...(needs.data ?? [])]) if (l.area && !findArea(l.area)) names.add(l.area);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [offers.data, needs.data]);
  const cellName = useCallback(
    (c: AreaCell) => (c.area ? pick({ en: c.area.name, ar: c.area.nameAr, fr: c.area.nameFr }) : c.name ?? t('browse.map.unknownArea')),
    [pick, t],
  );
  const cellLabel = useCallback(
    (c: AreaCell) => t('browse.map.cellLabel', { area: cellName(c), offers: c.offers, needs: c.needs }),
    [t, cellName],
  );
  const selectCell = useCallback((c: AreaCell) => {
    setCell({ geohash: c.geohash, name: cellName(c) });
    setView('list');
  }, [cellName]);

  return (
    <RemedyLayout>
      <PageHeader
        eyebrow={t('browse.home.eyebrow')}
        title={<>{t('browse.home.title1')}<br />{t('browse.home.title2')}</>}
      >
        <p className="text-[17px] leading-relaxed text-muted-foreground">{t('browse.home.intro')}</p>
      </PageHeader>

      <nav className="mb-3 space-y-3" aria-label={t('browse.title')}>
        <HomeAction to="/offer" kicker={t('browse.home.share.kicker')} title={t('browse.home.share.title')} text={t('browse.home.share.text')} />
        <HomeAction to="#board" kicker={t('browse.home.browse.kicker')} title={t('browse.home.browse.title')} text={t('browse.home.browse.text')} />
        <HomeAction to="/need" dark kicker={t('browse.home.need.kicker')} title={t('browse.home.need.title')} text={t('browse.home.need.text')} />
      </nav>
      <LiveStrip />
      <p className="mb-10 text-center type-footnote text-muted-foreground">{t('browse.home.principles')}</p>

      {devMode && (
        <Alert className="mb-6 border-[1.5px] border-dashed border-ink/50">
          <Info className="size-4" aria-hidden />
          <AlertDescription>
            {t('browse.devMode.before')}<code dir="ltr">VITE_REMEDY_CHECKER_PUBKEYS</code>{t('browse.devMode.after')}
          </AlertDescription>
        </Alert>
      )}

      {matches.length > 0 && (
        <section className="mb-8 space-y-3" aria-labelledby="matches-heading">
          <h2 id="matches-heading" className="text-2xl font-bold tracking-[-0.01em]">{t('browse.matchesHeading')}</h2>
          {matches.map((o) => (
            <ListingCard key={o.coordinate} listing={o} approved={o.approved} registry={o.registry} isMatch contactHref={contactHref(o)} {...trustProps(o)} />
          ))}
        </section>
      )}

      <section id="board" className="mb-4 scroll-mt-20 space-y-3" aria-labelledby="board-heading">
        <div>
          <h2 id="board-heading" className="type-title-1">{t('browse.board.title')}</h2>
          <p className="type-subhead text-muted-foreground">{t('browse.board.intro')}</p>
        </div>
        {/* Medicine chips (mock style): All, then medicines that are on the board, or the selected one. */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('browse.filter.medicine')}>
          {[ALL, ...boardMedicines.keys()].map((i) => {
            const l = boardMedicines.get(i);
            const active = ingredient === i;
            return (
              <button
                key={i}
                type="button"
                aria-pressed={active}
                onClick={() => setIngredient(i)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-2 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'bg-foreground text-background' : 'bg-card text-card-foreground shadow-sm ring-1 ring-black/[0.05]',
                )}
              >
                {i === ALL || !l ? t('browse.board.all') : pick(medicineNames(l))}
              </button>
            );
          })}
        </div>
        <Select value={area} onValueChange={(v) => { setArea(v); setCell(null); }}>
          <SelectTrigger className="w-full" aria-label={t('browse.filter.area')}>
            <SelectValue placeholder={t('browse.filter.allAreas')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t('browse.filter.allAreas')}</SelectItem>
            {AREAS.map((a) => (
              <SelectItem key={a.name} value={a.name}>
                {pick({ en: a.name, ar: a.nameAr, fr: a.nameFr })}
              </SelectItem>
            ))}
            {otherAreas.map((name) => (
              <SelectItem key={`other:${name}`} value={name}>
                <span dir="auto">{name}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          value={view}
          onValueChange={(v) => v && setView(v as 'list' | 'map')}
          aria-label={t('browse.view.label')}
        >
          <ToggleGroupItem value="list" className="px-4 data-[state=on]:bg-tint-soft data-[state=on]:text-tint">
            <List className="size-4" aria-hidden /> {t('browse.view.list')}
          </ToggleGroupItem>
          <ToggleGroupItem value="map" className="px-4 data-[state=on]:bg-tint-soft data-[state=on]:text-tint">
            <MapIcon className="size-4" aria-hidden /> {t('browse.view.map')}
          </ToggleGroupItem>
        </ToggleGroup>
        {cell && view === 'list' && (
          <Button variant="secondary" size="sm" onClick={() => setCell(null)} className="rounded-full">
            {t('browse.map.showing', { area: cell.name })}
            <X className="size-4" aria-label={t('browse.map.clear')} />
          </Button>
        )}
      </div>

      {view === 'map' ? (
        <section className="space-y-3" aria-label={t('browse.view.map')}>
          <div className="overflow-hidden rounded-[22px] bg-card shadow-sm ring-1 ring-black/[0.04]">
            <div className="relative">
              <Suspense fallback={<Skeleton className="h-[min(58vh,560px)] min-h-72 w-full rounded-none" />}>
                <AreaMap cells={cells} label={cellLabel} onSelect={selectCell} className="remedy-map h-[min(58vh,560px)] min-h-72 w-full" />
              </Suspense>
              {cells.length === 0 && !offers.isLoading && !needs.isLoading && (
                <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center p-6">
                  <div className="max-w-xs rounded-2xl bg-card/90 px-5 py-4 text-center shadow-sm ring-1 ring-black/[0.04] backdrop-blur">
                    <p className="font-semibold">{t('browse.map.empty')}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t('browse.map.emptyBody')}</p>
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-separator px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className="remedy-count remedy-count--offers" aria-hidden>3</span>
                {t('browse.map.legendOffers')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="remedy-count remedy-count--needs" aria-hidden>2</span>
                {t('browse.map.legendNeeds')}
              </span>
              <span className="type-footnote text-muted-foreground sm:ms-auto">{t('browse.map.note')}</span>
            </div>
          </div>
        </section>
      ) : (
      <Tabs defaultValue="offers">
        <TabsList className="mb-4 w-full sm:w-fit">
          <TabsTrigger value="offers">{t('browse.tabs.available', { count: shownOffers.length })}</TabsTrigger>
          <TabsTrigger value="needs">{t('browse.tabs.needed', { count: shownNeeds.length })}</TabsTrigger>
        </TabsList>

        <TabsContent value="offers" className="space-y-3">
          {!offersReady ? (
            <ListSkeleton />
          ) : shownOffers.length === 0 ? (
            <EmptyState>{t('browse.emptyOffers')}</EmptyState>
          ) : (
            shownOffers.map((o) => (
              <ListingCard
                key={o.coordinate}
                listing={o}
                approved={o.approved} registry={o.registry}
                isMatch={matchesMyNeed(o)}
                contactHref={contactHref(o)}
                extraActions={user?.pubkey !== o.event.pubkey ? <ReportOfferButton offer={o.event} /> : undefined}
                {...trustProps(o)}
              />
            ))
          )}
          {offersReady && hiddenByMe.length > 0 && (
            <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted p-3 text-sm text-muted-foreground">
              <p>{t(showMineHidden ? 'browse.mine.shown' : 'browse.mine.hidden', { count: hiddenByMe.length })}</p>
              <Button variant="outline" size="sm" onClick={() => setShowMineHidden((v) => !v)}>
                {showMineHidden ? t('browse.mine.hide') : t('browse.mine.show')}
              </Button>
            </div>
          )}
          {flaggedOffers.length > 0 && (
            <div role="note" className="overflow-hidden rounded-md border-2 border-flag bg-flag-soft text-sm font-medium text-flag-ink">
              <div className="hazard-stripe" aria-hidden />
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p>
                {t(showFlagged ? 'browse.flagged.shown' : 'browse.flagged.hidden', { count: flaggedOffers.length })}
              </p>
              <Button variant="outline" size="sm" onClick={() => setShowFlagged((v) => !v)}>
                {showFlagged ? t('browse.flagged.hide') : t('browse.flagged.show')}
              </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="needs" className="space-y-3">
          {needs.isLoading ? (
            <ListSkeleton />
          ) : shownNeeds.length === 0 ? (
            <EmptyState>{t('browse.emptyNeeds')}</EmptyState>
          ) : (
            shownNeeds.map((n) => <ListingCard key={n.coordinate} listing={n} contactHref={contactHref(n)} />)
          )}
        </TabsContent>
      </Tabs>
      )}
    </RemedyLayout>
  );
};

export default Index;
