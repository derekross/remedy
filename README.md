# Remedy

**Find medicine in a crisis.** Share unopened, unused medicine with people who need it,
approved by an AI checker, trusted through pharmacists, and published on Nostr so no
platform can delete it.

Built at AI Hack for Freedom, San Francisco, December 2026, with a pharmacist who
lived through years of medicine shortages, when neighbors' "I have Tylenol if anyone
needs it" posts were deleted by the platform they used.

> Not medical advice. Ask a pharmacist.

<p align="center">
  <img src="docs/screenshots/1-landing.jpg" width="160" alt="Remedy home screen">
  <img src="docs/screenshots/2-browse.jpg" width="160" alt="Browse: share, find or ask for medicine">
  <img src="docs/screenshots/3-need-search.jpg" width="160" alt="Asking for Panadol: brands matched by active ingredient">
  <img src="docs/screenshots/4-offer.jpg" width="160" alt="Sharing medicine: photograph the sealed pack">
  <img src="docs/screenshots/5-listings.jpg" width="160" alt="Listings near you, each checked by the AI">
  <img src="docs/screenshots/6-impact.jpg" width="160" alt="Live impact numbers from the Nostr network">
</p>

## How it works

Live at [rxemedy.net](https://rxemedy.net): the homepage explains Remedy, and
**Open Remedy** goes to the app (`/browse`).

- **Share (offers):** photograph the **front** of an unopened medicine (a box, a
  bottle label or a blister pack: the side with the name and strength), plus an
  optional **back or seal** photo. Photos are re-encoded on the phone to strip
  location data. The **AI checker** reads the label (brand, active ingredients,
  strength, form, expiry) and approves only unopened, unused medicine that its
  rules allow (below). There is no manual posting.
- **Need:** search the Ministry of Health lists by brand or active ingredient
  ("acetaminophen" finds paracetamol, any brand), or photograph an empty box or
  bottle and let the AI find the medicine. The request is signed by a **one-time
  key**, so it can't be tied to anyone's account. Only the medicine and a rough
  area are public.
- **Area:** type your town (OpenStreetMap search, through the checker so
  OpenStreetMap never sees you) or tap **Use my location** (the phone rounds the
  position to about 5 km before asking for the town). Listings carry only the town
  name and a 4-character geohash (a cell of roughly 20 km); never an address or pin.
- **Browse:** a list and a map of offers and needs, matched by **active
  ingredient**, so brand names don't matter (Panadol = Tylenol = CVS acetaminophen =
  paracetamol). Remedy only shows offers that carry a valid approval from a trusted
  checker.
- **Contact:** encrypted private messages (NIP-17), with the medicine's photo at the
  top. Exact place and time are agreed privately, with an optional handoff to
  WhatsApp, Signal or Telegram.
- **Assistant:** questions about medicines, answered only from cited sources
  (medicine cards, pharmacists' lessons, the partner pharmacist's knowledge base, the
  Ministry lists, live offer counts). It refuses dose and diagnosis questions.
- **Trust and reports:** pharmacists vouch for each other and can mark a batch
  checked. Anyone can report an offer; reports are signed by one-time keys and never
  hide anything on their own.
- **Settings:** every npub gets a generated identicon (optional photo avatar), log
  in with a key or a NIP-07 extension, and **Advanced** lets you choose your own
  relays and Blossom media servers.

Anyone can publish anything to Nostr. Remedy enforces its rules in what it shows:
only offers approved by the AI checker. Optional pharmacist batch checks add a
separate trust badge; they are not a requirement for sharing.

## What the checker accepts

The rules follow the partner pharmacist's restriction tiers and Lebanon's Ministry of
Public Health data, read from his knowledge base (`checker/finite.ts`, `checker/allow.ts`):

| Medicine | Result |
| --- | --- |
| On the National **OTC list** (by active-ingredient combination) | Approved, "Over the counter" |
| On the Ministry lists, **marketed or not** (by active-ingredient combination, any brand) | Approved, "Prescription medicine" |
| **Controlled** under Law 673 tables 1–3, plus a safety-net list (tramadol, zolpidem, pregabalin…) | Refused |
| Codeine **combined** with other active ingredients, when that combination is Ministry-listed (cold and flu tablets, codeine + paracetamol) | Approved |
| Plain codeine, or codeine with another controlled substance | Refused |
| Not on any Ministry list | Refused |
| Visibly opened: torn flap, broken seal, pushed-through blister pockets | Refused |

Brands are matched to active ingredients through an index the checker builds and
caches (`checker/ingredients.ts`); a pharmacist can review it at
`/api/medicines/ingredients.csv`. **Expiry and strength are informational:** shown
when the AI reads them, never a reason to refuse. Approvals last 180 days.

## Nostr

- Listings: NIP-99 classified (kind 30402), active ingredient as a NIP-32 label
- Approvals and trust: the Attestations NIP (kind 31871)
- Messages: NIP-17 gift-wrapped DMs
- Photos: Blossom

Schema details: [NIP.md](NIP.md).

## Run it

```sh
npm install
npm run dev        # the app
npm run checker    # the AI checker service (needs a vision model)
```

Two env files, on purpose:

- `.env` (from `.env.example`): **public** app settings. Anything named `VITE_*`
  is bundled into the app that every visitor downloads.
- `checker/.env` (from `checker/.env.example`): the checker's **secrets**, the AI
  provider key and the checker's nsec. Only `npm run checker` reads it.

The checker talks to any OpenAI-compatible vision endpoint (`CHECKER_AI_BASE_URL`,
`CHECKER_AI_MODEL`) and prints its pubkey on start; put that in
`VITE_REMEDY_CHECKER_PUBKEYS`. The medicine lists come from the partner pharmacist's
Finite knowledge base (`CHECKER_FINITE_*`); without them nothing is approved (fail
closed). Its routes: `/check` and `/attest` (offers), `/identify`, `/medicines` and
`/medicine` (needs), `/ask` (assistant), `/places` and `/locate` (areas), `/health`.
Phones need HTTPS for the camera and to reach the checker (Tailscale Serve works
well; set `CHECKER_PUBLIC_URL` to the HTTPS address).

### Keeping AI keys out of the app

The browser app holds **no AI keys**. Every AI call goes through the checker:

1. **Keys live server-side only**, in `checker/.env` (git-ignored). The build
   fails if a `VITE_*` variable's name or value looks like a secret
   (`vite.config.ts`, `noSecretsInBundle`).
2. **Signed requests.** The app signs each checker call with the user's Nostr key
   (NIP-98: method, exact URL, body hash, 60-second window, single use). The
   checker takes the account from the signature, not the request body.
3. **Limits.** Per account (10 requests per 10 minutes by default) and per IP
   (60), a daily cap on AI calls (500), a 6 MB body cap and `max_tokens` on every model call,
   so a leaked URL can't run up a bill.
4. **No leaks back.** Provider errors are logged on the checker only; clients get
   a generic message. `/health` shows only the checker's pubkey.
5. **Operations.** Use a dedicated provider key with a spend limit and rotate it
   after the event. Prefer a local model. GitHub secret scanning and push
   protection are on for this repo.

```sh
npm test           # type check, lint, tests, build
```

## Roadmap

Production web app, an Android app on Zapstore, and an nsite mirror on Nostr: see [ROADMAP.md](ROADMAP.md).

## Credits and license

Built on [MKStack](https://gitlab.com/soapbox-pub/mkstack) (public domain).
Remedy is released under the [MIT License](LICENSE).
