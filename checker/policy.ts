import { ASSESSMENT_VERSION, type Assessment, type Declaration, type PhotoSlot, type ScreenedListing, type VisionObservation } from '../src/lib/remedy/assessment.ts';
import { SEED_CARDS } from '../src/lib/remedy/medicineCards.ts';

// Explicit strength/form pairs avoid treating a card's two independent lists as a Cartesian product.
// These are screening support data, NOT a pharmacist/regulator-approved donation catalog.
const PRESENTATIONS: Record<string, Record<string, string[]>> = {
  paracetamol: { tablet: ['500 mg', '1 g'], syrup: ['120 mg/5 ml'] },
  ibuprofen: { tablet: ['200 mg', '400 mg'], syrup: ['100 mg/5 ml'] },
  amoxicillin: { capsule: ['250 mg', '500 mg'], suspension: ['250 mg/5 ml'] },
  metformin: { tablet: ['500 mg', '850 mg', '1000 mg'] },
  amlodipine: { tablet: ['5 mg', '10 mg'] },
  omeprazole: { capsule: ['20 mg', '40 mg'] },
  salbutamol: { inhaler: ['100 mcg/dose'] },
  'insulin glargine': { pen: ['100 units/ml'], vial: ['100 units/ml'] },
  levothyroxine: { tablet: ['50 mcg', '100 mcg'] },
  losartan: { tablet: ['50 mg', '100 mg'] },
};
const normalize = (text: string | null) => (text ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
const strengthKey = (text: string | null) => normalize(text).replace(/\s/g, '');
const ingredientKey = (text: string | null) => {
  const value = normalize(text);
  return ({ acetaminophen: 'paracetamol', albuterol: 'salbutamol' } as Record<string, string>)[value] ?? value;
};

/** Preserve exact days; an unambiguous month expires at its last UTC second. Reject rolled-over dates. */
export function expiryEnd(value: string | null): number | undefined {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.test(value)) return;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 2000 || year > 2100) return;
  if (day) {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return;
    return Math.floor(Date.UTC(year, month - 1, day + 1) / 1000) - 1;
  }
  return Math.floor(Date.UTC(year, month, 1) / 1000) - 1;
}

