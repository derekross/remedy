import { useState } from 'react';
import { Flag, Loader2 } from 'lucide-react';
import type { NostrEvent } from '@nostrify/nostrify';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useReportOffer } from '@/hooks/useReports';
import { useToast } from '@/hooks/useToast';
import { REPORT_REASONS, type ReportReason } from '@/lib/remedy/reports';

/** "Report" on an offer: anonymous, reviewed by verifiers, never hides anything on its own. */
export function ReportOfferButton({ offer }: { offer: Pick<NostrEvent, 'id' | 'pubkey'> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | undefined>(undefined);
  const report = useReportOffer();
  const { toast } = useToast();

  const submit = () => {
    if (!reason) return;
    report.mutate(
      { offer, reason },
      {
        onSuccess: () => {
          setOpen(false);
          setReason(undefined);
          toast({ title: 'Report sent', description: 'A pharmacist or verifier will review it.' });
        },
        onError: () => toast({ title: 'Couldn’t reach the relays', description: 'Try again in a moment.', variant: 'destructive' }),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <Flag className="size-4" aria-hidden />
          Report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this offer · إبلاغ</DialogTitle>
          <DialogDescription>
            Sent anonymously from a one-time key. Verifiers review reports; a report alone doesn't hide the offer.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason ?? ''} onValueChange={(v) => setReason(v as ReportReason)} className="gap-3">
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
            <div key={r} className="flex items-center gap-3">
              <RadioGroupItem value={r} id={`report-${offer.id}-${r}`} />
              <Label htmlFor={`report-${offer.id}-${r}`} className="font-normal">
                {REPORT_REASONS[r].en} <span lang="ar" dir="rtl" className="text-muted-foreground">· {REPORT_REASONS[r].ar}</span>
              </Label>
            </div>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button onClick={submit} disabled={!reason || report.isPending}>
            {report.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
