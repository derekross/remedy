# Remedy

**Find medicine in a crisis.** Share full, unused medicine with people who need it,
approved by an AI checker, trusted through pharmacists, and published on Nostr so no
platform can delete it.

Built at AI Hack for Freedom, San Francisco, December 2026, with a pharmacist who
lived through years of medicine shortages, when neighbors' "I have Tylenol if anyone
needs it" posts were deleted by the platform they used.

> Not medical advice. Ask a pharmacist.

## How it works

- **Share (offers):** take one required photo of the medication together with its
  regular manufacturer or foil seal, plus an optional misc photo for the label,
  expiry, box or other supporting details. An outer box is not required. Photos are
  re-encoded on the phone to strip location data, and only the required medication
  photo is published. The **AI checker** can use both views together and does not
  demand a perfect single frame, but at least one view must show the actual
  medication or its immediate container. It reads the label (ingredient, strength,
  form, expiry) and approves only full, unused, in-date, non-controlled medicine
  that matches a medicine card. There is no manual posting.
- **Need:** pick a medicine from the medicine cards. The request is signed by a
  **one-time key**, so it can't be tied to anyone's account. Only the medicine and a
  rough area (about 20 km) are public.
- **Browse:** offers and needs matched by **active ingredient**, so brand names don't
  matter (Panadol = Tylenol = paracetamol). Remedy only shows offers that carry a valid
  approval from a trusted checker.
- **Contact:** encrypted private messages (NIP-17); exact place and time are agreed
  privately, with an optional handoff to WhatsApp, Signal or Telegram.

Anyone can publish anything to Nostr. Remedy enforces its rules in what it shows:
only offers approved by the AI checker. Optional pharmacist batch checks add a
separate trust badge; they are not a requirement for sharing.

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

The checker talks to any OpenAI-compatible vision endpoint (local Ollama by
default) and prints its pubkey on start; put that in `VITE_REMEDY_CHECKER_PUBKEYS`.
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
3. **Limits.** Per account and per IP (10 checks per 10 minutes by default), a
   daily cap on AI calls, a 6 MB body cap and `max_tokens` on every model call,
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
