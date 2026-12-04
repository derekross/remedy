import { findCard } from './medicineCards';
import { prettyMedicineKey } from './medicineKey';

/**
 * A listing's medicine name in every language: the seed card's translations when
 * its key is a card's ingredient, else the English name the listing carries,
 * else the key itself made readable. Medicines from the Ministry list have no
 * Arabic or French names yet, so they show in English in every language.
 */
export function medicineNames(l: { ingredient: string; name?: string }): { en: string; ar: string; fr: string } {
  const card = findCard(l.ingredient);
  if (card) return { en: card.nameEn, ar: card.nameAr, fr: card.nameFr ?? card.nameEn };
  const en = l.name?.trim() || prettyMedicineKey(l.ingredient);
  return { en, ar: en, fr: en };
}
