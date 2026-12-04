import { buildRegistry, type RegistryEntry } from './registry.ts';

const row = (brand: string, strength: string, form: string, marketed = true): RegistryEntry =>
  ({ brand, strength, presentation: '', form, manufacturer: 'M', country: 'X', regNo: `${brand}-${strength}`, marketed });

/** A tiny Ministry list for tests, shaped like the real one (brands, no ingredients). */
export const REG = buildRegistry('2026-11-11', [
  row('NEBILET', '5mg', 'Tablet'),
  row('NEBILET PLUS', '5mg/12.5mg', 'Tablet, film coated'),
  row('NEBILET PLUS', '5mg/25mg', 'Tablet, film coated'),
  row('PANADOL', '500mg', 'Tablet', false),
  row('PANADOL', '125mg', 'Suppository', false),
  row('SOLPADEINE', '', 'Tablet'),
  row('VENTOLIN EVOHALER', '100mcg', 'Suspension for inhalation in pressurised can', false),
]);
