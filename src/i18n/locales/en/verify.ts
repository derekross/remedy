/** English source for the "verify" namespace. Keys here define what ar/ and fr/ must translate. */
const verify = {
  seo: {
    title: 'Get verified · Remedy',
    description: 'Become a verified member or pharmacist on Remedy.',
  },
  title: 'Get verified',
  role: {
    member: 'Verified member',
    pharmacist: 'Verified pharmacist',
    memberBody: 'For people who share medicine often. A badge shows others you’ve been checked.',
    pharmacistBody: 'For licensed pharmacists. You can vouch for medicine and answer questions.',
  },
  step: 'Step {n} of 3 · {title}',
  back: 'Back',
  continue: 'Continue',
  promises: {
    key: 'My verification belongs to this account’s key, not to my name or phone number. If I lose the key, I lose the verification and have to start again from nothing.',
    profile: 'I will keep using this one profile. Trust is built on it over time, and a new account starts with none.',
    secret: 'Nobody can recover my key for me, not Remedy and not a verifier. I will never share my backup password with anyone.',
  },
  warning: {
    step: 'Before you start',
    title: 'Your key will carry your reputation',
    descriptionMember: 'Once you’re a verified member, people trust this account. Read and tick each one.',
    descriptionPharmacist: 'Once you’re a verified pharmacist, people trust this account. Read and tick each one.',
    pharmacistTitle: 'If someone gets your key, they can act as you',
    pharmacistBody: 'As a pharmacist, they could vouch for fake or expired medicine in your name. Keep your phone locked and your backup private.',
    accept: 'I understand',
  },
  backup: {
    step: 'Back up your key',
    title: 'Save your key before you continue',
    description: 'Back up first. A lost phone without a backup means losing your verification.',
    stillHave: 'I have the backup file and I remember its password.',
  },
  details: {
    step: 'Your details',
    description: 'Name, area and pharmacy are public. No phone or address.',
    fullName: 'Full name',
    knownName: 'Name people know you by',
    area: 'Area',
    areaPlaceholder: 'Choose your area',
    pharmacy: 'Pharmacy or hospital',
    license: 'Order of Pharmacists registration number',
    licenseHint: 'Private: sent encrypted to verifiers only.',
    submit: 'Send for verification',
  },
  done: {
    title: 'Request sent',
    licenseSent: {
      one: 'Your registration number was sent privately (encrypted) to {count} verifier. It isn’t in your public request.',
      other: 'Your registration number was sent privately (encrypted) to {count} verifiers. It isn’t in your public request.',
    },
    licenseNotSent: 'No verifier could be reached yet, so your registration number wasn’t sent. Show it to a verifier in person; it isn’t in your public request.',
    badgeBefore: 'A verifier will check your details. When they approve, the',
    badgeAfter: 'badge shows on this account.',
    keepTitle: 'Keep this account',
    keepBody: 'Your badge lives on this key. Keep your backup safe; on a new phone, restore it from Settings.',
    home: 'Back to Remedy',
  },
  errorTitle: 'Couldn’t reach the relays',
  errorBody: 'Nothing was lost. Try again in a moment.',
};

export default verify;
