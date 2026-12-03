import { AlertTriangle, ScanLine } from 'lucide-react';

import { useT, type Key } from '@/i18n';
import type { Assessment } from '@/lib/remedy/assessment';

export function PackageAssessment({ assessment }: { assessment: Assessment }) {
  const { t } = useT();
  const observed = assessment.observations[0];
  const eligible = assessment.status === 'visually_eligible';
  const statusKey = `offer.assessment.status.${assessment.status}` as Key;
  const conditionKey = `offer.assessment.conditions.${assessment.condition}` as Key;
  const details: [string, string | number | null][] = [
    [t('offer.assessment.ingredients'), observed.ingredients.map((field) => field.value).filter(Boolean).join(', ') || null],
    [t('offer.assessment.strength'), observed.strength.value],
    [t('offer.assessment.form'), observed.form.value],
    [t('offer.assessment.expiry'), observed.expiry.value],
    [t('offer.assessment.manufacturer'), observed.manufacturer.value],
    [t('offer.assessment.lot'), observed.lot.value],
  ];

  return (
    <section
      aria-labelledby="assessment-title"
      role={eligible ? 'status' : 'alert'}
      className="space-y-4 rounded-[22px] bg-caution-soft p-4 text-caution-ink ring-1 ring-black/[0.04]"
    >
      <h2 id="assessment-title" className="flex items-center gap-2 text-xl font-semibold">
        {eligible ? <ScanLine className="size-6 shrink-0" aria-hidden /> : <AlertTriangle className="size-6 shrink-0" aria-hidden />}
        {t(statusKey)}
      </h2>
      <p className="font-medium">{t('offer.assessment.conditionLabel')} {t(conditionKey)}</p>
      {assessment.reasons.length > 0 && (
        <ul className="list-disc space-y-2 ps-5">
          {assessment.reasons.map((reason, index) => <li key={`${reason.code}-${index}`} lang="en" dir="auto">{reason.message}</li>)}
        </ul>
      )}
      {assessment.retakeSlots.length > 0 && (
        <p>
          {t('offer.assessment.retake', {
            views: assessment.retakeSlots.map((slot) => t(`offer.slots.${slot}.label` as Key)).join(t('listing.listSeparator')),
          })}
        </p>
      )}
      {assessment.declaration.remaining !== null && (
        <p>{t('offer.assessment.donorRemaining', { count: assessment.declaration.remaining })}</p>
      )}
      <details className="rounded-xl bg-card/60 p-3 ring-1 ring-black/[0.06]">
        <summary className="cursor-pointer font-semibold focus-visible:outline focus-visible:outline-2">{t('offer.assessment.details')}</summary>
        <p className="mt-3">{t('offer.assessment.detailsHelp')}</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd className="break-words" dir="auto">{value ?? t('offer.assessment.unreadable')}</dd>
            </div>
          ))}
          <div>
            <dt className="font-semibold">{t('offer.assessment.visibleRemaining')}</dt>
            <dd>{observed.packaging.remainingVisible ?? t('offer.assessment.cannotCount')}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t('offer.assessment.labeledQuantity')}</dt>
            <dd>{observed.packaging.labeledQuantity ?? t('offer.assessment.unreadable')}</dd>
          </div>
        </dl>
        {assessment.observations.some((view) => view.packaging.openingSigns.length > 0) && (
          <ul className="mt-3 list-disc ps-5" lang="en" dir="auto">
            {[...new Set(assessment.observations.flatMap((view) => view.packaging.openingSigns))].map((sign) => <li key={sign}>{sign}</li>)}
          </ul>
        )}
      </details>
      <p>{t('offer.assessment.limitation1')} {t('offer.assessment.limitation2')}</p>
      <p>{t('offer.assessment.limitation3')}</p>
    </section>
  );
}
