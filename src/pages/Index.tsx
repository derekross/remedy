import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { Camera, Info, Plus } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { ReportOfferButton } from '@/components/remedy/ReportOfferButton';
import { EmptyState } from '@/components/remedy/brand/EmptyState';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { ListingCard } from '@/components/remedy/ListingCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useIdentities } from '@/hooks/useMessages';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { useNeeds, useOffers, type Offer } from '@/hooks/useRemedyListings';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { useOfferTrust, useTrust } from '@/hooks/useTrust';
import { useTrustActions } from '@/hooks/useTrustActions';
import { AREAS } from '@/lib/remedy/areas';
import { CHECKER_PUBKEYS } from '@/lib/remedy/constants';
import type { Listing } from '@/lib/remedy/listings';
import { SEED_CARDS } from '@/lib/remedy/medicineCards';

const ALL = '__all__';
const devMode = CHECKER_PUBKEYS.length === 0;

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
  useSeoMeta({
    title: 'Remedy: find medicine in a crisis',
    description: 'Share full, unused medicine with people who need it. Approved by an AI checker, trusted through pharmacists, and impossible for a platform to delete.',
  });

  const [ingredient, setIngredient] = useState(ALL);
  const [area, setArea] = useState(ALL);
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
      (l) => (ingredient === ALL || l.ingredient === ingredient) && (area === ALL || l.area === area),
    );

  // Production: only AI-approved offers are shown. Dev mode (no checker configured): show all, labelled.
  const approvedOffers = useMemo(
    () => (offers.data ?? []).filter((o) => devMode || o.approved),
    [offers.data],
  );

  // Pharmacist trust: verified posters, batch checks and flags.
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const trust = useTrust();
  const offerRefs = useMemo(() => approvedOffers.map((o) => ({ id: o.event.id, pubkey: o.event.pubkey })), [approvedOffers]);
  const offerTrust = useOfferTrust(offerRefs, trust.data);
  // Fail closed: no badges and no batch checks until trust has loaded.
  const trustReady = trust.isSuccess;
  const [showFlagged, setShowFlagged] = useState(false);
  const { batchCheck } = useTrustActions();
  const iAmPharmacist = Boolean(user && trust.data?.pharmacists.has(user.pubkey));
  const nameOf = (pk: string) => trust.data?.claims.find((c) => c.pubkey === pk && c.role === 'pharmacist')?.name ?? 'a pharmacist';

  const trustProps = (o: Offer) => {
    const t = offerTrust.data?.get(o.event.id);
    const posterBadge: 'pharmacist' | 'member' | undefined = !trustReady
      ? undefined
      : trust.data?.pharmacists.has(o.event.pubkey)
      ? 'pharmacist'
      : trust.data?.members.has(o.event.pubkey)
        ? 'member'
        : undefined;
    const checkedBy = t?.batchCheckedBy ?? [];
    const canCheck = trustReady && iAmPharmacist && user && o.event.pubkey !== user.pubkey && !checkedBy.includes(user.pubkey);
    return {
      posterBadge,
      flagged: Boolean(t?.flagged || trust.data?.flagged.has(o.event.pubkey)),
      batchCheckedBy: checkedBy.map(nameOf),
      batchCheckPending: batchCheck.isPending && batchCheck.variables?.offer.id === o.event.id,
      onBatchCheck: canCheck
        ? () =>
            batchCheck.mutate(
              { offer: o.event, status: 'valid' },
              {
                onSuccess: () => toast({ title: 'Marked as batch checked' }),
                onError: (e) => toast({ title: 'Couldn\u2019t publish', description: e.message, variant: 'destructive' }),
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
  const visibleOffers = [...approvedOffers]
    .filter((o) => showFlagged || !trustProps(o).flagged)
    .sort((a, b) => rank(a) - rank(b));

  const myIngredients = useMemo(
    () => new Set(myNeeds.filter((n) => n.status === 'active').map((n) => n.ingredient)),
    [myNeeds],
  );
  const matches = visibleOffers.filter((o) => myIngredients.has(o.ingredient));

  const shownOffers = filter(visibleOffers);
  const shownNeeds = filter(needs.data);

  return (
    <RemedyLayout>
      <PageHeader title="Find medicine nearby" titleAr="دواء قريب منك">
        <p className="text-lg text-muted-foreground">
          Full, unused packages shared by neighbors and pharmacists. Matched by active ingredient, so brand names don't matter.
        </p>
        <p className="text-lg text-muted-foreground" lang="ar" dir="rtl">
          اعثر على الدواء في الأزمات. شارك ما لديك.
        </p>
        <div className="pt-1 flex flex-wrap gap-2">
          <Button asChild className="flex-1 sm:flex-none">
            <Link to="/need">
              <Plus className="size-4" aria-hidden /> I need a medicine
            </Link>
          </Button>
          <Button asChild variant="outline" className="flex-1 sm:flex-none">
            <Link to="/offer">
              <Camera className="size-4" aria-hidden /> Share unused medicine
            </Link>
          </Button>
        </div>
      </PageHeader>

      {devMode && (
        <Alert className="mb-6 border-[1.5px] border-dashed border-ink/50">
          <Info className="size-4" aria-hidden />
          <AlertDescription>
            Dev mode: the AI checker isn't connected (set <code>VITE_REMEDY_CHECKER_PUBKEYS</code>). Unapproved offers are shown and labelled; with a checker, Remedy hides them.
          </AlertDescription>
        </Alert>
      )}

      {matches.length > 0 && (
        <section className="mb-8 space-y-3" aria-labelledby="matches-heading">
          <h2 id="matches-heading" className="text-2xl font-bold tracking-[-0.01em]">Matches for your needs</h2>
          {matches.map((o) => (
            <ListingCard key={o.coordinate} listing={o} approved={o.approved} isMatch contactHref={contactHref(o)} {...trustProps(o)} />
          ))}
        </section>
      )}

      <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Select value={ingredient} onValueChange={setIngredient}>
          <SelectTrigger className="w-full" aria-label="Filter by medicine">
            <SelectValue placeholder="All medicines" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All medicines</SelectItem>
            {SEED_CARDS.map((c) => (
              <SelectItem key={c.ingredient} value={c.ingredient}>
                {c.nameEn} · {c.nameAr}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={area} onValueChange={setArea}>
          <SelectTrigger className="w-full" aria-label="Filter by area">
            <SelectValue placeholder="All areas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All areas</SelectItem>
            {AREAS.map((a) => (
              <SelectItem key={a.name} value={a.name}>
                {a.name}{a.nameAr ? ` · ${a.nameAr}` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="offers">
        <TabsList className="mb-4 w-full sm:w-fit">
          <TabsTrigger value="offers">Available ({shownOffers.length})</TabsTrigger>
          <TabsTrigger value="needs">Needed ({shownNeeds.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="offers" className="space-y-3">
          {offers.isLoading ? (
            <ListSkeleton />
          ) : shownOffers.length === 0 ? (
            <EmptyState>No approved offers match yet. Offers appear here once the AI checker approves a sealed, unused package.</EmptyState>
          ) : (
            shownOffers.map((o) => (
              <ListingCard
                key={o.coordinate}
                listing={o}
                approved={o.approved}
                isMatch={myIngredients.has(o.ingredient)}
                contactHref={contactHref(o)}
                extraActions={user?.pubkey !== o.event.pubkey ? <ReportOfferButton offer={o.event} /> : undefined}
                {...trustProps(o)}
              />
            ))
          )}
          {flaggedOffers.length > 0 && (
            <div role="note" className="overflow-hidden rounded-md border-2 border-flag bg-flag-soft text-sm font-medium text-flag-ink">
              <div className="hazard-stripe" aria-hidden />
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p>
                {flaggedOffers.length === 1 ? '1 offer was' : `${flaggedOffers.length} offers were`} flagged by a trusted pharmacist or verifier
                {showFlagged ? ' and are shown above with a warning.' : ' and are hidden.'}
              </p>
              <Button variant="outline" size="sm" onClick={() => setShowFlagged((v) => !v)}>
                {showFlagged ? 'Hide flagged' : 'Show anyway'}
              </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="needs" className="space-y-3">
          {needs.isLoading ? (
            <ListSkeleton />
          ) : shownNeeds.length === 0 ? (
            <EmptyState>No open requests match. Requests are posted without an account, showing only the medicine and a rough area.</EmptyState>
          ) : (
            shownNeeds.map((n) => <ListingCard key={n.coordinate} listing={n} contactHref={contactHref(n)} />)
          )}
        </TabsContent>
      </Tabs>
    </RemedyLayout>
  );
};

export default Index;
