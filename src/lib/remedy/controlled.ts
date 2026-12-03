/**
 * Controlled medicines Remedy never lists, by active ingredient (INN).
 *
 * The AI checker used to decide "controlled" itself and got it wrong (it
 * flagged plain paracetamol). Now the model only reports the active
 * ingredients printed on the box, and this list decides, the same way every
 * time. Draft for Lebanon, to be confirmed by Marcel (a pharmacist): opioids,
 * benzodiazepines and Z-drugs, stimulants, barbiturates, and other commonly
 * misused prescription drugs. Pure data (no Vite env), so the checker imports
 * it too.
 */
export const CONTROLLED_INGREDIENTS: readonly string[] = [
  // Opioids, including the ones combined with paracetamol or ibuprofen
  'codeine', 'dihydrocodeine', 'tramadol', 'tapentadol', 'morphine', 'oxycodone', 'hydrocodone',
  'hydromorphone', 'oxymorphone', 'fentanyl', 'sufentanil', 'remifentanil', 'alfentanil', 'methadone',
  'buprenorphine', 'pethidine', 'meperidine', 'nalbuphine', 'pentazocine', 'butorphanol',
  'dextropropoxyphene', 'propoxyphene', 'levorphanol', 'opium', 'diphenoxylate',
  // Benzodiazepines and Z-drugs
  'alprazolam', 'bromazepam', 'chlordiazepoxide', 'clobazam', 'clonazepam', 'clorazepate', 'diazepam',
  'estazolam', 'flunitrazepam', 'flurazepam', 'loprazolam', 'lorazepam', 'lormetazepam', 'midazolam',
  'nitrazepam', 'oxazepam', 'prazepam', 'temazepam', 'tetrazepam', 'triazolam', 'zolpidem',
  'zopiclone', 'eszopiclone', 'zaleplon',
  // Stimulants and anorectics
  'amphetamine', 'dexamfetamine', 'dextroamphetamine', 'lisdexamfetamine', 'methamphetamine',
  'methylphenidate', 'dexmethylphenidate', 'modafinil', 'armodafinil', 'phentermine', 'fenproporex',
  'cathine', 'cocaine',
  // Barbiturates and other sedatives / anaesthetics
  'phenobarbital', 'butalbital', 'pentobarbital', 'secobarbital', 'amobarbital', 'thiopental',
  'ketamine', 'esketamine', 'sodium oxybate', 'gamma-hydroxybutyrate',
  // Cannabinoids
  'dronabinol', 'nabilone', 'tetrahydrocannabinol',
  // Widely misused in the region; scheduled in several countries. Marcel to confirm.
  'pregabalin',
];

const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();

const CONTROLLED = CONTROLLED_INGREDIENTS.map(norm);

/**
 * The controlled ingredients among those read off a box. Matches whole words,
 * so salts and combinations count ("codeine phosphate", "paracetamol + codeine")
 * and "codeine" never matches inside an unrelated word.
 */
export function controlledIngredients(ingredients: readonly (string | null | undefined)[]): string[] {
  const found = new Set<string>();
  for (const raw of ingredients) {
    if (!raw) continue;
    const text = ` ${norm(raw).replace(/-/g, ' ')} `;
    for (const c of CONTROLLED) {
      if (text.includes(` ${c.replace(/-/g, ' ')} `)) found.add(c);
    }
  }
  return [...found];
}
