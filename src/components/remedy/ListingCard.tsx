import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import { Clock, Loader2, MapPin, MessageCircle } from 'lucide-react';

import { Pill } from '@/components/remedy/brand/PageHeader';
import { SealIcon } from '@/components/remedy/brand/SealBadge';
import { PersonAvatar } from '@/components/remedy/PersonAvatar';
import { Button } from '@/components/ui/button';
import type { Listing } from '@/lib/remedy/listings';
import { medicineNames } from '@/lib/remedy/medicineName';
import { findArea } from '@/lib/remedy/areas';
import { cn } from '@/lib/utils';
import { useT, type Key } from '@/i18n';

interface ListingCardProps {
  listing: Listing;
  /** For offers: whether the AI checker approved it. Undefined for needs. */
  approved?: boolean;
  /** For approved offers: the checker found the box in Lebanon's MoPH lists. */
  registry?: { regNo: string; release: string; marketed: boolean };
  /** Highlight as a match for one of the user's needs. */
  isMatch?: boolean;
  /** Link to a private conversation with whoever posted it. Omit for your own listings. */
  contactHref?: string;
  /** The poster is a verified pharmacist / verified member. */
  posterBadge?: 'pharmacist' | 'member';
  /** Names of verified pharmacists who batch checked this offer. */
  batchCheckedBy?: string[];
  /** Flagged by a verifier or pharmacist. */
  flagged?: boolean;
  /** Shown to verified pharmacists: confirm the package after checking it. */
  onBatchCheck?: () => void;
  /** Extra actions shown after the main buttons (e.g. Report). */
  extraActions?: ReactNode;
  batchCheckPending?: boolean;
}

function timeAgo(ts: number, t: (key: Key, vars?: Record<string, number>) => string): string {
  const s = Math.floor(Date.now() / 1000) - ts;
  if (s < 60) return t('listing.time.justNow');
  if (s < 3600) return t('listing.time.minutes', { count: Math.floor(s / 60) });
  if (s < 86400) return t('listing.time.hours', { count: Math.floor(s / 3600) });
  return t('listing.time.days', { count: Math.floor(s / 86400) });
}

/** A medicine form in the current language; forms we don't know are shown as published. */
function formLabel(form: string, t: (key: Key) => string): string {
  const key = `listing.forms.${form.toLowerCase()}` as Key;
  const label = t(key);
  return label === key ? form : label;
}

/** Left-to-right isolate (LRI…PDI): keeps "500 mg" and "2027-03" intact inside Arabic text. */
const ltr = (s: string) => `\u2066${s}\u2069`;

/** Short npub for photo credit lines: npub1abcd…wxyz. */
function shortNpub(pubkey: string): string {
  const n = nip19.npubEncode(pubkey);
  return `${n.slice(0, 9)}…${n.slice(-4)}`;
}

/** Package photo, or a tinted tile with the medicine name when there's no photo. */
function Thumb({ src, name }: { src?: string; name: string }) {
  return (
    <div className="relative size-[84px] shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-tint to-[#5ac8fa] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]">
      {src ? (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : (
        <span className="flex size-full items-end p-2 text-[11px] font-semibold leading-tight text-white">{name}</span>
      )}
    </div>
  );
}

export function ListingCard({ listing, approved, registry, isMatch, contactHref, posterBadge, batchCheckedBy, flagged, onBatchCheck, batchCheckPending, extraActions }: ListingCardProps) {
  const area = listing.area ? findArea(listing.area) : undefined;
  const { t, pick } = useT();
  const name = pick(medicineNames(listing));
  const areaName = area ? pick({ en: area.name, ar: area.nameAr, fr: area.nameFr }) : listing.area;
  const batchChecked = Boolean(batchCheckedBy && batchCheckedBy.length > 0);
  const details = [listing.strength && ltr(listing.strength), listing.form && formLabel(listing.form, t)].filter(Boolean).join(' · ');

  return (
    <article
      className={cn(
        'overflow-hidden rounded-[22px] bg-card text-card-foreground shadow-sm ring-1 ring-black/[0.04]',
        flagged ? 'ring-2 ring-flag' : isMatch && 'ring-2 ring-primary',
      )}
    >
      {!flagged && isMatch && <p className="bg-tint-soft px-4 py-1.5 type-footnote font-semibold text-tint">{t('listing.match')}</p>}
      <div className="space-y-3 p-3">
        <div className="flex items-start gap-3">
          <Thumb src={listing.type === 'offer' ? listing.image : undefined} name={name} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div>
              <h3 className="text-[18px] font-semibold leading-tight tracking-tight">{name}</h3>
              {details && <p className="mt-0.5 type-footnote text-muted-foreground">{details}</p>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {listing.area && (
                <Pill tone="gray"><MapPin aria-hidden />{areaName}</Pill>
              )}
              {flagged && <Pill tone="red">{t('listing.badge.flagged')}</Pill>}
              {batchChecked && <Pill tone="green">{t('listing.badge.batchChecked')}</Pill>}
              {posterBadge && (
                <Pill tone="green">{posterBadge === 'pharmacist' ? t('listing.badge.pharmacist') : t('listing.badge.member')}</Pill>
              )}
              {listing.type === 'offer' && approved && registry && (
                <span title={t('listing.badge.registryHelp', { regNo: registry.regNo, date: registry.release })}>
                  <Pill tone="blue">{registry.marketed ? t('listing.badge.registered') : t('listing.badge.registeredNotMarketed')}</Pill>
                </span>
              )}
              {listing.type === 'offer' && (approved
                ? <Pill tone="blue">{t('listing.badge.approved')}</Pill>
                : <Pill tone="amber">{t('listing.badge.notApproved')}</Pill>)}
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground">
              {listing.expiry && <span>{t('listing.expiry', { date: ltr(listing.expiry) })}</span>}
              <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden />{timeAgo(listing.createdAt, t)}</span>
              <span dir="ltr" className="inline-flex min-w-0 items-center gap-1.5">
                <PersonAvatar pubkey={listing.event.pubkey} size={18} labelled={false} />
                <span className="truncate">{listing.type === 'offer' && listing.image ? t('listing.photoBy', { npub: shortNpub(listing.event.pubkey) }) : shortNpub(listing.event.pubkey)}</span>
              </span>
            </p>
          </div>
        </div>

        {batchChecked && batchCheckedBy && (
          <p className="type-subhead font-medium text-verified-ink">{t('listing.checkedBy', { names: batchCheckedBy.join(t('listing.listSeparator')) })}</p>
        )}
        {flagged && (
          <p className="type-subhead font-semibold text-flag-ink">{t('listing.flaggedWarning')}</p>
        )}

        {(onBatchCheck || contactHref || extraActions) && (
          <div className="flex flex-wrap items-center gap-2">
            {contactHref && (
              <Button asChild variant={isMatch ? 'default' : 'secondary'} className="flex-1 basis-full rounded-full sm:basis-auto sm:flex-none">
                <Link to={contactHref}>
                  <MessageCircle className="size-4" aria-hidden />
                  {listing.type === 'offer' ? t('listing.askForThis') : t('listing.canHelp')}
                </Link>
              </Button>
            )}
            {onBatchCheck && (
              <Button variant="secondary" className="rounded-full" onClick={onBatchCheck} disabled={batchCheckPending}>
                {batchCheckPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SealIcon className="size-4" />}
                {t('listing.batchCheckButton')}
              </Button>
            )}
            {extraActions}
          </div>
        )}
      </div>
    </article>
  );
}
