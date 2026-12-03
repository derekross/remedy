/**
 * Medicine cards: one per active ingredient. The app matches on the ingredient,
 * so brand names don't matter (Panadol = Tylenol = paracetamol).
 *
 * SEED DATA: a starting set so the app works before pharmacist-approved cards
 * (kind 30078, d = medex:card:<ingredient>) are published. The partner pharmacist replaces and
 * extends these; brand lists are examples, not a complete local catalog.
 */
export interface MedicineCard {
  /** Lowercase INN, used as the NIP-32 label value. */
  ingredient: string;
  nameEn: string;
  nameAr: string;
  brands: string[];
  strengths: string[];
  forms: string[];
  /** Controlled medicines are blocked from Remedy in v1. */
  controlled: boolean;
}

export const SEED_CARDS: MedicineCard[] = [
  { ingredient: 'paracetamol', nameEn: 'Paracetamol', nameAr: 'باراسيتامول', brands: ['Panadol', 'Tylenol', 'Doliprane'], strengths: ['500 mg', '1 g', '120 mg/5 ml'], forms: ['tablet', 'syrup'], controlled: false },
  { ingredient: 'ibuprofen', nameEn: 'Ibuprofen', nameAr: 'إيبوبروفين', brands: ['Advil', 'Brufen', 'Nurofen'], strengths: ['200 mg', '400 mg', '100 mg/5 ml'], forms: ['tablet', 'syrup'], controlled: false },
  { ingredient: 'amoxicillin', nameEn: 'Amoxicillin', nameAr: 'أموكسيسيلين', brands: ['Amoxil'], strengths: ['250 mg', '500 mg', '250 mg/5 ml'], forms: ['capsule', 'suspension'], controlled: false },
  { ingredient: 'metformin', nameEn: 'Metformin', nameAr: 'ميتفورمين', brands: ['Glucophage'], strengths: ['500 mg', '850 mg', '1000 mg'], forms: ['tablet'], controlled: false },
  { ingredient: 'amlodipine', nameEn: 'Amlodipine', nameAr: 'أملوديبين', brands: ['Norvasc'], strengths: ['5 mg', '10 mg'], forms: ['tablet'], controlled: false },
  { ingredient: 'omeprazole', nameEn: 'Omeprazole', nameAr: 'أوميبرازول', brands: ['Losec', 'Prilosec'], strengths: ['20 mg', '40 mg'], forms: ['capsule'], controlled: false },
  { ingredient: 'salbutamol', nameEn: 'Salbutamol', nameAr: 'سالبوتامول', brands: ['Ventolin'], strengths: ['100 mcg/dose'], forms: ['inhaler'], controlled: false },
  { ingredient: 'insulin glargine', nameEn: 'Insulin glargine', nameAr: 'إنسولين غلارجين', brands: ['Lantus'], strengths: ['100 units/ml'], forms: ['pen', 'vial'], controlled: false },
  { ingredient: 'levothyroxine', nameEn: 'Levothyroxine', nameAr: 'ليفوثيروكسين', brands: ['Euthyrox', 'Synthroid'], strengths: ['50 mcg', '100 mcg'], forms: ['tablet'], controlled: false },
  { ingredient: 'losartan', nameEn: 'Losartan', nameAr: 'لوسارتان', brands: ['Cozaar'], strengths: ['50 mg', '100 mg'], forms: ['tablet'], controlled: false },
];

export function findCard(ingredient: string, cards: MedicineCard[] = SEED_CARDS): MedicineCard | undefined {
  const key = ingredient.trim().toLowerCase();
  return cards.find((c) => c.ingredient === key);
}
