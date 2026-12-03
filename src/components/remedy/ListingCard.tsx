import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ClipboardCheck, Loader2, MapPin, MessageCircle, ShieldCheck, ShieldAlert, Clock } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Listing } from '@/lib/remedy/listings';
import { findCard } from '@/lib/remedy/medicineCards';
import { findArea } from '@/lib/remedy/areas';

interface ListingCardProps {
  listing: Listing;
  /** For offers: whether a trusted photo screen is valid. Undefined for needs. */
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

  return (
    <Card className={flagged ? 'border-red-500' : isMatch ? 'border-teal-600 ring-1 ring-teal-600' : undefined}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold leading-tight">
              {name} {listing.strength && <span className="font-normal">{listing.strength}</span>}
            </h3>
            {card && (
              <p className="text-muted-foreground" lang="ar" dir="rtl">
                {card.nameAr}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            {flagged && (
              <Badge variant="destructive" className="gap-1">
                <ShieldAlert className="size-3.5" aria-hidden /> Flagged
              </Badge>
            )}
            {isMatch && <Badge className="bg-teal-700 hover:bg-teal-700">Match</Badge>}
            {batchCheckedBy && batchCheckedBy.length > 0 && (
              <Badge className="gap-1 bg-emerald-700 hover:bg-emerald-700">
                <ClipboardCheck className="size-3.5" aria-hidden /> Batch checked
              </Badge>
            )}
            {posterBadge && (
              <Badge variant="secondary" className="gap-1 text-teal-900 bg-teal-100 dark:bg-teal-900 dark:text-teal-50">
                <BadgeCheck className="size-3.5" aria-hidden /> {posterBadge === 'pharmacist' ? 'Verified pharmacist' : 'Verified member'}
              </Badge>
            )}
            {listing.type === 'offer' &&
              (approved ? (
                <Badge variant="secondary" className="gap-1">
                  <ShieldCheck className="size-3.5" aria-hidden /> Photo screened
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 text-amber-700 border-amber-600">
                  <ShieldAlert className="size-3.5" aria-hidden /> Not approved
                </Badge>
              ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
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

        {batchCheckedBy && batchCheckedBy.length > 0 && (
          <p className="text-sm text-emerald-800 dark:text-emerald-300">Checked by {batchCheckedBy.join(', ')}</p>
        )}
        {flagged && <p className="text-sm text-red-700 dark:text-red-300">A verifier flagged this. Don't use it without asking a pharmacist.</p>}

        {onBatchCheck && (
          <Button variant="outline" size="sm" onClick={onBatchCheck} disabled={batchCheckPending} className="mr-2">
            {batchCheckPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ClipboardCheck className="size-4" aria-hidden />}
            Batch checked
          </Button>
        )}
        {listing.type === 'offer' && approved && <p className="text-sm text-amber-800 dark:text-amber-200">Pharmacist inspection required before transfer. Photos cannot verify authenticity, storage history or safety.</p>}

        {contactHref && (
          <Button asChild variant={isMatch ? 'default' : 'outline'} size="sm" className={isMatch ? 'bg-teal-700 hover:bg-teal-800' : undefined}>
            <Link to={contactHref}>
              <MessageCircle className="size-4" aria-hidden />
              {listing.type === 'offer' ? 'Ask for this · اطلب' : 'I can help · أستطيع المساعدة'}
            </Link>
          </Button>
        )}
        {extraActions}
      </CardContent>
    </Card>
  );
}
