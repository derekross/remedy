import { createContext, useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Identicon } from '@/components/remedy/Identicon';
import { useSeoMeta } from '@unhead/react';
import { nip19 } from 'nostr-tools';
import { BadgeCheck, Crown, Flag, Loader2, ShieldAlert, ShieldCheck, UserPlus, UserMinus, Users, XCircle } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { HazardIcon, PharmacistIcon, SealBadge, SealIcon } from '@/components/remedy/brand/SealBadge';
import { TrustLadder } from '@/components/remedy/brand/TrustLadder';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAuthor } from '@/hooks/useAuthor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useConversations } from '@/hooks/useMessages';
import { useToast } from '@/hooks/useToast';
import { useTrust, useTrustRoots, type TrustState } from '@/hooks/useTrust';
import { useTrustActions } from '@/hooks/useTrustActions';
import { useSaveStatement, useVerifierStatements } from '@/hooks/useVerifierStatements';
import { useSaveMyTrustRoots } from '@/hooks/useMyTrustRoots';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useOffers } from '@/hooks/useRemedyListings';
import { useReports } from '@/hooks/useReports';
import { useT, type Key } from '@/i18n';
import { REPORT_REASONS, type OfferReports, type ReportReason } from '@/lib/remedy/reports';
import { MAX_HOPS, toHexPubkey, type Claim } from '@/lib/remedy/trust';
import { LICENSE_SUBJECT, parseLicenseMessage } from '@/lib/remedy/verification';

const shortNpub = (pk: string) => {
  const n = nip19.npubEncode(pk);
  return `${n.slice(0, 10)}…${n.slice(-4)}`;
};

/** Best available name: their claim, then their profile, then a short npub. */
/** Verifiers' "how I verify" statements, shared with every name on the page. */
const StatementsContext = createContext<Map<string, string>>(new Map());

function PersonName({ pubkey, trust }: { pubkey: string; trust?: TrustState }) {
  const author = useAuthor(pubkey);
  const statements = useContext(StatementsContext);
  const { t } = useT();
  const claimName = trust?.claims.find((c) => c.pubkey === pubkey)?.name;
  const name = claimName ?? author.data?.metadata?.name ?? shortNpub(pubkey);
  const statement = statements.get(pubkey);
  const icon = <Identicon pubkey={pubkey} size={20} className="me-1.5 align-[-4px]" />;
  if (!statement) return <>{icon}{name}</>;
  return (
    <Popover>
      <PopoverTrigger className="underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
        {icon}{name}
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-1">
        <p className="text-sm font-semibold">{t('trust.howVerifies', { name })}</p>
        <p className="text-sm whitespace-pre-wrap" dir="auto">{statement}</p>
      </PopoverContent>
    </Popover>
  );
}

const DISMISSED_KEY = 'remedy:dismissed-reports';

