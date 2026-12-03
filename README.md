# Remedy

**Find medicine in a crisis.** Share full, unused medicine with people who need it,
approved by an AI checker, trusted through pharmacists, and published on Nostr so no
platform can delete it.

Built at AI Hack for Freedom, San Francisco, December 2026, with a pharmacist who
lived through years of medicine shortages, when neighbors' "I have Tylenol if anyone
needs it" posts were deleted by the platform they used.

> Not medical advice. Ask a pharmacist.

## How it works

- **Share (offers):** take two photos of a sealed package, the front and the seal.
  Photos are re-encoded on the phone to strip location data. The **AI checker** reads
  the box (ingredient, strength, form, expiry) and approves only full, unused, in-date,
  non-controlled medicine that matches a medicine card. There is no manual posting.
- **Need:** pick a medicine from the medicine cards. The request is signed by a
  **one-time key**, so it can't be tied to anyone's account. Only the medicine and a
  rough area (about 20 km) are public.
- **Browse:** offers and needs matched by **active ingredient**, so brand names don't
  matter (Panadol = Tylenol = paracetamol). Remedy only shows offers that carry a valid
  approval from a trusted checker.
- **Contact:** encrypted private messages (NIP-17); exact place and time are agreed
  privately, with an optional handoff to WhatsApp, Signal or Telegram.

Anyone can publish anything to Nostr. Remedy enforces its rules in what it shows:
only offers approved by the AI checker (and, next, trusted by pharmacists).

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

Copy `.env.example` to `.env`. The checker talks to any OpenAI-compatible vision
endpoint (local Ollama by default) and prints its pubkey on start; put that in
`VITE_REMEDY_CHECKER_PUBKEYS`. Phones need HTTPS for the camera and to reach the
checker (Tailscale Serve works well).

```sh
npm test           # type check, lint, tests, build
```

## Credits and license

Built on [MKStack](https://gitlab.com/soapbox-pub/mkstack) (public domain).
Remedy is released under the [MIT License](LICENSE).
