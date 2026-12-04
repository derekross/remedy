/** English source for the "browse" namespace (the Browse page). Keys here define what ar/ and fr/ must translate. */
const browse = {
  seo: {
    title: 'Remedy: find medicine in a crisis',
    description:
      'Share sealed, unused medicine with people who need it.',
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
  emptyOffers: 'No offers yet.',
  emptyNeeds: 'No requests yet.',
  mine: {
    hidden: { one: '1 offer you reported is hidden on this device.', other: '{count} offers you reported are hidden on this device.' },
    shown: { one: '1 offer you hid is shown.', other: '{count} offers you hid are shown.' },
    show: 'Show',
    hide: 'Hide again',
  },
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
    emptyBody: 'Shared and requested medicine appears here by rough area.',
    legendOffers: 'Available',
    legendNeeds: 'Needed',
    note: 'Areas are approximate (~30–40 km), never an address.',
  },
  home: {
    eyebrow: 'When shelves empty',
    title1: 'Find the medicine.',
    title2: 'Not just the brand.',
    intro: 'Neighbors sharing sealed, unused medicine.',
    share: { kicker: 'Share', title: 'I have unused medicine', text: 'Photograph an unopened pack. AI checks it.' },
    browse: { kicker: 'Browse', title: 'See what’s available', text: 'Sealed medicine near you.' },
    need: { kicker: 'Need', title: 'I need medicine', text: 'Any brand with the same active ingredient.' },
    principles: 'No prescriptions · No sales · Rough areas only',
    live: {
      label: 'Live',
      aria: 'See Remedy live: {shared}, {requests}, {handed}',
      shared: { one: '{count} shared', other: '{count} shared' },
      requests: { one: '{count} request', other: '{count} requests' },
      handed: { one: '{count} handed over', other: '{count} handed over' },
    },
  },
  board: {
    title: 'Listings',
    intro: 'Unopened medicine, checked by AI.',
    all: 'All',
  },
};

export default browse;