/** Verifier review queue for anonymous reports on offers. */
function ReportsCard({ me }: { me: string }) {
  const offers = useOffers();
  const active = useMemo(() => (offers.data ?? []).filter((o) => o.status === 'active' && o.event.pubkey !== me), [offers.data, me]);
  const reports = useReports(active.map((o) => o.event));
  const { batchCheck } = useTrustActions();
  const { toast } = useToast();
  const { t, pick } = useT();
  // offer id → report count when dismissed; new reports bring it back.
  const [dismissed, setDismissed] = useLocalStorage<Record<string, number>>(DISMISSED_KEY, {});
  const dismiss = (id: string, total: number) => setDismissed({ ...dismissed, [id]: total });

  const queue = active
    .map((o) => ({ offer: o, r: reports.data?.get(o.event.id) }))
    .filter((x): x is { offer: (typeof active)[number]; r: OfferReports } => Boolean(x.r) && (dismissed[x.offer.event.id] ?? 0) < x.r!.total)
    .sort((a, b) => b.r.total - a.r.total);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2"><Flag className="size-5" aria-hidden /> {t('trust.reports.title', { count: queue.length })}</CardTitle>
        <CardDescription>
          {t('trust.reports.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {reports.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : queue.length === 0 ? (
          <p className="text-muted-foreground">{t('trust.reports.empty')}</p>
        ) : (
          queue.map(({ offer, r }) => (
            <div key={offer.event.id} className="rounded-md border-[1.5px] border-ink p-4 space-y-2">
              <p className="font-semibold">
                {offer.title}
                {offer.strength && ` · ${offer.strength}`}
                {offer.area && <span className="font-normal text-muted-foreground"> · {offer.area}</span>}
              </p>
              <ul className="text-sm text-muted-foreground">
                {(Object.entries(r.reasons) as [ReportReason, number][]).map(([reason, n]) => (
                  <li key={reason}>{t('trust.reports.reasonCount', { reason: pick(REPORT_REASONS[reason]), count: n })}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={batchCheck.isPending}
                  onClick={() =>
                    batchCheck.mutate(
                      { offer: offer.event, status: 'invalid' },
                      {
                        onSuccess: () => {
                          dismiss(offer.event.id, r.total);
                          toast({ title: t('trust.reports.flaggedTitle'), description: t('trust.reports.flaggedBody') });
                        },
                        onError: (e) => toast({ title: t('trust.couldntPublish'), description: e.message, variant: 'destructive' }),
                      },
                    )
                  }
                >
                  <ShieldAlert className="size-4" aria-hidden /> {t('trust.reports.flag')}
                </Button>
                <Button variant="outline" size="sm" onClick={() => dismiss(offer.event.id, r.total)}>
                  {t('trust.reports.dismiss')}
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function StatementCard({ me, current }: { me: string; current?: string }) {
  const save = useSaveStatement();
  const { toast } = useToast();
  const { t } = useT();
  const [text, setText] = useState<string | undefined>(undefined);
  const value = text ?? current ?? '';
  const dirty = value.trim() !== (current ?? '');
  return (
    <Card className={current ? undefined : 'border-2 border-caution-ink bg-caution-soft'}>
      <CardHeader>
        <CardTitle className="text-xl">{t('trust.statement.title')}</CardTitle>
        <CardDescription>
          {current ? t('trust.statement.descriptionCurrent') : t('trust.statement.descriptionEmpty')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Label htmlFor={`statement-${me}`} className="sr-only">{t('trust.statement.title')}</Label>
        <Textarea
          id={`statement-${me}`}
          dir="auto"
          rows={3}
          maxLength={500}
          value={value}
          placeholder={t('trust.statement.placeholder')}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!dirty || save.isPending}
            onClick={() =>
              save.mutate(value, {
                onSuccess: () => {
                  setText(undefined);
                  toast({ title: value.trim() ? t('trust.statement.published') : t('trust.statement.withdrawn') });
                },
                onError: (e) => toast({ title: t('trust.couldntPublish'), description: e.message, variant: 'destructive' }),
              })
            }
          >
            {save.isPending && <Loader2 className="size-4 animate-spin" />}
            {value.trim() ? t('trust.statement.publish') : t('trust.statement.withdraw')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function roleLabel(
  trust: TrustState,
  pk: string,
  t: (key: Key, vars?: Record<string, string | number>) => string,
): { label: string; icon: typeof Crown } | undefined {
  const hop = trust.verifiers.get(pk);
  if (hop === 0) return { label: t('trust.role.root'), icon: Crown };
  if (trust.pharmacists.has(pk)) return { label: t('trust.role.pharmacist'), icon: BadgeCheck };
  if (hop !== undefined) return { label: t('trust.role.verifier', { hop }), icon: ShieldCheck };
  if (trust.members.has(pk)) return { label: t('trust.role.member'), icon: ShieldCheck };
  return undefined;
}

function ClaimRow({
  claim,
  trust,
  me,
  canVerify,
  privateLicense,
}: {
  claim: Claim;
  trust: TrustState;
  me?: string;
  canVerify: boolean;
  /** Registration number the pharmacist sent this verifier privately. */
  privateLicense?: string;
}) {
  const { attestClaim } = useTrustActions();
  const { toast } = useToast();
  const { t } = useT();
  const verdict = trust.claimVerdicts.get(claim.address);
  const isRoot = trust.verifiers.get(claim.pubkey) === 0;
  const verifiedByMe = Boolean(me && verdict?.validBy.includes(me));
  const flaggedByMe = Boolean(me && verdict?.invalidBy.includes(me));
  const isSelf = claim.pubkey === me;

  const act = (status: 'valid' | 'invalid' | 'revoked') =>
    attestClaim.mutate(
      { claim, status },
      {
        onSuccess: () =>
          toast({
            title:
              status === 'valid'
                ? t('trust.claim.toastVerified', { name: claim.name })
                : status === 'invalid'
                  ? t('trust.claim.toastFlagged', { name: claim.name })
                  : t('trust.claim.toastWithdrawn'),
          }),
        onError: (e) => toast({ title: t('trust.couldntPublish'), description: e.message, variant: 'destructive' }),
      },
    );

  return (
    <div className="rounded-md border-[1.5px] border-ink p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-lg leading-tight">{claim.name}</p>
          <p className="text-sm text-muted-foreground">
            {claim.role === 'pharmacist' ? t('trust.claim.pharmacist') : t('trust.claim.member')}
            {claim.pharmacy && ` · ${claim.pharmacy}`}
            {claim.area && ` · ${claim.area}`}
          </p>
          {canVerify && claim.role === 'pharmacist' && (
            <p className="text-sm text-muted-foreground">
              {privateLicense ? (
                <>{t('trust.claim.licensePrivate')} <span dir="ltr" className="font-medium text-foreground">{privateLicense}</span></>
              ) : claim.publicLicense ? (
                <>{t('trust.claim.licensePublic')} <span dir="ltr">{claim.publicLicense}</span></>
              ) : (
                t('trust.claim.licenseNone')
              )}
            </p>
          )}
        </div>
        {verdict?.status === 'verified' || isRoot ? (
          isRoot ? (
            <SealBadge variant="seal" icon={<SealIcon />}>{t('trust.verdict.root')}</SealBadge>
          ) : (
            <SealBadge variant="sticker" icon={<PharmacistIcon />} className="seal-press">{t('trust.verdict.verified')}</SealBadge>
          )
        ) : verdict?.status === 'flagged' ? (
          <SealBadge variant="flag" icon={<HazardIcon />}>{t('trust.verdict.flagged')}</SealBadge>
        ) : canVerify && verdict?.status === 'disputed' ? (
          <SealBadge variant="caution">{t('trust.verdict.disputed')}</SealBadge>
        ) : canVerify && verdict?.status === 'pending' ? (
          <SealBadge variant="perforated">{t('trust.verdict.partly')}</SealBadge>
        ) : (
          <SealBadge variant="plain">{t('trust.verdict.waiting')}</SealBadge>
        )}
      </div>

      {verdict && verdict.validBy.length > 0 && (verdict.status !== 'flagged' || canVerify) && (
        <p className="text-sm text-muted-foreground">
          {t('trust.claim.verifiedBy')}{' '}
          {verdict.validBy.map((pk, i) => (
            <span key={pk}>
              {i > 0 && t('trust.listSeparator')}
              <PersonName pubkey={pk} trust={trust} />
            </span>
          ))}
        </p>
      )}
      {verdict && verdict.invalidBy.length > 0 && (verdict.status === 'flagged' || canVerify) && (
        <p className="text-sm text-muted-foreground">
          {t('trust.claim.notVerifiedBy')}{' '}
          {verdict.invalidBy.map((pk, i) => (
            <span key={pk}>
              {i > 0 && t('trust.listSeparator')}
              <PersonName pubkey={pk} trust={trust} />
            </span>
          ))}
        </p>
      )}

      {canVerify && !isSelf && !isRoot && (
        <div className="flex flex-wrap gap-2">
          {verifiedByMe || flaggedByMe ? (
            <Button variant="outline" size="sm" disabled={attestClaim.isPending} onClick={() => act('revoked')}>
              {verifiedByMe ? t('trust.claim.withdrawVerification') : t('trust.claim.withdrawFlag')}
            </Button>
          ) : (
            <>
              <Button disabled={attestClaim.isPending} onClick={() => act('valid')}>
                {attestClaim.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <BadgeCheck className="size-4" aria-hidden />}
                {t('trust.claim.verify')}
              </Button>
              <Button variant="outline" disabled={attestClaim.isPending} onClick={() => act('invalid')}>
                <XCircle className="size-4" aria-hidden /> {t('trust.claim.cantVerify')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function VerifierList({ trust, me }: { trust: TrustState; me: string }) {
  const { recommend, unrecommend } = useTrustActions();
  const { toast } = useToast();
  const { t } = useT();
  const [input, setInput] = useState('');
  const mine = [...trust.recommendedBy.entries()].filter(([, by]) => by.includes(me)).map(([pk]) => pk);

  const add = () => {
    const pk = toHexPubkey(input);
    if (!pk) return toast({ title: t('trust.invalidNpub'), variant: 'destructive' });
    if (pk === me) return toast({ title: t('trust.verifiers.notYourself'), variant: 'destructive' });
    recommend.mutate(
      { pubkey: pk },
      {
        onSuccess: () => {
          setInput('');
          toast({ title: t('trust.verifiers.addedTitle'), description: t('trust.verifiers.addedBody') });
        },
        onError: (e) => toast({ title: t('trust.couldntPublish'), description: e.message, variant: 'destructive' }),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2"><Users className="size-5" aria-hidden /> {t('trust.verifiers.title')}</CardTitle>
        <CardDescription>
          {t('trust.verifiers.description', { count: MAX_HOPS })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {mine.length === 0 ? (
          <p className="text-muted-foreground">{t('trust.verifiers.empty')}</p>
        ) : (
          mine.map((pk) => (
            <div key={pk} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0">
                <p className="font-medium truncate"><PersonName pubkey={pk} trust={trust} /></p>
                <p className="text-sm text-muted-foreground font-mono truncate">{shortNpub(pk)}</p>
              </div>
              <Button variant="outline" size="sm" disabled={unrecommend.isPending} onClick={() => unrecommend.mutate(pk)}>
                <UserMinus className="size-4" aria-hidden /> {t('trust.verifiers.remove')}
              </Button>
            </div>
          ))
        )}
        <div className="space-y-2">
          <Label htmlFor="add-verifier">{t('trust.verifiers.addLabel')}</Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input id="add-verifier" value={input} onChange={(e) => setInput(e.target.value)} placeholder="npub1…" className="sm:flex-1 font-mono" />
            <Button onClick={add} disabled={!input || recommend.isPending}>
              {recommend.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
              {t('trust.verifiers.add')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TrustRootSettings({ trust }: { trust?: TrustState }) {
  const { roots, source, setOverride, myList, myListLoading } = useTrustRoots();
  const { user } = useCurrentUser();
  const saveList = useSaveMyTrustRoots();
  const { toast } = useToast();
  const { t } = useT();
  const [input, setInput] = useState('');
  const [isPrivate, setIsPrivate] = useState<boolean | undefined>(undefined);
  const privateOn = isPrivate ?? myList?.isPrivate ?? true;

  const apply = (next: string[], priv = privateOn, message?: string) => {
    if (!user) {
      setOverride(next);
      toast({ title: message ?? t('trust.roots.updatedDevice') });
      return;
    }
    saveList.mutate(
      { roots: next, isPrivate: priv },
      {
        onSuccess: () => toast({ title: message ?? (priv ? t('trust.roots.savedPrivately') : t('trust.roots.savedPublicly')) }),
        onError: (e) => toast({ title: t('trust.couldntSave'), description: e.message, variant: 'destructive' }),
      },
    );
  };
  const add = () => {
    const pk = toHexPubkey(input);
    if (!pk) return toast({ title: t('trust.invalidNpub'), variant: 'destructive' });
    setInput('');
    // Starting from the default: keep the default people and add the new one.
    apply([...new Set([...roots, pk])]);
  };
  const remove = (pk: string) => apply(roots.filter((r) => r !== pk));
  const restoreDefault = () => {
    setOverride([]);
    if (user && myList && myList.roots.length > 0) apply([], privateOn, t('trust.roots.backToDefault'));
    else toast({ title: t('trust.roots.backToDefault') });
  };

  const sourceLabel =
    source === 'account'
      ? myList?.isPrivate
        ? t('trust.roots.sourceAccountPrivate')
        : t('trust.roots.sourceAccountPublic')
      : source === 'device'
        ? t('trust.roots.sourceDevice')
        : roots.length > 0
          ? t('trust.roots.sourceDefault')
          : t('trust.roots.sourceNone');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t('trust.roots.title')}</CardTitle>
        <CardDescription>
          {t('trust.roots.intro')} {sourceLabel}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {roots.length === 0 ? (
          <p className="text-muted-foreground">{t('trust.roots.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {roots.map((pk) => (
              <li key={pk} className="flex items-center justify-between gap-2">
                <p className="font-medium min-w-0 truncate">
                  <Crown className="inline size-4 me-1 text-amber-600" aria-hidden />
                  <PersonName pubkey={pk} trust={trust} /> <span className="text-sm text-muted-foreground font-mono">{shortNpub(pk)}</span>
                </p>
                {source !== 'default' && (
                  <Button variant="ghost" size="sm" onClick={() => remove(pk)} disabled={saveList.isPending} aria-label={t('trust.roots.stopTrusting')}>
                    <UserMinus className="size-4" aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <Input aria-label={t('trust.roots.addAria')} value={input} onChange={(e) => setInput(e.target.value)} placeholder="npub1…" className="sm:flex-1 font-mono" />
          <Button variant="outline" onClick={add} disabled={!input || saveList.isPending}>
            {saveList.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
            {t('trust.roots.trust')}
          </Button>
        </div>
        {user ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div className="space-y-1">
              <Label htmlFor="roots-private">{t('trust.roots.privateLabel')}</Label>
              <p className="text-sm text-muted-foreground">{t('trust.roots.privateHint')}</p>
            </div>
            <Switch
              id="roots-private"
              checked={privateOn}
              disabled={myListLoading || saveList.isPending}
              onCheckedChange={(v) => {
                setIsPrivate(v);
                if (source === 'account') apply(roots, v);
              }}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t('trust.roots.notSignedIn')}</p>
        )}
        {source !== 'default' && (
          <Button variant="ghost" onClick={restoreDefault} disabled={saveList.isPending}>{t('trust.roots.restoreDefault')}</Button>
        )}
      </CardContent>
    </Card>
  );
}

const TrustPage = () => {
  const { t } = useT();
  useSeoMeta({ title: t('trust.seo.title'), description: t('trust.seo.description') });
  const { user } = useCurrentUser();
  const trust = useTrust();
  const me = user?.pubkey;
  const td = trust.data;
  const conversations = useConversations();
  const statements = useVerifierStatements(td ? [...td.verifiers.keys()] : []);
  const statementMap = useMemo(() => statements.data ?? new Map<string, string>(), [statements.data]);
  // Registration numbers pharmacists sent this account privately (latest per sender).
  const privateLicenses = useMemo(() => {
    const out = new Map<string, string>();
    const msgs = (conversations.data ?? [])
      .filter((c) => c.me === me)
      .flatMap((c) => c.messages)
      .filter((m) => !m.fromMe && m.subject === LICENSE_SUBJECT)
      .sort((a, b) => a.createdAt - b.createdAt);
    for (const m of msgs) {
      const license = parseLicenseMessage(m.text);
      if (license) out.set(m.peer, license);
    }
    return out;
  }, [conversations.data, me]);
  const myHop = me && td ? td.verifiers.get(me) : undefined;
  const canVerify = myHop !== undefined;
  const role = me && td ? roleLabel(td, me, t) : undefined;

  const isDecided = (c: Claim) => {
    const status = td?.claimVerdicts.get(c.address)?.status;
    return status === 'verified' || status === 'flagged' || td?.verifiers.get(c.pubkey) === 0;
  };
  const pending = td?.claims.filter((c) => !isDecided(c)) ?? [];
  const decided = td?.claims.filter(isDecided) ?? [];

  return (
    <RemedyLayout>
      <PageHeader title={t('trust.title')} back="/settings">
        <TrustLadder className="pt-2" />
      </PageHeader>

      <div className="space-y-6">
        <Card className="border-ink">
          <CardContent className="p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t('trust.status.label')}</p>
              {!user ? (
                <p className="text-lg font-semibold">{t('trust.status.notSignedIn')}</p>
              ) : trust.isLoading ? (
                <Skeleton className="h-6 w-40 mt-1" />
              ) : role ? (
                <p className="text-xl font-bold flex items-center gap-2"><span className="inline-flex size-8 items-center justify-center rounded-full bg-blush text-blush-foreground seal-press"><role.icon className="size-5" aria-hidden /></span> {role.label}</p>
              ) : (
                <p className="text-lg font-semibold">{t('trust.status.notVerified')}</p>
              )}
              {me && td && myHop !== undefined && myHop > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t('trust.status.recommendedBy')}{' '}
                  {(td.recommendedBy.get(me) ?? []).map((pk, i) => (
                    <span key={pk}>{i > 0 && t('trust.listSeparator')}<PersonName pubkey={pk} trust={td} /></span>
                  ))}
                </p>
              )}
            </div>
            {user && !trust.isLoading && !role && (
              <Button asChild><Link to="/verify">{t('trust.status.getVerified')}</Link></Button>
            )}
          </CardContent>
        </Card>

        {trust.isLoading ? (
          <Card><CardContent className="p-6 space-y-3"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></CardContent></Card>
        ) : trust.isError && !td ? (
          <Card><CardContent className="p-6 text-muted-foreground">{t('trust.loadError')}</CardContent></Card>
        ) : td && (
          <StatementsContext.Provider value={statementMap}>
            {canVerify && me && statements.isSuccess && <StatementCard me={me} current={statementMap.get(me)} />}
            {canVerify && me && <ReportsCard me={me} />}
            {canVerify && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl">{t('trust.pending.title', { count: pending.length })}</CardTitle>
                  <CardDescription>{t('trust.pending.description')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {pending.length === 0 ? <p className="text-muted-foreground">{t('trust.pending.empty')}</p> : pending.map((c) => <ClaimRow key={c.address} claim={c} trust={td} me={me} canVerify privateLicense={privateLicenses.get(c.pubkey)} />)}
                </CardContent>
              </Card>
            )}

            {me && canVerify && myHop! < MAX_HOPS && <VerifierList trust={td} me={me} />}

            <Card>
              <CardHeader>
                <CardTitle className="text-xl">{t('trust.decided.title', { count: decided.length })}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {decided.length === 0 ? <p className="text-muted-foreground">{t('trust.decided.empty')}</p> : decided.map((c) => <ClaimRow key={c.address} claim={c} trust={td} me={me} canVerify={canVerify} privateLicense={privateLicenses.get(c.pubkey)} />)}
              </CardContent>
            </Card>
          </StatementsContext.Provider>
        )}

        <TrustRootSettings trust={td} />
      </div>
    </RemedyLayout>
  );
};

export default TrustPage;
