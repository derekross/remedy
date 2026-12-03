import { z } from 'zod';

export const ASSESSMENT_VERSION = 'remedy-photo-v2';
export const PHOTO_SLOTS = ['front', 'back', 'seal', 'expiry', 'contents'] as const;
export const REQUIRED_PHOTO_SLOTS = ['front', 'back', 'seal', 'expiry'] as const;
export const PhotoSlotSchema = z.enum(PHOTO_SLOTS);
export type PhotoSlot = z.infer<typeof PhotoSlotSchema>;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 32_000_000;
export const MIN_IMAGE_SIDE = 480;

export const PHOTO_GUIDANCE: Record<PhotoSlot, { label: string; hint: string }> = {
  front: { label: 'Front label', hint: 'One medicine only. Show the complete name and strength.' },
  back: { label: 'Ingredients and directions', hint: 'Show every active ingredient, dosage form and manufacturer.' },
  seal: { label: 'Seals and closures', hint: 'Show all accessible seals. Never open a sealed package for a photo.' },
  expiry: { label: 'Expiry and lot number', hint: 'Take a close-up with the date and batch/lot text in focus.' },
  contents: { label: 'Contents (optional)', hint: 'Only if already visible: show remaining blisters or contents. Do not open it.' },
};

export const DeclarationSchema = z.object({
  condition: z.enum(['sealed', 'opened', 'partial', 'unknown']),
  remaining: z.number().int().min(0).max(1_000_000).nullable(),
}).strict();
export type Declaration = z.infer<typeof DeclarationSchema>;

export const CheckRequestSchema = z.object({
  pubkey: z.string().regex(/^[0-9a-f]{64}$/),
  photos: z.array(z.object({ slot: PhotoSlotSchema, dataUrl: z.string().max(7_000_000) }).strict()).min(4).max(5),
  declaration: DeclarationSchema,
  consent: z.literal(true),
}).strict();
export type CheckRequest = z.infer<typeof CheckRequestSchema>;

const confidence = z.number().finite().min(0).max(1);
const observedField = z.object({
  value: z.string().trim().min(1).max(160).nullable(),
  text: z.string().trim().min(1).max(240).nullable(),
  photo: PhotoSlotSchema.nullable(),
  confidence,
}).strict();

// Requirement: identify from visible label evidence; unknown is never silently converted to a pass.
export const VisionObservationSchema = z.object({
  photos: z.array(z.object({
    slot: PhotoSlotSchema,
    usable: z.boolean(),
    medicineVisible: z.boolean(),
    issues: z.array(z.enum(['blur', 'glare', 'too_small', 'cropped', 'obscured', 'not_medicine', 'other'])).max(7),
  }).strict()).min(4).max(5),
  samePackage: z.enum(['consistent', 'inconsistent', 'uncertain']),
  allIngredientsVisible: z.boolean(),
  ingredients: z.array(observedField).max(8),
  brand: observedField,
  strength: observedField,
  form: observedField,
  release: z.enum(['standard', 'modified', 'uncertain']),
  manufacturer: observedField,
  expiry: observedField,
  lot: observedField,
  packaging: z.object({
    outer: z.enum(['intact', 'opened', 'damaged', 'uncertain']),
    immediateSeal: z.enum(['intact_visible', 'broken', 'not_visible', 'uncertain']),
    contents: z.enum(['full_visible', 'partial', 'used', 'not_visible', 'uncertain']),
    sealEvidence: observedField,
    openingSigns: z.array(z.string().trim().min(1).max(200)).max(12),
    remainingVisible: z.number().int().min(0).max(1_000_000).nullable(),
    labeledQuantity: z.number().int().min(1).max(1_000_000).nullable(),
    confidence,
  }).strict(),
  risk: z.object({
    controlledOrHighRisk: z.enum(['yes', 'no', 'uncertain']),
    coldChain: z.enum(['yes', 'no', 'uncertain']),
    personalInformationVisible: z.enum(['yes', 'no', 'uncertain']),
    suspiciousPackaging: z.enum(['yes', 'no', 'uncertain']),
    notes: z.array(z.string().trim().min(1).max(200)).max(10),
  }).strict(),
}).strict();
export type VisionObservation = z.infer<typeof VisionObservationSchema>;

export const PHOTO_LIMITATIONS = [
  'Photos cannot prove the contents, authenticity, absence of tampering, storage history or safety.',
  'A pharmacist must inspect the actual medicine and confirm local donation rules before any transfer.',
  'Model confidence and agreement are not measured accuracy or a guarantee.',
] as const;

export const AssessmentSchema = z.object({
  version: z.literal(ASSESSMENT_VERSION),
  status: z.enum(['visually_eligible', 'retake_photos', 'needs_review', 'not_eligible']),
  condition: z.enum(['appears_sealed', 'opened', 'partial_or_used', 'uncertain']),
  reasons: z.array(z.object({ code: z.string(), message: z.string() }).strict()),
  retakeSlots: z.array(PhotoSlotSchema),
  observations: z.array(VisionObservationSchema).length(2),
  declaration: DeclarationSchema,
  pharmacistReviewRequired: z.literal(true),
}).strict();
export type Assessment = z.infer<typeof AssessmentSchema>;

export const ScreenedListingSchema = z.object({
  ingredient: z.string().min(1), nameEn: z.string().min(1), nameAr: z.string(),
  strength: z.string().min(1), form: z.string().min(1), expiry: z.string().min(7),
  brand: z.string().nullable(),
}).strict();
export type ScreenedListing = z.infer<typeof ScreenedListingSchema>;

export const EvidenceHashSchema = z.object({ slot: PhotoSlotSchema, sha256: z.string().regex(/^[0-9a-f]{64}$/) }).strict();
export type EvidenceHash = z.infer<typeof EvidenceHashSchema>;
export const CheckResultSchema = z.discriminatedUnion('approved', [
  z.object({
    approved: z.literal(true), assessment: AssessmentSchema, checkId: z.string().uuid(),
    listing: ScreenedListingSchema, summary: z.string(), checker: z.string().regex(/^[0-9a-f]{64}$/),
    evidence: z.array(EvidenceHashSchema).min(4).max(5), expiresAt: z.number().int(),
  }).strict(),
  z.object({ approved: z.literal(false), assessment: AssessmentSchema, reason: z.string() }).strict(),
]);
export type CheckResult = z.infer<typeof CheckResultSchema>;
