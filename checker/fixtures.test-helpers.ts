import { buildRegistry, type RegistryEntry } from './registry.ts';

export const row = (brand: string, strength: string, form: string, marketed = true): RegistryEntry =>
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

/** The Ministry list plus what the ingredient index, the OTC list and Law 673 say, for the ingredient rule. */
export const REG_INN = buildRegistry('2026-11-11', [
  row('NEBILET', '5mg', 'Tablet'),
  row('NEBILET PLUS', '5mg/12.5mg', 'Tablet, film coated'),
  row('NEBILET PLUS', '5mg/25mg', 'Tablet, film coated'),
  row('PANADOL', '500mg', 'Tablet', false),
  row('ADOL', '500mg', 'Tablet'),
  row('BRUFEN', '400mg', 'Tablet'),
  row('SOLPADEINE', '', 'Tablet'),
  row('SUDAFED', '60mg', 'Tablet'),
  row('CODAPAR', '30mg/500mg', 'Tablet'),
  row('ONLYOLD', '10mg', 'Tablet', false),
  row('NOTYET', '5mg', 'Capsule'),
]);

export const INNS = new Map<string, string[] | null>([
  ['NEBILET', ['nebivolol']],
  ['NEBILET PLUS', ['hydrochlorothiazide', 'nebivolol']],
  ['PANADOL', ['paracetamol']],
  ['ADOL', ['paracetamol']],
  ['BRUFEN', ['ibuprofen']],
  ['SOLPADEINE', ['caffeine', 'codeine', 'paracetamol']],
  ['CODAPAR', ['codeine', 'paracetamol']],
  ['SUDAFED', ['pseudoephedrine']],
  ['ONLYOLD', ['oldamine']],
  // NOTYET: not indexed yet.
]);

export const OTC_CSV = `Brand name,Strength,Presentation,Form,Code,Registration number,B/G,Ingredient,ATC,Agent,Manufacturer,Country
ADOL,,24,Tablet,1,1/1,B,"Paracetamol - 500mg",N02BE01,A,M,X
ADVIL,,24,Tablet,2,2/2,B,Ibuprofen - 200mg,M01AE01,A,M,X
ACC LONG,,10,"Tablet,
effervescent",3,3/3,G,"N-acetylcysteine - 600mg, Vitamin C -
75mg",R05CB01,A,M,X
SOLPADEINE,,24,Tablet,4,4/4,B,"Paracetamol - 500mg, Caffeine - 30mg, Codeine - 8mg",N02AJ06,A,M,X
`;

export const LAW673_CSV = `substance,law673_table,convention_source,category,note,source_page
Codeine,2,1961 conv.,narcotics,,3
Diazepam,3,1971 conv.,psychotropics,,5
Methyl phenidate,2,1971 conv.,narcotics,,4
Chlorodiazepoxyde,3,1971 conv.,psychotropics,,5
Pseudoephedrine,4,1988 conv.,precursors,,7
`;
