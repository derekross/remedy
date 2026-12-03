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

function timeAgo(ts: number): string {
  const s = Math.floor(Date.now() / 1000) - ts;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function ListingCard({ listing, approved, isMatch, contactHref, posterBadge, batchCheckedBy, flagged, onBatchCheck, batchCheckPending, extraActions }: ListingCardProps) {
  const card = findCard(listing.ingredient);
  const area = listing.area ? findArea(listing.area) : undefined;
  const name = card?.nameEn ?? listing.ingredient;

  const batchChecked = Boolean(batchCheckedBy && batchCheckedBy.length > 0);

  return (
    <Card
      className={cn(
        'gap-0 overflow-hidden py-0',
        flagged ? 'ring-2 ring-inset ring-flag' : isMatch && 'ring-2 ring-inset ring-primary',
      )}
    >
      {!flagged && isMatch && <p className="bg-tint-soft px-4 py-1.5 type-footnote font-semibold text-tint">Match for your need</p>}
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h3 className="type-title-3">
            {name} {listing.strength && <span className="font-normal text-muted-foreground">{listing.strength}</span>}
          </h3>
          {card && (
            <p className="type-subhead text-muted-foreground" lang="ar" dir="rtl">
              {card.nameAr}
            </p>
          )}
        </div>

        {(flagged || batchChecked || posterBadge || listing.type === 'offer') && (
          <div className="flex flex-wrap items-center gap-1.5">
            {flagged && (
              <SealBadge variant="flag" icon={<HazardIcon />}>
                Flagged
              </SealBadge>
            )}
            {batchChecked && (
              <SealBadge variant="seal" icon={<SealIcon />}>
                Batch checked
              </SealBadge>
            )}
            {posterBadge && (
              <SealBadge variant="sticker" icon={<PharmacistIcon />}>
                {posterBadge === 'pharmacist' ? 'Verified pharmacist' : 'Verified member'}
              </SealBadge>
            )}
            {listing.type === 'offer' &&
              (approved ? (
                <SealBadge variant="perforated" icon={<ScanIcon />}>
                  AI approved
                </SealBadge>
              ) : (
                <SealBadge variant="caution" icon={<ShieldAlert />}>
                  Not approved
                </SealBadge>
              ))}
          </div>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-1 type-subhead text-muted-foreground">
          {listing.form && <span className="capitalize">{listing.form}</span>}
          {listing.area && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {listing.area}
              {area?.nameAr && <span lang="ar" dir="rtl">· {area.nameAr}</span>}
            </span>
          )}
          {listing.expiry && <span>Exp. {listing.expiry}</span>}
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {timeAgo(listing.createdAt)}
          </span>
        </div>

        {batchChecked && batchCheckedBy && (
          <p className="type-subhead font-medium text-tint">Checked by {batchCheckedBy.join(', ')}</p>
        )}
        {flagged && (
          <p className="type-subhead font-semibold text-flag-ink">A verifier flagged this. Don't use it without asking a pharmacist.</p>
        )}

        {(onBatchCheck || contactHref || extraActions) && (
          <div className="flex flex-wrap items-center gap-2">
            {contactHref && (
              <Button asChild variant={isMatch ? 'default' : 'secondary'} className="flex-1 basis-full sm:basis-auto sm:flex-none">
                <Link to={contactHref}>
                  <MessageCircle className="size-4" aria-hidden />
                  {listing.type === 'offer' ? 'Ask for this · اطلب' : 'I can help · أستطيع المساعدة'}
                </Link>
              </Button>
            )}
            {onBatchCheck && (
              <Button variant="secondary" onClick={onBatchCheck} disabled={batchCheckPending}>
                {batchCheckPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SealIcon className="size-4" />}
                Batch checked
              </Button>
            )}
            {extraActions}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
