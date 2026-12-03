import { AlertTriangle, ScanLine } from 'lucide-react';
import { PHOTO_GUIDANCE, PHOTO_LIMITATIONS, type Assessment } from '@/lib/remedy/assessment';

const STATUS_LABELS = {
  visually_eligible: 'Photo screen complete — pharmacist review required',
  retake_photos: 'Clearer photos needed',
  needs_review: 'Unable to clear — pharmacist review needed',
  not_eligible: 'Not eligible for automatic listing',
};
const CONDITIONS = { appears_sealed: 'Appears sealed in photos', opened: 'Opened or damaged', partial_or_used: 'Partial amount or prior use', uncertain: 'Condition uncertain' };

export function PackageAssessment({ assessment }: { assessment: Assessment }) {
  const observed = assessment.observations[0];
  return (
    <section aria-labelledby="assessment-title" role="status" className="space-y-4 rounded-xl border border-amber-400 bg-amber-50 p-4 text-amber-950 dark:bg-amber-950 dark:text-amber-50">
      <h2 id="assessment-title" className="flex items-center gap-2 text-xl font-semibold">
        {assessment.status === 'visually_eligible' ? <ScanLine className="size-6 shrink-0" aria-hidden /> : <AlertTriangle className="size-6 shrink-0" aria-hidden />}
        {STATUS_LABELS[assessment.status]}
      </h2>
      <p className="font-medium">Package condition: {CONDITIONS[assessment.condition]}</p>
      {assessment.reasons.length > 0 && <ul className="list-disc space-y-2 pl-5">{assessment.reasons.map((reason) => <li key={reason.code}>{reason.message}</li>)}</ul>}
      {assessment.retakeSlots.length > 0 && <p>Views to improve: {assessment.retakeSlots.map((s) => PHOTO_GUIDANCE[s].label).join('; ')}.</p>}
      {assessment.declaration.remaining !== null && <p>Donor-reported remaining units: {assessment.declaration.remaining} (not verified).</p>}
      <details className="rounded-lg border border-amber-400 p-3">
        <summary className="cursor-pointer font-semibold focus-visible:outline focus-visible:outline-2">Label readings and visible quantities</summary>
        <p className="mt-3">These are model observations. Conflicting readings remain unresolved.</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ['Active ingredient(s)', observed.ingredients.map((f) => f.value).filter(Boolean).join(', ') || null],
            ['Strength', observed.strength.value], ['Form', observed.form.value], ['Expiry', observed.expiry.value],
            ['Manufacturer', observed.manufacturer.value], ['Lot / batch', observed.lot.value],
          ].map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="break-words">{value ?? 'Not readable'}</dd></div>)}
          <div><dt className="font-semibold">Visible remaining units</dt><dd>{observed.packaging.remainingVisible ?? 'Cannot be counted from photos'}</dd></div>
          <div><dt className="font-semibold">Printed package quantity</dt><dd>{observed.packaging.labeledQuantity ?? 'Not readable'}</dd></div>
        </dl>
        {assessment.observations.some((v) => v.packaging.openingSigns.length > 0) && <ul className="mt-3 list-disc pl-5">{[...new Set(assessment.observations.flatMap((v) => v.packaging.openingSigns))].map((sign) => <li key={sign}>{sign}</li>)}</ul>}
      </details>
      <p>{PHOTO_LIMITATIONS[0]} {PHOTO_LIMITATIONS[1]}</p>
    </section>
  );
}
