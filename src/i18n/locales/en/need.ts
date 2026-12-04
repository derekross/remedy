/** English source for the "need" namespace (the Need page). Keys here define what ar/ and fr/ must translate. */
const need = {
  seo: {
    title: 'Need a medicine · Remedy',
    description: 'Ask for a medicine. No account needed.',
  },
  title: 'I need a medicine',
  medicineLabel: 'Medicine (by active ingredient)',
  medicinePlaceholder: 'Choose a medicine',
  brandHint: 'Any brand with the same active ingredient matches.',
  strength: 'Strength',
  form: 'Form',
  areaLabel: 'Your area',
  areaPlaceholder: 'Choose your area',
  useLocation: 'Use my approximate area',
  privacy: {
    before: 'Posted from a ',
    strong: 'one-time identity',
    after: ', not your account. Only the medicine, strength and a rough area (about 20 km) are public. Nothing else about you is shared.',
  },
  post: 'Post request',
  yourRequests: 'Your requests on this device',
  none: 'None yet.',
  foundIt: 'Found it',
  found: 'Found',
  matchesHint: {
    before: 'Matching offers show up first on ',
    link: 'Browse',
    after: '.',
  },
  photo: {
    button: 'Search with a photo',
    help: 'Snap an empty bottle, a strip or a label and the AI fills in the medicine. The photo is not stored or published.',
    checking: 'Reading the photo…',
    found: 'Found {name}. Check the strength and form below.',
    unreadable: 'Couldn’t read the medicine. Retake it closer, in good light, with the name showing.',
    notListed: '{name} isn’t on Remedy’s list yet. Choose the closest medicine below.',
    notListedNoName: 'This medicine isn’t on Remedy’s list yet. Choose the closest medicine below.',
    controlled: 'Controlled medicines can’t be requested on Remedy.',
    failed: 'Couldn’t check the photo.',
  },
  toast: {
    noLocation: 'Location not available',
    pickArea: 'Pick your area from the list instead.',
    locationFailed: 'Couldn’t get your location',
    posted: 'Request posted',
    postedDescription: 'People with this medicine nearby can now see it.',
    relaysFailed: 'Couldn’t reach the relays',
    relaysFailedDescription: 'Your request is saved on this device. Try again in a moment.',
    markedFound: 'Marked as found',
  },
};

export default need;
