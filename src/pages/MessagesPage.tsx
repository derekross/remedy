import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PersonAvatar } from '@/components/remedy/PersonAvatar';
import { useSeoMeta } from '@unhead/react';
import { Archive, ArchiveRestore, ArrowLeft, BellOff, Check, ExternalLink, Loader2, Lock, MoreHorizontal, Phone, Send, ShieldCheck, Volume2 } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { EmptyState } from '@/components/remedy/brand/EmptyState';
import { PageHeader } from '@/components/remedy/brand/PageHeader';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useInboxPrefs } from '@/hooks/useInboxPrefs';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useConversations, useIdentities, useSendMessage } from '@/hooks/useMessages';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { useCloseOffer, useListing } from '@/hooks/useRemedyListings';
import { useToast } from '@/hooks/useToast';
import { useT, type Key } from '@/i18n';
import {
  CONTACT_CHANNELS,
  channelLabel,
  contactUrl,
  displayContact,
  parseContactInput,
  type ContactChannel,
  type ContactDetail,
} from '@/lib/remedy/contactLinks';
import { findArea } from '@/lib/remedy/areas';
import type { Listing } from '@/lib/remedy/listings';
import { medicineNames } from '@/lib/remedy/medicineName';
import { sameMedicine } from '@/lib/remedy/medicineKey';
import { archive, isArchived, isMuted, mute, sortInbox, unarchive, unmute } from '@/lib/remedy/inboxPrefs';
import { parseCoordinate, type Conversation, type Message } from '@/lib/remedy/messages';

const TIME_FORMAT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };

function useTimeLabel() {
  const { formatDate } = useT();
  return (ts: number) => formatDate(ts * 1000, TIME_FORMAT);
}

function threadHref(coordinate: string, peer: string) {
  return `/messages?${new URLSearchParams({ listing: coordinate, peer })}`;
}

/** "Paracetamol 500 mg tablet" in the current language: medicine name via pick(), form via offer.forms. */
function useListingName() {
  const { t, pick } = useT();
  return (listing: Listing): string => {
    const medicine = pick(medicineNames(listing));
    const formKey = listing.form && (`offer.forms.${listing.form.toLowerCase()}` as Key);
    const form = formKey && t(formKey) !== formKey ? t(formKey) : listing.form;
    return [medicine, listing.strength, form].filter(Boolean).join(' ');
  };
}

