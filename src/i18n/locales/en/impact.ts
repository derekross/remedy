/** English source for the "impact" namespace (the live Impact page). */
const impact = {
  seo: {
    title: 'Remedy, live: medicine shared on Nostr',
    description: 'Live numbers from the Nostr network: medicine offered, requested and handed over on Remedy. Every number is a public event you can check.',
  },
  eyebrow: 'Live from the Nostr network',
  title: 'Remedy, right now',
  lead: 'Every number on this page is a public event. Nothing is estimated, and you can check each one yourself.',
  since: 'Since {date}',
  status: {
    live: 'Live',
    connecting: 'Connecting',
  },
  actions: {
    open: 'Open Remedy',
    fullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
  },
  stats: {
    offers: { label: 'Medicine shared', hint: 'Every one checked by the AI' },
    needs: { label: 'Requests', hint: 'Posted without an account' },
    closed: { label: 'Handed over', hint: 'Given or received' },
    areas: { label: 'Places', hint: { one: '1 listing in Lebanon', other: '{count} listings in Lebanon' } },
  },
  map: {
    title: 'Where it’s happening',
    hint: 'Rough areas only, never an address',
    lebanon: 'Lebanon',
    world: 'World',
    cell: '{place}: {offers} shared, {needs} requested',
  },
  feed: {
    title: 'Live activity',
    empty: 'Nothing yet. New listings appear here the moment they’re posted.',
    offer: 'Shared',
    need: 'Requested',
    given: 'Handed over',
    received: 'Received',
    new: 'New',
    somewhere: 'Somewhere',
  },
  growth: {
    title: 'Growth',
    offers: 'Shared',
    needs: 'Requested',
    empty: 'The chart starts with the first listing.',
  },
  medicines: {
    title: 'Most listed medicines',
  },
  trust: {
    title: 'Checked, not just posted',
    ai: { one: '1 offer approved by the AI checker', other: '{count} offers approved by the AI checker' },
    moph: { one: '1 with a Lebanon Ministry of Health registration', other: '{count} with a Lebanon Ministry of Health registration' },
    note: 'Sealed packs only, read from the photo. Controlled medicines are refused.',
  },
  qr: {
    title: 'Try it now',
    lead: 'Scan, ask for a medicine, and watch it appear on the map.',
    label: 'QR code for {url}',
  },
  verify: {
    title: 'Don’t trust this page. Check it.',
    lead: 'Remedy has no database. These numbers come from public Nostr events: run this query on any of our relays and count them yourself.',
    filter: 'Filter',
    command: 'With nak',
    copy: 'Copy',
    copied: 'Copied',
    relays: 'Relays',
  },
  error: 'Couldn’t reach the relays. Check your connection; the page retries by itself.',
  devMode: 'Dev mode: no AI checker is configured, so every offer counts.',
};

export default impact;
