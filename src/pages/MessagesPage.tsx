import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSeoMeta } from '@unhead/react';
import { ArrowLeft, Check, ExternalLink, Loader2, Lock, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';

import { RemedyLayout } from '@/components/remedy/RemedyLayout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useConversations, useIdentities, useSendMessage } from '@/hooks/useMessages';
import { useMyNeeds } from '@/hooks/useMyNeeds';
import { useCloseOffer, useListing } from '@/hooks/useRemedyListings';
import { useToast } from '@/hooks/useToast';
import {
  CONTACT_CHANNELS,
  channelLabel,
  contactUrl,
  displayContact,
  parseContactInput,
  type ContactChannel,
  type ContactDetail,
} from '@/lib/remedy/contactLinks';
import type { Listing } from '@/lib/remedy/listings';
import { findCard } from '@/lib/remedy/medicineCards';
import { parseCoordinate, type Conversation, type Message } from '@/lib/remedy/messages';

function timeLabel(ts: number): string {
  return new Date(ts * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function threadHref(coordinate: string, peer: string) {
  return `/messages?${new URLSearchParams({ listing: coordinate, peer })}`;
}

function listingName(listing: Listing): string {
  const card = findCard(listing.ingredient);
  return [card?.nameEn ?? listing.ingredient, listing.strength, listing.form].filter(Boolean).join(' ');
}

/** "Continue on WhatsApp" card for a contact detail shared inside the conversation. */
function ContactCard({ contact, fromMe, prefill }: { contact: ContactDetail; fromMe: boolean; prefill: string }) {
  const label = channelLabel(contact.channel);
  if (fromMe) {
    return (
      <p className="text-sm opacity-90">
        You shared your {label}: <span dir="ltr">{displayContact(contact)}</span>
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
          <ExternalLink className="size-4" aria-hidden /> Continue on {label}
        </a>
      </Button>
    </div>
  );
}

function MessageBubble({ message, prefill }: { message: Message; prefill: string }) {
  return (
    <div className={message.fromMe ? 'flex justify-end' : 'flex justify-start'}>
      <div
        className={
          message.fromMe
            ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-teal-700 text-white px-4 py-2 space-y-2'
            : 'max-w-[85%] rounded-2xl rounded-bl-sm bg-muted px-4 py-2 space-y-2'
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

  return (
    <div className="rounded-xl border p-3 space-y-3">
      <div>
        <p className="font-medium flex items-center gap-2">
          <Phone className="size-4 text-teal-700" aria-hidden /> Continue on WhatsApp, Signal or Telegram
        </p>
        <p className="text-sm text-muted-foreground">
          Only this person sees it, inside this encrypted conversation. It is never added to a public listing.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-2">
        <Select value={channel} onValueChange={(v) => setChannel(v as ContactChannel)}>
          <SelectTrigger aria-label="App">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CONTACT_CHANNELS.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label} · {c.labelAr}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          dir="ltr"
          inputMode={channel === 'telegram' ? 'text' : 'tel'}
          placeholder={meta?.placeholder}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Your number or username"
          aria-invalid={input !== '' && !parsed}
        />
      </div>
      {input !== '' && !parsed && (
        <p className="text-sm text-destructive">Use your full international number, starting with + and the country code.</p>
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
        <Lock className="size-4" aria-hidden /> Share with this person only
      </Button>
    </div>
  );
}

function Thread({ coordinate, peer }: { coordinate: string; peer: string }) {
  const { toast } = useToast();
  const { user } = useCurrentUser();
  const identities = useIdentities();
  const conversations = useConversations();
  const listing = useListing(coordinate);
  const send = useSendMessage();
  const closeOffer = useCloseOffer();
  const { needs, closeNeed } = useMyNeeds();
  const [text, setText] = useState<string | undefined>(undefined);

  const coord = parseCoordinate(coordinate);
  const mine = useMemo(() => new Set(identities.map((i) => i.pubkey)), [identities]);
  const conversation = (conversations.data ?? []).find((c) => c.coordinate === coordinate && c.peer === peer);
  const iOwnListing = !!coord && mine.has(coord.pubkey);
  const me = conversation?.me ?? (iOwnListing ? coord?.pubkey : undefined);
  const from = identities.find((i) => i.pubkey === me);
  const l = listing.data;

  if (!coord) return <Alert><AlertDescription>This conversation link is broken.</AlertDescription></Alert>;
  if (iOwnListing && peer === coord.pubkey) {
    return <Alert><AlertDescription>This is your own listing. Replies from others show up under Messages.</AlertDescription></Alert>;
  }
  // Only the listing's author or someone talking to its author belongs here.
  if (!iOwnListing && peer !== coord.pubkey) {
    return <Alert><AlertDescription>This conversation link is broken.</AlertDescription></Alert>;
  }

  const name = l ? listingName(l) : conversation?.subject ?? 'this medicine';
  const subject = l?.title ?? conversation?.subject ?? name;
  const defaultText =
    l?.type === 'need'
      ? `Hi, I have ${name} to share. Where would be a safe place to meet?`
      : `Hi, I need ${name}. Is it still available?`;
  const draft = text ?? (conversation ? '' : defaultText);
  const prefill = `Hi, it's about ${name} on Remedy.`;
  const peerRole = l ? (iOwnListing ? (l.type === 'offer' ? 'Seeker' : 'Helper') : l.type === 'offer' ? 'Giver' : 'Requester') : 'Contact';

  const doSend = (body: string, contact?: ContactDetail) =>
    send.mutate(
      { from, useAccount: !!user && l?.type === 'need', peer, coordinate, subject, text: body, contact },
      {
        onSuccess: () => setText(''),
        onError: (e) => toast({ title: 'Message not sent', description: e instanceof Error ? e.message : String(e), variant: 'destructive' }),
      },
    );

  // Seeker side: an active request on this device for the same medicine can be closed from here.
  const myMatchingNeed = l?.type === 'offer' && !iOwnListing
    ? needs.find((n) => n.status === 'active' && n.ingredient === l.ingredient)
    : undefined;
  const ownNeed = iOwnListing && l?.type === 'need' ? needs.find((n) => n.pubkey === coord.pubkey && n.d === coord.d) : undefined;
  const closed = l?.status === 'sold';

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/messages">
          <ArrowLeft className="size-4" aria-hidden /> All messages
        </Link>
      </Button>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-xl">{listing.isLoading ? <Skeleton className="h-6 w-48" /> : name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {l?.type === 'need' ? 'Request' : 'Offer'}
                {l?.area && ` · ${l.area}`} · talking with the {peerRole.toLowerCase()}
              </p>
            </div>
            {closed && <Badge variant="secondary">Closed</Badge>}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {iOwnListing && l && !closed && (
            <>
              {l.type === 'offer' && user?.pubkey === l.event.pubkey && (
                <Button
                  className="w-full bg-teal-700 hover:bg-teal-800"
                  disabled={closeOffer.isPending}
                  onClick={() => closeOffer.mutate(l, { onSuccess: () => toast({ title: 'Marked as given. Thank you!' }) })}
                >
                  {closeOffer.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
                  Mark as given · تم التسليم
                </Button>
              )}
              {ownNeed && (
                <Button
                  className="w-full bg-teal-700 hover:bg-teal-800"
                  disabled={closeNeed.isPending}
                  onClick={() => closeNeed.mutate(ownNeed.d, { onSuccess: () => toast({ title: 'Request closed. Glad you found it.' }) })}
                >
                  <Check className="size-4" aria-hidden /> I received it · استلمته
                </Button>
              )}
            </>
          )}
          {myMatchingNeed && (
            <Button
              variant="outline"
              className="w-full"
              disabled={closeNeed.isPending}
              onClick={() => closeNeed.mutate(myMatchingNeed.d, { onSuccess: () => toast({ title: 'Your request is closed.' }) })}
            >
              <Check className="size-4" aria-hidden /> I received it: close my request
            </Button>
          )}
          <p className="text-sm text-muted-foreground flex gap-2">
            <ShieldCheck className="size-4 shrink-0 mt-0.5 text-teal-700" aria-hidden />
            Meet somewhere public or at a pharmacy. Check the seal and expiry date before taking any medicine.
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

      {!closed && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <Label htmlFor="message" className="sr-only">Message</Label>
            <Textarea
              id="message"
              dir="auto"
              rows={3}
              value={draft}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Lock className="size-3" aria-hidden />
                {from || (!!user && l?.type === 'need') ? 'End-to-end encrypted' : 'Encrypted, from a one-time identity not linked to you'}
              </p>
              <Button
                className="bg-teal-700 hover:bg-teal-800"
                disabled={!draft.trim() || send.isPending}
                onClick={() => doSend(draft.trim())}
              >
                {send.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
                Send · إرسال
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

function ConversationRow({ conversation }: { conversation: Conversation }) {
  const last = conversation.messages[conversation.messages.length - 1];
  if (!conversation.coordinate) return null;
  return (
    <Link
      to={threadHref(conversation.coordinate, conversation.peer)}
      className="block rounded-xl border p-4 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium truncate">{conversation.subject ?? 'Conversation'}</p>
        <span className="text-xs text-muted-foreground shrink-0">{timeLabel(conversation.lastAt)}</span>
      </div>
      {last && (
        <p dir="auto" className="text-sm text-muted-foreground truncate">
          {last.fromMe ? 'You: ' : ''}
          {last.contact ? `${channelLabel(last.contact.channel)} shared` : last.text}
        </p>
      )}
    </Link>
  );
}

const MessagesPage = () => {
  useSeoMeta({ title: 'Messages · Remedy', description: 'Private, encrypted conversations about medicine.' });
  const [params] = useSearchParams();
  const listing = params.get('listing');
  const peer = params.get('peer');
  const conversations = useConversations();
  const identities = useIdentities();

  return (
    <RemedyLayout>
      {listing && peer && /^[0-9a-f]{64}$/.test(peer) ? (
        <Thread coordinate={listing} peer={peer} />
      ) : (
        <section className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight">Messages</h1>
            <p className="text-muted-foreground" lang="ar" dir="rtl">الرسائل</p>
            <p className="text-muted-foreground">
              Encrypted conversations about your requests and offers. From here you can move to WhatsApp, Signal or Telegram.
            </p>
          </div>
          {identities.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 px-8 text-center text-muted-foreground">
                No conversations yet. Post a request, share a medicine, or tap “Contact” on a listing.
              </CardContent>
            </Card>
          ) : conversations.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : (conversations.data ?? []).length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 px-8 text-center text-muted-foreground">
                <MessageCircle className="size-8 mx-auto mb-3 text-teal-700" aria-hidden />
                No conversations yet. Tap “Contact” on a listing to start one.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {(conversations.data ?? []).map((c) => (
                <ConversationRow key={c.key} conversation={c} />
              ))}
            </div>
          )}
        </section>
      )}
    </RemedyLayout>
  );
};

export default MessagesPage;
