/** English source for the "browse" namespace (the Browse page). Keys here define what ar/ and fr/ must translate. */
const browse = {
  seo: {
    title: 'Remedy: find medicine in a crisis',
    description:
      'Share full, unused medicine with people who need it. Approved by an AI checker, trusted through pharmacists, and impossible for a platform to delete.',
  },
  title: 'Find medicine nearby',
  intro: 'Full, unused packages shared by neighbors and pharmacists. Matched by active ingredient, so brand names don’t matter.',
  needCta: 'I need a medicine',
  shareCta: 'Share unused medicine',
  devMode: {
    before: 'Dev mode: the AI checker isn’t connected (set ',
    after: '). Unapproved offers are shown and labelled; with a checker, Remedy hides them.',
  },
  matchesHeading: 'Matches for your needs',
  filter: {
    medicine: 'Filter by medicine',
    allMedicines: 'All medicines',
    area: 'Filter by area',
    allAreas: 'All areas',
  },
  tabs: {
    available: 'Available ({count})',
    needed: 'Needed ({count})',
  },
  emptyOffers: 'No approved offers match yet. Offers appear here once the AI checker approves a sealed, unused package.',
  emptyNeeds: 'No open requests match. Requests are posted without an account, showing only the medicine and a rough area.',
  flagged: {
    hidden: {
      one: '1 offer was flagged by a trusted pharmacist or verifier and is hidden.',
      other: '{count} offers were flagged by a trusted pharmacist or verifier and are hidden.',
    },
    shown: {
      one: '1 offer was flagged by a trusted pharmacist or verifier and is shown above with a warning.',
      other: '{count} offers were flagged by a trusted pharmacist or verifier and are shown above with a warning.',
    },
    hide: 'Hide flagged',
    show: 'Show anyway',
  },
  aPharmacist: 'a pharmacist',
  batchChecked: 'Marked as batch checked',
  publishFailed: 'Couldn’t publish',
  view: { label: 'View', list: 'List', map: 'Map' },
  map: {
    cellLabel: '{area}: {offers} available, {needs} needed',
    unknownArea: 'Area',
    showing: 'Area: {area}',
    clear: 'Show all areas',
    empty: 'Nothing on the map yet.',
    note: 'Squares show rough areas (about 30–40 km), never where someone lives. Tap a square to see what’s there. Map images load from OpenStreetMap.',
  },
  home: {
    eyebrow: 'When shelves empty',
    title1: 'Find the medicine.',
    title2: 'Not just the brand.',
    intro: 'Crisis breaks the supply chain. Unused medicine sits at home. Remedy helps neighbors share sealed packages safely.',
    share: { kicker: 'Share', title: 'I have unused medicine', text: 'Photograph a sealed package. AI reads it. Post it to the board.' },
    browse: { kicker: 'Browse', title: 'See what’s available', text: 'Sealed packages near you, by rough area only.' },
    need: { kicker: 'Need', title: 'I need medicine', text: 'Pick the medicine. We match the active ingredient, whatever the brand.' },
    principles: 'Not prescriptions · Not sales · Rough areas only · Pharmacist trust',
  },
  board: {
    title: 'Listings',
    intro: 'Rough areas only. Sealed packages checked by AI.',
    all: 'All',
  },
};

export default browse;
