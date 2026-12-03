/** English source for the "browse" namespace (the Browse page). Keys here define what ar/ and fr/ must translate. */
const browse = {
  seo: {
    title: 'Remedy: find medicine in a crisis',
    description: 'Find photo-screened medicine offers nearby. Pharmacist inspection is required before transfer.',
  },
  title: 'Find medicine nearby',
  intro: 'Photo-screened candidates shared by neighbors and pharmacists. Matched by active ingredient, with physical inspection still required.',
  needCta: 'I need a medicine',
  shareCta: 'Share medicine',
  checkerUnavailable: 'A trusted photo checker is not connected. Medicine offers stay hidden until screening is available.',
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
  emptyOffers: 'No photo-screened offers match yet. Listed candidates still require pharmacist inspection before transfer.',
  emptyNeeds: 'No requests yet.',
  flagged: {
    hidden: {
      one: '1 flagged offer hidden.',
      other: '{count} flagged offers hidden.',
    },
    shown: {
      one: '1 flagged offer shown with a warning.',
      other: '{count} flagged offers shown with a warning.',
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
    note: 'Rough areas only (~30–40 km). Map: OpenStreetMap.',
  },
  home: {
    eyebrow: 'When shelves empty',
    title1: 'Find the medicine.',
    title2: 'Not just the brand.',
    intro: 'Neighbors sharing photo-screened medicine candidates.',
    share: { kicker: 'Share', title: 'I have unused medicine', text: 'Four photos. AI checks visible evidence.' },
    browse: { kicker: 'Browse', title: 'See what’s available', text: 'Photo-screened offers near you.' },
    need: { kicker: 'Need', title: 'I need medicine', text: 'Any brand with the same active ingredient.' },
    principles: 'No prescriptions · No sales · Rough areas only',
  },
  board: {
    title: 'Listings',
    intro: 'Photo-screened candidates. Pharmacist inspection is still required.',
    all: 'All',
  },
};

export default browse;
