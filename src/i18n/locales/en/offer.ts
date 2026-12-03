/** English source for the "offer" namespace. Keys here define what ar/ and fr/ must translate. */
const offer = {
  seo: {
    title: 'Share medicine · Remedy',
    description: 'Scan a full, unused package. The AI checker approves it before it is listed.',
  },
  title: 'Share medicine',
  intro: 'Only full, unused packages. Take two photos; the AI checker reads the box and approves it before it’s listed.',
  signIn: 'Sharing medicine uses your Remedy identity, so neighbors and pharmacists can build trust in you over time. No email or ID needed.',
  slots: {
    front: { label: 'Front of the box', hint: 'Name, strength and expiry visible' },
    seal: { label: 'Seal or opening flap', hint: 'Show that it has never been opened' },
  },
  photoPrivacy: 'Photos are stripped of location data on your phone. The AI checker doesn’t keep them; only the front photo is published with an approved listing.',
  check: 'Check package',
  checking: 'Checking the package…',
  rejected: {
    title: 'Not approved',
    reasonHeading: 'Reason from the AI checker',
    help: 'Only full packs that have never been opened can be shared. If yours is sealed, retake the photos in daylight with the seal facing the camera.',
    retake: 'Retake photos',
  },
  approved: {
    title: 'AI approved',
    sealed: 'Sealed, unused package',
    expiry: 'Expiry: {date}',
    box: 'Box: {brand}',
  },
  area: {
    label: 'Your area',
    placeholder: 'Choose your area',
    useLocation: 'Use my approximate area',
    help: 'Only the area is public. Exact place and time are agreed in a private message.',
  },
  list: 'List it',
  startOver: 'Start over',
  toast: {
    photoError: 'Couldn’t read that photo',
    photoErrorHelp: 'Try taking it again.',
    checkerUnavailable: 'AI checker unavailable',
    locationError: 'Couldn’t get your location',
    locationErrorHelp: 'Pick your area from the list instead.',
    listed: 'Listed',
    listedHelp: 'People who need this medicine nearby can now find it.',
    listError: 'Couldn’t list it',
  },
  forms: {
    tablet: 'tablet',
    capsule: 'capsule',
    syrup: 'syrup',
    suspension: 'suspension',
    inhaler: 'inhaler',
    pen: 'pen',
    vial: 'vial',
  },
  camera: {
    use: 'Use camera',
    chooseFile: 'Choose a file instead',
    useLive: 'Use live camera',
    help: 'Hold the box close, in good light, so the text is sharp.',
    take: 'Take photo',
    switch: 'Switch camera',
    denied: 'Camera access was blocked. Allow the camera in your browser’s address bar, or choose a photo instead.',
    unavailable: 'No camera found. Choose a photo instead.',
  },
};

export default offer;