export function evaluatePackage(
  observations: [VisionObservation, VisionObservation], declaration: Declaration,
  slots: PhotoSlot[], minConfidence: number, now = Date.now(),
): { assessment: Assessment; listing?: ScreenedListing } {
  if (!Number.isFinite(minConfidence) || minConfidence < 0.9 || minConfidence > 1) throw new Error('Confidence threshold must be between 0.9 and 1.');
  const reasons: Assessment['reasons'] = [];
  const retakes = new Set<PhotoSlot>();
  let status: Assessment['status'] = 'visually_eligible';
  const rank = { visually_eligible: 0, retake_photos: 1, needs_review: 2, not_eligible: 3 };
  const flag = (level: Assessment['status'], code: string, message: string) => {
    if (rank[level] > rank[status]) status = level;
    if (!reasons.some((r) => r.code === code)) reasons.push({ code, message });
  };
  // Requirement: donor-reported opened/used/partial stock is always flagged, even if the model disagrees.
  let condition: Assessment['condition'] = declaration.condition === 'partial' ? 'partial_or_used'
    : declaration.condition === 'opened' ? 'opened' : 'uncertain';
  if (declaration.condition === 'partial') flag('not_eligible', 'declared_partial', 'Reported as partially used. It cannot receive a listing clearance.');
  if (declaration.condition === 'opened') flag('needs_review', 'declared_opened', 'Reported as opened. Ask a pharmacist to inspect it; no automatic listing clearance.');
  if (declaration.condition === 'unknown') flag('needs_review', 'condition_unknown', 'Opening and use history are unknown. A pharmacist must assess this package.');
  if (declaration.remaining !== null && declaration.condition !== 'partial') flag('needs_review', 'quantity_conflict', 'A remaining amount was supplied without declaring partial use. Clarify the condition.');

  for (const v of observations) {
    const observedSlots = v.photos.map((p) => p.slot);
    if (new Set(observedSlots).size !== slots.length || observedSlots.length !== slots.length || slots.some((s) => !observedSlots.includes(s))) {
      flag('needs_review', 'incomplete_review', 'The model did not assess every supplied view. Retry or seek pharmacist review.');
    }
    for (const p of v.photos) {
      if (!p.usable || !p.medicineVisible || p.issues.length) {
        retakes.add(p.slot);
        flag('retake_photos', `quality_${p.slot}`, `Retake the ${p.slot} photo: ${p.issues.join(', ') || 'medicine is not clearly visible'}.`);
      }
    }
    if (v.samePackage !== 'consistent') flag('needs_review', 'different_packages', 'The views do not reliably show one consistent package. Photograph one item only.');
    if (!v.allIngredientsVisible || v.ingredients.length !== 1) flag('needs_review', 'ingredients', 'The complete active-ingredient list must be visible. Combination or unidentified products need pharmacist review.');
    const fields = [...v.ingredients.map((f) => ['ingredient', f] as const), ...(['strength', 'form', 'manufacturer', 'lot', 'expiry'] as const).map((key) => [key, v[key]] as const)];
    for (const [name, f] of fields) {
      if (!f.value || !f.text || !f.photo || !slots.includes(f.photo) || f.confidence < minConfidence) {
        if (f.photo && slots.includes(f.photo)) retakes.add(f.photo);
        else retakes.add(name === 'lot' || name === 'expiry' ? 'expiry' : 'back');
        flag('retake_photos', `evidence_${name}`, `The ${name} could not be read with sufficient label evidence. Do not guess it.`);
      }
    }
    const expiry = expiryEnd(v.expiry.value);
    if (expiry === undefined) { retakes.add('expiry'); flag('retake_photos', 'expiry_invalid', 'The expiry date is missing, invalid or ambiguous. Show the EXP label and complete date.'); }
    else if (expiry < Math.floor(now / 1000)) flag('not_eligible', 'expired', `The photographed expiry date has passed (${v.expiry.value}).`);
    else if (expiry > Math.floor(now / 1000) + 10 * 366 * 86400) flag('needs_review', 'expiry_implausible', 'The expiry reading is unusually far in the future and needs verification.');

    const p = v.packaging;
    if (p.contents === 'partial' || p.contents === 'used' || (p.remainingVisible !== null && p.labeledQuantity !== null && p.remainingVisible < p.labeledQuantity)) {
      condition = 'partial_or_used';
      flag('not_eligible', 'partial_or_used', 'The photos suggest removed doses or prior use. Remaining counts are observations, not verified amounts.');
    }
    if (p.immediateSeal === 'broken' || p.outer === 'damaged' || p.openingSigns.length > 0) {
      if (condition !== 'partial_or_used') condition = 'opened';
      flag('not_eligible', 'opening_signs', 'A broken seal, damage or possible opening is visible. This package cannot receive a listing clearance.');
    }
    if (p.outer === 'opened') {
      if (condition !== 'partial_or_used') condition = 'opened';
      flag('needs_review', 'outer_opened', 'The outer packaging appears opened. Sealed inner units still need individual pharmacist inspection.');
    }
    if (p.immediateSeal !== 'intact_visible' || p.outer !== 'intact' || p.contents === 'uncertain'
      || p.confidence < minConfidence || !p.sealEvidence.value || !p.sealEvidence.text
      || !p.sealEvidence.photo || !slots.includes(p.sealEvidence.photo) || p.sealEvidence.confidence < minConfidence) {
      retakes.add('seal');
      flag('needs_review', 'seal_uncertain', 'An intact medicine-container seal is not clearly evidenced. Do not open it to prove this; ask a pharmacist.');
    }
    if (p.remainingVisible !== null && p.labeledQuantity !== null && p.remainingVisible > p.labeledQuantity) flag('needs_review', 'count_conflict', 'The observed quantity conflicts with the package label.');
    if (declaration.remaining !== null && p.remainingVisible !== null && declaration.remaining !== p.remainingVisible) flag('needs_review', 'declared_count_conflict', 'The reported remaining quantity differs from the visible count.');
    if (v.risk.controlledOrHighRisk !== 'no') flag('not_eligible', 'restricted', 'A controlled or high-risk product cannot be cleared by this photo screen.');
    if (v.risk.coldChain !== 'no' || ingredientKey(v.ingredients[0]?.value ?? null).startsWith('insulin') || ['pen', 'vial', 'inhaler'].includes(normalize(v.form.value))) {
      flag('needs_review', 'storage_or_device', 'Storage-sensitive medicines and delivery devices require pharmacist review; photos cannot verify storage or prior use.');
    }
    if (v.risk.personalInformationVisible !== 'no') { retakes.add('front'); flag('retake_photos', 'privacy', 'Cover patient names, prescription numbers, addresses and personal identifiers, then retake the affected photos. Keep medicine details visible.'); }
    if (v.risk.suspiciousPackaging !== 'no') flag('needs_review', 'suspicious_packaging', 'Packaging concerns need professional inspection. Photos cannot establish authenticity.');
    if (v.risk.notes.length) flag('needs_review', 'additional_concern', 'The model reported additional concerns that require pharmacist review.');
    if (v.release !== 'standard') flag('needs_review', 'release', 'Modified-release or uncertain formulations require pharmacist review; do not substitute a standard formulation.');
  }

  const [a, b] = observations;
  // A second pass is an additional veto, never a way to average away a negative finding.
  const key = (v: VisionObservation) => JSON.stringify([
    v.ingredients.map((f) => ingredientKey(f.value)).sort(), strengthKey(v.strength.value), normalize(v.form.value),
    normalize(v.brand.value), normalize(v.manufacturer.value), normalize(v.lot.value), v.expiry.value, v.release,
    v.packaging.outer, v.packaging.immediateSeal, v.packaging.contents, v.packaging.remainingVisible, v.packaging.labeledQuantity,
  ]);
  if (key(a) !== key(b)) flag('needs_review', 'review_disagreement', 'The two image assessments disagree. Retake clearer views or ask a pharmacist; no clearance was issued.');

  const ingredient = ingredientKey(a.ingredients[0]?.value ?? null);
  const card = SEED_CARDS.find((c) => c.ingredient === ingredient);
  const form = normalize(a.form.value);
  const strength = PRESENTATIONS[ingredient]?.[form]?.find((s) => strengthKey(s) === strengthKey(a.strength.value));
  if (!card || card.controlled || !strength) flag('needs_review', 'unsupported_product', 'This exact ingredient, strength and dosage form is outside the supported screening list. No brand-name fallback is used.');
  if (status === 'visually_eligible') condition = 'appears_sealed';
  const assessment: Assessment = { version: ASSESSMENT_VERSION, status, condition, reasons, retakeSlots: [...retakes], observations, declaration, pharmacistReviewRequired: true };
  const listing = status === 'visually_eligible' && card && strength && a.expiry.value
    ? { ingredient, nameEn: card.nameEn, nameAr: card.nameAr, strength, form, expiry: a.expiry.value, brand: a.brand.value } : undefined;
  return { assessment, listing };
}
