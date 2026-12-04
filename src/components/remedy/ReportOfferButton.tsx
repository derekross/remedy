import { useState } from 'react';
import { EyeOff, Eye, Flag, Loader2 } from 'lucide-react';
import type { NostrEvent } from '@nostrify/nostrify';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useMyReports } from '@/hooks/useMyReports';
import { useReportOffer } from '@/hooks/useReports';
import { useToast } from '@/hooks/useToast';
import { hideOffer, isHiddenByMe, isReportedByMe, markReported, unhideOffer } from '@/lib/remedy/myReports';
import { REPORT_REASONS, type ReportReason } from '@/lib/remedy/reports';
import { useT } from '@/i18n';

/**
 * "Report" on an offer: anonymous, reviewed by verified pharmacists, never hides
 * anything for anyone else. Once this device reported an offer, the card says so
 * and offers "Hide it for me" (this device only), undone with "Show it again".
 */
export function ReportOfferButton({ offer }: { offer: Pick<NostrEvent, 'id' | 'pubkey'> }) {
  const [open, setOpen] = useState(false);
  const mine = useMyReports();
  const [reason, setReason] = useState<ReportReason | undefined>(undefined);
  const report = useReportOffer();
  const { toast } = useToast();
  const { t, pick } = useT();

  const submit = () => {
    if (!reason) return;
    report.mutate(
      { offer, reason },
      {
        onSuccess: () => {
          mine.update((m) => markReported(m, offer.id));
          setOpen(false);
          setReason(undefined);
          toast({ title: t('listing.report.sent'), description: t('listing.report.sentDescription') });
        },
        onError: () => toast({ title: t('listing.report.failed'), description: t('listing.report.failedDescription'), variant: 'destructive' }),
      },
    );
  };

  if (isReportedByMe(mine.state, offer.id)) {
    const hidden = isHiddenByMe(mine.state, offer.id);
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 type-footnote font-medium text-muted-foreground">
          <Flag className="size-3.5" aria-hidden />
          {t('listing.report.reportedByMe')}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={() => mine.update((m) => (hidden ? unhideOffer(m, offer.id) : hideOffer(m, offer.id)))}
        >
          {hidden ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
          {hidden ? t('listing.report.unhide') : t('listing.report.hideForMe')}
        </Button>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <Flag className="size-4" aria-hidden />
          {t('listing.report.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('listing.report.title')}</DialogTitle>
          <DialogDescription>
            {t('listing.report.description')}
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason ?? ''} onValueChange={(v) => setReason(v as ReportReason)} className="gap-3">
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
            <div key={r} className="flex items-center gap-3">
              <RadioGroupItem value={r} id={`report-${offer.id}-${r}`} />
              <Label htmlFor={`report-${offer.id}-${r}`} className="font-normal">
                {pick<string>(REPORT_REASONS[r])}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button onClick={submit} disabled={!reason || report.isPending}>
            {report.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {t('listing.report.send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