/** "Continue on WhatsApp" card for a contact detail shared inside the conversation. */
function ContactCard({ contact, fromMe, prefill }: { contact: ContactDetail; fromMe: boolean; prefill: string }) {
  const { t } = useT();
  const label = channelLabel(contact.channel);
  if (fromMe) {
    return (
      <p className="text-sm opacity-90">
        {t('messages.contact.youShared', { app: label })} <span dir="ltr">{displayContact(contact)}</span>
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm">
        {label}: <span dir="ltr" className="font-medium">{displayContact(contact)}</span>
      </p>
      <Button asChild size="sm" className="bg-green-700 hover:bg-green-800 text-white">
        <a href={contactUrl(contact, contact.channel === 'whatsapp' ? prefill : undefined)} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="size-4" aria-hidden /> {t('messages.contact.continueOn', { app: label })}
        </a>
      </Button>
    </div>
  );
}

function MessageBubble({ message, prefill }: { message: Message; prefill: string }) {
  const timeLabel = useTimeLabel();
  return (
    <div className={message.fromMe ? 'flex justify-end' : 'flex justify-start'}>
      <div
        className={
          message.fromMe
            ? 'max-w-[85%] rounded-md rounded-ee-none bg-band text-band-foreground px-4 py-2 space-y-2'
            : 'max-w-[85%] rounded-md rounded-es-none border-[1.5px] border-ink bg-card px-4 py-2 space-y-2'
        }
      >
        {/* The text is a plain fallback for other NIP-17 clients; the contact card replaces it here. */}
        {message.text && !message.contact && (
          <p dir="auto" className="whitespace-pre-wrap break-words">
            {message.text}
          </p>
        )}
        {message.contact && <ContactCard contact={message.contact} fromMe={message.fromMe} prefill={prefill} />}
        <p className="text-xs opacity-70">{timeLabel(message.createdAt)}</p>
      </div>
    </div>
  );
}

function ShareContact({ onShare, pending }: { onShare: (c: ContactDetail) => void; pending: boolean }) {
  const [saved, setSaved] = useLocalStorage<{ channel: ContactChannel; input: string }>('remedy:my-contact', {
    channel: 'whatsapp',
    input: '',
  });
  const [channel, setChannel] = useState<ContactChannel>(saved.channel);
  const [input, setInput] = useState(saved.input);
  const parsed = parseContactInput(channel, input);
  const meta = CONTACT_CHANNELS.find((c) => c.id === channel);
  const { t } = useT();

  return (
    <div className="rounded-xl border p-3 space-y-3">
      <div>
        <p className="font-medium flex items-center gap-2">
          <Phone className="size-4 text-band-ink" aria-hidden /> {t('messages.contact.title')}
        </p>
        <p className="text-sm text-muted-foreground">{t('messages.contact.privacy')}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-2">
        <Select value={channel} onValueChange={(v) => setChannel(v as ContactChannel)}>
          <SelectTrigger aria-label={t('messages.contact.app')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CONTACT_CHANNELS.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          dir="ltr"
          inputMode={channel === 'telegram' ? 'text' : 'tel'}
          placeholder={meta && t(meta.placeholder)}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label={t('messages.contact.inputLabel')}
          aria-invalid={input !== '' && !parsed}
        />
      </div>
      {input !== '' && !parsed && (
        <p className="text-sm text-destructive">{t('messages.contact.invalid')}</p>
      )}
      <Button
        variant="outline"
        disabled={!parsed || pending}
        onClick={() => {
          if (!parsed) return;
          setSaved({ channel, input });
          onShare(parsed);
        }}
      >
        <Lock className="size-4" aria-hidden /> {t('messages.contact.share')}
      </Button>
    </div>
  );
}

function Thread({ coordinate, peer }: { coordinate: string; peer: string }) {
  const { t, pick } = useT();
  const listingName = useListingName();
  const areaName = (name: string) => {
    const area = findArea(name);
    return area ? pick({ en: area.name, ar: area.nameAr }) : name;
  };
  const { toast } = useToast();
  const { user } = useCurrentUser();
  const identities = useIdentities();
  const conversations = useConversations();
  const listing = useListing(coordinate);
  const send = useSendMessage();
  const closeOffer = useCloseOffer();
  const { needs, closeNeed } = useMyNeeds();
  const [text, setText] = useState<string | undefined>(undefined);
  const { prefs, update } = useInboxPrefs();
  const navigate = useNavigate();
  const [confirmMute, setConfirmMute] = useState(false);

  const coord = parseCoordinate(coordinate);
  const mine = useMemo(() => new Set(identities.map((i) => i.pubkey)), [identities]);
  const conversation = (conversations.data ?? []).find((c) => c.coordinate === coordinate && c.peer === peer);
  const iOwnListing = !!coord && mine.has(coord.pubkey);
  const me = conversation?.me ?? (iOwnListing ? coord?.pubkey : undefined);
  const from = identities.find((i) => i.pubkey === me);
  const l = listing.data;

  if (!coord) return <Alert><AlertDescription>{t('messages.thread.broken')}</AlertDescription></Alert>;
  if (iOwnListing && peer === coord.pubkey) {
    return <Alert><AlertDescription>{t('messages.thread.ownListing')}</AlertDescription></Alert>;
  }
  // Only the listing's author or someone talking to its author belongs here.
  if (!iOwnListing && peer !== coord.pubkey) {
    return <Alert><AlertDescription>{t('messages.thread.broken')}</AlertDescription></Alert>;
  }

  const name = l ? listingName(l) : conversation?.subject ?? t('messages.thread.thisMedicine');
  const subject = l?.title ?? conversation?.subject ?? name;
  const defaultText =
    l?.type === 'need'
      ? t('messages.thread.draftForNeed', { name })
      : t('messages.thread.draftForOffer', { name });
  const draft = text ?? (conversation ? '' : defaultText);
  const prefill = t('messages.thread.chatPrefill', { name });
  const peerRole = l ? (iOwnListing ? (l.type === 'offer' ? 'seeker' : 'helper') : l.type === 'offer' ? 'giver' : 'requester') : 'contact';

  const doSend = (body: string, contact?: ContactDetail) =>
    send.mutate(
      { from, useAccount: !!user && l?.type === 'need', peer, coordinate, subject, text: body, contact },
      {
        onSuccess: () => setText(''),
        onError: (e) => toast({ title: t('messages.thread.notSent'), description: e instanceof Error ? e.message : String(e), variant: 'destructive' }),
      },
    );

  // Seeker side: an active request on this device for the same medicine can be closed from here.
  const myMatchingNeed = l?.type === 'offer' && !iOwnListing
    ? needs.find((n) => n.status === 'active' && sameMedicine(n, l))
    : undefined;
  const ownNeed = iOwnListing && l?.type === 'need' ? needs.find((n) => n.pubkey === coord.pubkey && n.d === coord.d) : undefined;
  const closed = l?.status === 'sold';
  const muted = isMuted(prefs, peer);
  const archived = !!conversation && isArchived(prefs, conversation);

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ms-2">
        <Link to="/messages">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t('messages.thread.back')}
        </Link>
      </Button>

      <Card className="overflow-hidden">
        {/* The package photo from the listing, so both sides see what they're talking about. */}
        {l?.type === 'offer' && l.image && (
          <a href={l.image} target="_blank" rel="noopener noreferrer" className="block bg-muted" aria-label={t('messages.thread.photo', { name })}>
            <img src={l.image} alt={t('messages.thread.photo', { name })} referrerPolicy="no-referrer" className="mx-auto max-h-64 w-full object-contain" />
          </a>
        )}
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <PersonAvatar pubkey={peer} size={40} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <CardTitle className="text-xl">{listing.isLoading ? <Skeleton className="h-6 w-48" /> : name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {l?.type === 'need' ? t('messages.thread.request') : t('messages.thread.offer')}
                {l?.area && ` · ${areaName(l.area)}`} · {t(`messages.thread.talkingWith.${peerRole}`)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {closed && <Badge variant="secondary">{t('messages.thread.closed')}</Badge>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t('messages.manage.menu')}>
                    <MoreHorizontal className="size-5" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {conversation && !muted && (archived ? (
                    <DropdownMenuItem onSelect={() => update((p) => unarchive(p, conversation.key))}>
                      <ArchiveRestore className="size-4" aria-hidden /> {t('messages.manage.unarchive')}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      onSelect={() => {
                        update((p) => archive(p, conversation));
                        toast({ title: t('messages.manage.archived') });
                        navigate('/messages');
                      }}
                    >
                      <Archive className="size-4" aria-hidden /> {t('messages.manage.archive')}
                    </DropdownMenuItem>
                  ))}
                  {muted ? (
                    <DropdownMenuItem onSelect={() => update((p) => unmute(p, peer))}>
                      <Volume2 className="size-4" aria-hidden /> {t('messages.manage.unmute')}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => setConfirmMute(true)} className="text-destructive focus:text-destructive">
                      <BellOff className="size-4" aria-hidden /> {t('messages.manage.mute')}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <AlertDialog open={confirmMute} onOpenChange={setConfirmMute}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('messages.manage.muteTitle')}</AlertDialogTitle>
                <AlertDialogDescription>{t('messages.manage.muteBody')}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('messages.manage.cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    update((p) => mute(p, peer));
                    toast({ title: t('messages.manage.mutedToast') });
                    navigate('/messages');
                  }}
                >
                  {t('messages.manage.mute')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardHeader>
        <CardContent className="space-y-3">
          {iOwnListing && l && !closed && (
            <>
              {l.type === 'offer' && user?.pubkey === l.event.pubkey && (
                <Button
                  className="w-full"
                  disabled={closeOffer.isPending}
                  onClick={() => closeOffer.mutate(l, { onSuccess: () => toast({ title: t('messages.thread.markedGiven') }) })}
                >
                  {closeOffer.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
                  {t('messages.thread.markGiven')}
                </Button>
              )}
              {ownNeed && (
                <Button
                  className="w-full"
                  disabled={closeNeed.isPending}
                  onClick={() => closeNeed.mutate(ownNeed.d, { onSuccess: () => toast({ title: t('messages.thread.requestClosed') }) })}
                >
                  <Check className="size-4" aria-hidden /> {t('messages.thread.received')}
                </Button>
              )}
            </>
          )}
          {myMatchingNeed && (
            <Button
              variant="outline"
              className="w-full"
              disabled={closeNeed.isPending}
              onClick={() => closeNeed.mutate(myMatchingNeed.d, { onSuccess: () => toast({ title: t('messages.thread.myRequestClosed') }) })}
            >
              <Check className="size-4" aria-hidden /> {t('messages.thread.receivedCloseMine')}
            </Button>
          )}
          <p className="text-sm text-muted-foreground flex gap-2">
            <ShieldCheck className="size-4 shrink-0 mt-0.5 text-band-ink" aria-hidden />
            {t('messages.thread.safety')}
          </p>
        </CardContent>
      </Card>

      <div className="space-y-3" aria-live="polite">
        {conversations.isLoading && me ? (
          <Skeleton className="h-16 w-2/3" />
        ) : (
          conversation?.messages.map((m) => <MessageBubble key={m.id} message={m} prefill={prefill} />)
        )}
      </div>

      {muted && (
        <Alert>
          <BellOff className="size-4" aria-hidden />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            {t('messages.manage.mutedBanner')}
            <Button size="sm" variant="outline" onClick={() => update((p) => unmute(p, peer))}>{t('messages.manage.unmute')}</Button>
          </AlertDescription>
        </Alert>
      )}

      {!closed && !muted && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <Label htmlFor="message" className="sr-only">{t('messages.thread.messageLabel')}</Label>
            <Textarea
              id="message"
              dir="auto"
              rows={3}
              value={draft}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('messages.thread.placeholder')}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Lock className="size-3" aria-hidden />
                {from || (!!user && l?.type === 'need') ? t('messages.thread.encrypted') : t('messages.thread.encryptedOneTime')}
              </p>
              <Button
                disabled={!draft.trim() || send.isPending}
                onClick={() => doSend(draft.trim())}
              >
                {send.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
                {t('messages.thread.send')}
              </Button>
            </div>
            {conversation && (
              <ShareContact
                pending={send.isPending}
                onShare={(c) => doSend(`My ${channelLabel(c.channel)}: ${displayContact(c)}`, c)}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Archived or muted conversations, folded away under the list. */
function HiddenSection({ title, items, action }: { title: string; items: Conversation[]; action: (c: Conversation) => { label: string; run: () => void } }) {
  if (items.length === 0) return null;
  return (
    <details className="rounded-xl bg-card px-4 py-3">
      <summary className="cursor-pointer type-subhead font-semibold text-muted-foreground">{title} ({items.length})</summary>
      <div className="mt-3 space-y-2">
        {items.map((c) => {
          const a = action(c);
          return (
            <div key={c.key} className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><ConversationRow conversation={c} /></div>
              <Button size="sm" variant="outline" onClick={a.run}>{a.label}</Button>
            </div>
          );
        })}
      </div>
    </details>
  );
}

function ConversationRow({ conversation }: { conversation: Conversation }) {
  const { t } = useT();
  const timeLabel = useTimeLabel();
  const last = conversation.messages[conversation.messages.length - 1];
  if (!conversation.coordinate) return null;
  return (
    <Link
      to={threadHref(conversation.coordinate, conversation.peer)}
      className="flex items-start gap-3 rounded-xl border p-4 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <PersonAvatar pubkey={conversation.peer} size={36} className="mt-0.5" />
      <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium truncate">{conversation.subject ?? t('messages.conversation')}</p>
        <span className="text-xs text-muted-foreground shrink-0">{timeLabel(conversation.lastAt)}</span>
      </div>
      {last && (
        <p dir="auto" className="text-sm text-muted-foreground truncate">
          {last.fromMe ? t('messages.you') : ''}
          {last.contact ? t('messages.contactShared', { app: channelLabel(last.contact.channel) }) : last.text}
        </p>
      )}
      </div>
    </Link>
  );
}

const MessagesPage = () => {
  const { t } = useT();
  useSeoMeta({ title: t('messages.seo.title'), description: t('messages.seo.description') });
  const [params] = useSearchParams();
  const listing = params.get('listing');
  const peer = params.get('peer');
  const conversations = useConversations();
  const identities = useIdentities();
  const { prefs, update } = useInboxPrefs();
  const inbox = sortInbox(conversations.data ?? [], prefs);

  return (
    <RemedyLayout>
      {listing && peer && /^[0-9a-f]{64}$/.test(peer) ? (
        <Thread coordinate={listing} peer={peer} />
      ) : (
        <section className="space-y-4">
          <PageHeader title={t('messages.title')} className="mb-0">
            <p className="text-muted-foreground">{t('messages.intro')}</p>
          </PageHeader>
          {identities.length === 0 ? (
            <EmptyState>{t('messages.emptyNoIdentity')}</EmptyState>
          ) : conversations.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : (conversations.data ?? []).length === 0 ? (
            <EmptyState>{t('messages.empty')}</EmptyState>
          ) : (
            <div className="space-y-3">
              {inbox.active.length === 0 ? (
                <p className="px-1 type-subhead text-muted-foreground">{t('messages.manage.allHidden')}</p>
              ) : (
                <div className="space-y-2">
                  {inbox.active.map((c) => <ConversationRow key={c.key} conversation={c} />)}
                </div>
              )}
              <HiddenSection
                title={t('messages.manage.archivedSection')}
                items={inbox.archived}
                action={(c) => ({ label: t('messages.manage.unarchive'), run: () => update((p) => unarchive(p, c.key)) })}
              />
              <HiddenSection
                title={t('messages.manage.mutedSection')}
                items={inbox.muted}
                action={(c) => ({ label: t('messages.manage.unmute'), run: () => update((p) => unmute(p, c.peer)) })}
              />
            </div>
          )}
        </section>
      )}
    </RemedyLayout>
  );
};

export default MessagesPage;
