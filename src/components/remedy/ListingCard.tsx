import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Loader2, MapPin, MessageCircle, ShieldAlert } from 'lucide-react';

import { HazardIcon, PharmacistIcon, ScanIcon, SealBadge, SealIcon } from '@/components/remedy/brand/SealBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Listing } from '@/lib/remedy/listings';
import { findCard } from '@/lib/remedy/medicineCards';
import { findArea } from '@/lib/remedy/areas';
import { cn } from '@/lib/utils';
import { useT, type Key } from '@/i18n';

interface ListingCardProps {
  listing: Listing;
  /** For offers: whether the AI checker approved it. Undefined for needs. */
  approved?: boolean;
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

export function ListingCard({ listing, approved, isMatch, contactHref, posterBadge, batchCheckedBy, flagged, onBatchCheck, batchCheckPending, extraActions }: ListingCardProps) {
  const card = findCard(listing.ingredient);
  const area = listing.area ? findArea(listing.area) : undefined;
  const { t, pick } = useT();
  const name = card ? pick({ en: card.nameEn, ar: card.nameAr, fr: card.nameFr }) : listing.ingredient;
  const areaName = area ? pick({ en: area.name, ar: area.nameAr, fr: area.nameFr }) : listing.area;

  const batchChecked = Boolean(batchCheckedBy && batchCheckedBy.length > 0);

  return (
    <Card
      className={cn(
        'gap-0 overflow-hidden py-0 border-ink',
        flagged ? 'border-2 border-flag' : isMatch && 'border-band ring-2 ring-band',
      )}
    >
      {flagged ? (
        <div className="hazard-stripe" aria-hidden />
      ) : (
        isMatch && <p className="bg-blush px-4 py-1.5 text-[13px] font-semibold text-blush-foreground">{t('listing.match')}</p>
      )}
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h3 className="text-xl font-bold leading-tight tracking-[-0.01em]">
            {name} {listing.strength && <span className="font-light">{listing.strength}</span>}
          </h3>
        </div>

        {(flagged || batchChecked || posterBadge || listing.type === 'offer') && (
          <div className="flex flex-wrap items-center gap-2">
            {flagged && (
              <SealBadge variant="flag" icon={<HazardIcon />}>
                {t('listing.badge.flagged')}
              </SealBadge>
            )}
            {batchChecked && (
              <SealBadge variant="seal" icon={<SealIcon />}>
                {t('listing.badge.batchChecked')}
              </SealBadge>
            )}
            {posterBadge && (
              <SealBadge variant="sticker" icon={<PharmacistIcon />}>
                {posterBadge === 'pharmacist' ? t('listing.badge.pharmacist') : t('listing.badge.member')}
              </SealBadge>
            )}
            {listing.type === 'offer' &&
              (approved ? (
                <SealBadge variant="perforated" icon={<ScanIcon />}>
                  {t('listing.badge.approved')}
                </SealBadge>
              ) : (
                <SealBadge variant="caution" icon={<ShieldAlert />}>
                  {t('listing.badge.notApproved')}
                </SealBadge>
              ))}
          </div>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {listing.form && <span className="capitalize">{formLabel(listing.form, t)}</span>}
          {listing.area && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {areaName}
            </span>
          )}
          {listing.expiry && <span>{t('listing.expiry', { date: listing.expiry })}</span>}
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {timeAgo(listing.createdAt, t)}
          </span>
        </div>

        {batchChecked && batchCheckedBy && (
          <p className="text-sm font-medium text-band-ink">{t('listing.checkedBy', { names: batchCheckedBy.join(t('listing.listSeparator')) })}</p>
        )}
        {flagged && (
          <p className="text-sm font-semibold text-flag-ink">{t('listing.flaggedWarning')}</p>
        )}

        {(onBatchCheck || contactHref || extraActions) && (
          <div className="flex flex-wrap items-center gap-2">
            {contactHref && (
              <Button asChild variant={isMatch ? 'default' : 'outline'} className="flex-1 basis-full sm:basis-auto sm:flex-none">
                <Link to={contactHref}>
                  <MessageCircle className="size-4" aria-hidden />
                  {listing.type === 'offer' ? t('listing.askForThis') : t('listing.canHelp')}
                </Link>
              </Button>
            )}
            {onBatchCheck && (
              <Button variant="outline" onClick={onBatchCheck} disabled={batchCheckPending}>
                {batchCheckPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SealIcon className="size-4" />}
                {t('listing.batchCheckButton')}
              </Button>
            )}
            {extraActions}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
