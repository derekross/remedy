/** English source for the "listing" namespace (listing cards and the Report dialog). Keys here define what ar/ and fr/ must translate. */
const listing = {
  match: 'Match for your need',
  badge: {
    flagged: 'Flagged',
    batchChecked: 'Batch checked',
    pharmacist: 'Verified pharmacist',
    member: 'Verified member',
    approved: 'AI approved',
    notApproved: 'Not approved',
    registered: 'MoPH registered',
    registeredNotMarketed: 'MoPH registered, not marketed',
    registryHelp: 'On Lebanon’s Ministry of Public Health list, reg. {regNo} ({date})',
  },
  /** Medicine forms. The stored value stays English; unknown forms are shown as-is. */
  forms: {
    tablet: 'tablet',
    syrup: 'syrup',
    capsule: 'capsule',
    suspension: 'suspension',
    inhaler: 'inhaler',
    pen: 'pen',
    vial: 'vial',
  },
  expiry: 'Exp. {date}',
  time: {
    justNow: 'just now',
    minutes: { one: '{count} min ago', other: '{count} min ago' },
    hours: { one: '{count} h ago', other: '{count} h ago' },
    days: { one: '{count} d ago', other: '{count} d ago' },
  },
  checkedBy: 'Checked by {names}',
  listSeparator: ', ',
  flaggedWarning: 'A verifier flagged this. Don’t use it without asking a pharmacist.',
  askForThis: 'Ask for this',
  canHelp: 'I can help',
  batchCheckButton: 'Batch checked',
  report: {
    button: 'Report',
    title: 'Report this offer',
    description: 'Anonymous. Verifiers review it.',
    send: 'Send report',
    sent: 'Report sent',
    sentDescription: 'A pharmacist or verifier will review it.',
    failed: 'Couldn’t reach the relays',
    failedDescription: 'Try again in a moment.',
  },
  photoBy: 'Photo · {npub}',
};

export default listing;
