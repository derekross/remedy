import { createContext, useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { nip19 } from 'nostr-tools';
import { BadgeCheck, Crown, Flag, Loader2, ShieldAlert, ShieldCheck, UserPlus, UserMinus, Users, XCircle } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { Badge } from '@/components/ui/badge';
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
  const claimName = trust?.claims.find((c) => c.pubkey === pubkey)?.name;
  const name = claimName ?? author.data?.metadata?.name ?? shortNpub(pubkey);
  const statement = statements.get(pubkey);
  if (!statement) return <>{name}</>;
  return (
    <Popover>
      <PopoverTrigger className="underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
        {name}
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-1">
        <p className="text-sm font-semibold">How {name} verifies</p>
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
        <CardTitle className="text-xl flex items-center gap-2"><Flag className="size-5" aria-hidden /> Reports ({queue.length})</CardTitle>
        <CardDescription>
          Anonymous reports on offers. They hide nothing by themselves: check the offer, then flag it if it's a problem.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {reports.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : queue.length === 0 ? (
          <p className="text-muted-foreground">No open reports.</p>
        ) : (
          queue.map(({ offer, r }) => (
            <div key={offer.event.id} className="rounded-lg border p-4 space-y-2">
              <p className="font-semibold">
                {offer.title}
                {offer.strength && ` · ${offer.strength}`}
                {offer.area && <span className="font-normal text-muted-foreground"> · {offer.area}</span>}
              </p>
              <ul className="text-sm text-muted-foreground">
                {(Object.entries(r.reasons) as [ReportReason, number][]).map(([reason, n]) => (
                  <li key={reason}>{REPORT_REASONS[reason].en}: {n}</li>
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
                          toast({ title: 'Offer flagged', description: 'It now shows behind a warning on Browse.' });
                        },
                        onError: (e) => toast({ title: 'Couldn’t publish', description: e.message, variant: 'destructive' }),
                      },
                    )
                  }
                >
                  <ShieldAlert className="size-4" aria-hidden /> Flag offer
                </Button>
                <Button variant="outline" size="sm" onClick={() => dismiss(offer.event.id, r.total)}>
                  Dismiss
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
  const [text, setText] = useState<string | undefined>(undefined);
  const value = text ?? current ?? '';
  const dirty = value.trim() !== (current ?? '');
  return (
    <Card className={current ? undefined : 'border-amber-500'}>
      <CardHeader>
        <CardTitle className="text-xl">How you verify</CardTitle>
        <CardDescription>
          {current
            ? 'People see this when they tap your name, so they know what your verification means.'
            : 'Tell people how you check someone before you verify them. Trust is easier to give when it can be explained.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Label htmlFor={`statement-${me}`} className="sr-only">How you verify</Label>
        <Textarea
          id={`statement-${me}`}
          dir="auto"
          rows={3}
          maxLength={500}
          value={value}
          placeholder="Example: I only verify pharmacists I've met in person and whose registration I checked with the pharmacists' order."
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!dirty || save.isPending}
            onClick={() =>
              save.mutate(value, {
                onSuccess: () => {
                  setText(undefined);
                  toast({ title: value.trim() ? 'Statement published' : 'Statement withdrawn' });
                },
                onError: (e) => toast({ title: 'Couldn’t publish', description: e.message, variant: 'destructive' }),
              })
            }
          >
            {save.isPending && <Loader2 className="size-4 animate-spin" />}
            {value.trim() ? 'Publish statement' : 'Withdraw statement'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function roleLabel(trust: TrustState, pk: string): { label: string; icon: typeof Crown } | undefined {
  const hop = trust.verifiers.get(pk);
  if (hop === 0) return { label: 'Trust root', icon: Crown };
  if (trust.pharmacists.has(pk)) return { label: 'Verified pharmacist', icon: BadgeCheck };
  if (hop !== undefined) return { label: `Verifier (step ${hop})`, icon: ShieldCheck };
  if (trust.members.has(pk)) return { label: 'Verified member', icon: ShieldCheck };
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
            title: status === 'valid' ? `${claim.name} is now verified` : status === 'invalid' ? `${claim.name} flagged` : 'Withdrawn',
          }),
        onError: (e) => toast({ title: 'Couldn’t publish', description: e.message, variant: 'destructive' }),
      },
    );

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-lg leading-tight">{claim.name}</p>
          <p className="text-sm text-muted-foreground">
            {claim.role === 'pharmacist' ? 'Pharmacist' : 'Community member'}
            {claim.pharmacy && ` · ${claim.pharmacy}`}
            {claim.area && ` · ${claim.area}`}
          </p>
          {canVerify && claim.role === 'pharmacist' && (
            <p className="text-sm text-muted-foreground">
              {privateLicense ? (
                <>Registration number (sent to you privately): <span dir="ltr" className="font-medium text-foreground">{privateLicense}</span></>
              ) : claim.publicLicense ? (
                <>Registration number (published publicly in an old request): <span dir="ltr">{claim.publicLicense}</span></>
              ) : (
                'No registration number sent to you. Ask for it in person.'
              )}
            </p>
          )}
        </div>
        {verdict?.status === 'verified' || isRoot ? (
          <Badge className="gap-1 bg-teal-700 hover:bg-teal-700">
            <BadgeCheck className="size-3.5" aria-hidden /> {isRoot ? 'Trust root' : 'Verified'}
          </Badge>
        ) : verdict?.status === 'flagged' ? (
          <Badge variant="destructive" className="gap-1">
            <ShieldAlert className="size-3.5" aria-hidden /> Flagged
          </Badge>
        ) : canVerify && verdict?.status === 'disputed' ? (
          <Badge variant="outline" className="border-amber-600 text-amber-800 dark:text-amber-300">Disputed</Badge>
        ) : canVerify && verdict?.status === 'pending' ? (
          <Badge variant="outline">Partly verified</Badge>
        ) : (
          <Badge variant="outline">Waiting</Badge>
        )}
      </div>

      {verdict && verdict.validBy.length > 0 && (verdict.status !== 'flagged' || canVerify) && (
        <p className="text-sm text-muted-foreground">
          Verified by{' '}
          {verdict.validBy.map((pk, i) => (
            <span key={pk}>
              {i > 0 && ', '}
              <PersonName pubkey={pk} trust={trust} />
            </span>
          ))}
        </p>
      )}
      {verdict && verdict.invalidBy.length > 0 && (verdict.status === 'flagged' || canVerify) && (
        <p className="text-sm text-muted-foreground">
          Couldn't be verified by{' '}
          {verdict.invalidBy.map((pk, i) => (
            <span key={pk}>
              {i > 0 && ', '}
              <PersonName pubkey={pk} trust={trust} />
            </span>
          ))}
        </p>
      )}

      {canVerify && !isSelf && !isRoot && (
        <div className="flex flex-wrap gap-2">
          {verifiedByMe || flaggedByMe ? (
            <Button variant="outline" size="sm" disabled={attestClaim.isPending} onClick={() => act('revoked')}>
              Withdraw my {verifiedByMe ? 'verification' : 'flag'}
            </Button>
          ) : (
            <>
              <Button size="sm" className="bg-teal-700 hover:bg-teal-800" disabled={attestClaim.isPending} onClick={() => act('valid')}>
                {attestClaim.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <BadgeCheck className="size-4" aria-hidden />}
                Verify
              </Button>
              <Button size="sm" variant="outline" disabled={attestClaim.isPending} onClick={() => act('invalid')}>
                <XCircle className="size-4" aria-hidden /> Can't verify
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
  const [input, setInput] = useState('');
  const mine = [...trust.recommendedBy.entries()].filter(([, by]) => by.includes(me)).map(([pk]) => pk);

  const add = () => {
    const pk = toHexPubkey(input);
    if (!pk) return toast({ title: 'That isn’t a valid npub', variant: 'destructive' });
    if (pk === me) return toast({ title: 'You can’t recommend yourself', variant: 'destructive' });
    recommend.mutate(
      { pubkey: pk },
      {
        onSuccess: () => {
          setInput('');
          toast({ title: 'Verifier added', description: 'They can now verify pharmacists and members.' });
        },
        onError: (e) => toast({ title: 'Couldn’t publish', description: e.message, variant: 'destructive' }),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2"><Users className="size-5" aria-hidden /> People you trust to verify</CardTitle>
        <CardDescription>
          Verifiers can confirm pharmacists and community members. People they trust can verify too, up to {MAX_HOPS} steps from the trust root.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {mine.length === 0 ? (
          <p className="text-muted-foreground">You haven't added anyone yet.</p>
        ) : (
          mine.map((pk) => (
            <div key={pk} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div className="min-w-0">
                <p className="font-medium truncate"><PersonName pubkey={pk} trust={trust} /></p>
                <p className="text-sm text-muted-foreground font-mono truncate">{shortNpub(pk)}</p>
              </div>
              <Button variant="outline" size="sm" disabled={unrecommend.isPending} onClick={() => unrecommend.mutate(pk)}>
                <UserMinus className="size-4" aria-hidden /> Remove
              </Button>
            </div>
          ))
        )}
        <div className="space-y-2">
          <Label htmlFor="add-verifier">Add a verifier (their npub)</Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input id="add-verifier" value={input} onChange={(e) => setInput(e.target.value)} placeholder="npub1…" className="sm:flex-1 font-mono" />
            <Button onClick={add} disabled={!input || recommend.isPending}>
              {recommend.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
              Add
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
  const [input, setInput] = useState('');
  const [isPrivate, setIsPrivate] = useState<boolean | undefined>(undefined);
  const privateOn = isPrivate ?? myList?.isPrivate ?? true;

  const apply = (next: string[], priv = privateOn, message?: string) => {
    if (!user) {
      setOverride(next);
      toast({ title: message ?? 'Trust updated on this device' });
      return;
    }
    saveList.mutate(
      { roots: next, isPrivate: priv },
      {
        onSuccess: () => toast({ title: message ?? (priv ? 'Saved privately to your account' : 'Saved publicly to your account') }),
        onError: (e) => toast({ title: 'Couldn’t save', description: e.message, variant: 'destructive' }),
      },
    );
  };
  const add = () => {
    const pk = toHexPubkey(input);
    if (!pk) return toast({ title: 'That isn’t a valid npub', variant: 'destructive' });
    setInput('');
    // Starting from the default: keep the default people and add the new one.
    apply([...new Set([...roots, pk])]);
  };
  const remove = (pk: string) => apply(roots.filter((r) => r !== pk));
  const restoreDefault = () => {
    setOverride([]);
    if (user && myList && myList.roots.length > 0) apply([], privateOn, 'Back to the default');
    else toast({ title: 'Back to the default' });
  };

  const sourceLabel =
    source === 'account'
      ? `Your choice, saved ${myList?.isPrivate ? 'privately (encrypted, only you can read it)' : 'publicly'} to your account.`
      : source === 'device'
        ? 'Your choice, on this device only.'
        : roots.length > 0
          ? 'The default: Remedy’s partner pharmacist. Choose your own below.'
          : 'This build has no default, so choose someone below.';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Who you trust</CardTitle>
        <CardDescription>
          Everyone's trust starts with a few people. They vouch for verifiers, who verify pharmacists. You decide who those
          people are. {sourceLabel}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {roots.length === 0 ? (
          <p className="text-muted-foreground">Nobody chosen yet. Badges stay off until you trust someone.</p>
        ) : (
          <ul className="space-y-2">
            {roots.map((pk) => (
              <li key={pk} className="flex items-center justify-between gap-2">
                <p className="font-medium min-w-0 truncate">
                  <Crown className="inline size-4 mr-1 text-amber-600" aria-hidden />
                  <PersonName pubkey={pk} trust={trust} /> <span className="text-sm text-muted-foreground font-mono">{shortNpub(pk)}</span>
                </p>
                {source !== 'default' && (
                  <Button variant="ghost" size="sm" onClick={() => remove(pk)} disabled={saveList.isPending} aria-label="Stop trusting">
                    <UserMinus className="size-4" aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <Input aria-label="Add someone to trust (npub)" value={input} onChange={(e) => setInput(e.target.value)} placeholder="npub1…" className="sm:flex-1 font-mono" />
          <Button variant="outline" onClick={add} disabled={!input || saveList.isPending}>
            {saveList.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
            Trust
          </Button>
        </div>
        {user ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div className="space-y-1">
              <Label htmlFor="roots-private">Keep my list private</Label>
              <p className="text-sm text-muted-foreground">Encrypted to you, so nobody can see whom you trust.</p>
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
          <p className="text-sm text-muted-foreground">Not signed in: your choice is kept on this device only.</p>
        )}
        {source !== 'default' && (
          <Button variant="ghost" onClick={restoreDefault} disabled={saveList.isPending}>Restore default</Button>
        )}
      </CardContent>
    </Card>
  );
}

const TrustPage = () => {
  useSeoMeta({ title: 'Trust · Remedy', description: 'Who verifies pharmacists on Remedy, and how trust is earned.' });
  const { user } = useCurrentUser();
  const trust = useTrust();
  const me = user?.pubkey;
  const t = trust.data;
  const conversations = useConversations();
  const statements = useVerifierStatements(t ? [...t.verifiers.keys()] : []);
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
  const myHop = me && t ? t.verifiers.get(me) : undefined;
  const canVerify = myHop !== undefined;
  const role = me && t ? roleLabel(t, me) : undefined;

  const isDecided = (c: Claim) => {
    const status = t?.claimVerdicts.get(c.address)?.status;
    return status === 'verified' || status === 'flagged' || t?.verifiers.get(c.pubkey) === 0;
  };
  const pending = t?.claims.filter((c) => !isDecided(c)) ?? [];
  const decided = t?.claims.filter(isDecided) ?? [];

  return (
    <RemedyLayout>
      <section className="mb-6 space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Trust</h1>
        <p className="text-lg text-muted-foreground" lang="ar" dir="rtl">الثقة</p>
        <ol className="grid gap-2 sm:grid-cols-3 pt-2 text-sm">
          <li className="rounded-lg bg-muted p-3"><strong>1. Trust root.</strong> A pharmacist the community knows vouches for the first verifiers.</li>
          <li className="rounded-lg bg-muted p-3"><strong>2. Verifiers.</strong> They check people in person and verify pharmacists and members.</li>
          <li className="rounded-lg bg-muted p-3"><strong>3. Batch checked.</strong> Verified pharmacists confirm packages are genuine. No company decides.</li>
        </ol>
      </section>

      <div className="space-y-6">
        <Card>
          <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Your status</p>
              {!user ? (
                <p className="text-lg font-semibold">Not signed in</p>
              ) : trust.isLoading ? (
                <Skeleton className="h-6 w-40 mt-1" />
              ) : role ? (
                <p className="text-lg font-semibold flex items-center gap-2"><role.icon className="size-5 text-teal-700" aria-hidden /> {role.label}</p>
              ) : (
                <p className="text-lg font-semibold">Not verified yet</p>
              )}
              {me && t && myHop !== undefined && myHop > 0 && (
                <p className="text-sm text-muted-foreground">
                  Recommended by{' '}
                  {(t.recommendedBy.get(me) ?? []).map((pk, i) => (
                    <span key={pk}>{i > 0 && ', '}<PersonName pubkey={pk} trust={t} /></span>
                  ))}
                </p>
              )}
            </div>
            {user && !trust.isLoading && !role && (
              <Button asChild className="bg-teal-700 hover:bg-teal-800"><Link to="/verify">Get verified</Link></Button>
            )}
          </CardContent>
        </Card>

        {trust.isLoading ? (
          <Card><CardContent className="p-6 space-y-3"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></CardContent></Card>
        ) : trust.isError && !t ? (
          <Card><CardContent className="p-6 text-muted-foreground">Couldn't reach the relays to check who is verified. Badges stay off until it loads; try again in a moment.</CardContent></Card>
        ) : t && (
          <StatementsContext.Provider value={statementMap}>
            {canVerify && me && statements.isSuccess && <StatementCard me={me} current={statementMap.get(me)} />}
            {canVerify && me && <ReportsCard me={me} />}
            {canVerify && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl">Waiting for verification ({pending.length})</CardTitle>
                  <CardDescription>Only verify people you've checked yourself: in person, or their license with the pharmacists' order.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {pending.length === 0 ? <p className="text-muted-foreground">Nobody is waiting.</p> : pending.map((c) => <ClaimRow key={c.address} claim={c} trust={t} me={me} canVerify privateLicense={privateLicenses.get(c.pubkey)} />)}
                </CardContent>
              </Card>
            )}

            {me && canVerify && myHop! < MAX_HOPS && <VerifierList trust={t} me={me} />}

            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Verified and flagged ({decided.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {decided.length === 0 ? <p className="text-muted-foreground">No one verified yet.</p> : decided.map((c) => <ClaimRow key={c.address} claim={c} trust={t} me={me} canVerify={canVerify} privateLicense={privateLicenses.get(c.pubkey)} />)}
              </CardContent>
            </Card>
          </StatementsContext.Provider>
        )}

        <TrustRootSettings trust={t} />
      </div>
    </RemedyLayout>
  );
};

export default TrustPage;
