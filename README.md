# Remedy

**Find medicine in a crisis.** Connect people who need medicine with nearby offers
on Nostr. Medication photos receive a conservative AI evidence screen; **a
pharmacist must inspect the actual medicine and confirm local donation rules
before any transfer**. An image cannot certify authenticity, contents, storage
history, absence of tampering, or suitability for a patient.

Built at AI Hack for Freedom, San Francisco, December 2026, with a pharmacist who
lived through years of medicine shortages.

## How it works

- **Offer:** photograph the front label, ingredients panel, seals, and expiry/lot.
  Optional contents photos must not require opening a sealed package. Declare
  whether it is sealed, opened, partially used, or uncertain.
- **Screen:** two vision passes extract visible evidence. Deterministic rules
  check exact ingredient/strength/form combinations, dates, image quality, seal
  evidence, privacy, and agreement. Opened/partial packages are flagged, not
  silently treated as full stock. Only visually eligible candidates can be listed.
- **Publish:** the donor explicitly agrees to pharmacist review. Only a watermarked
  derivative of the front photo is uploaded to public Blossom hosts. The exact event
  binds every clean analyzed photo hash, the clean front source hash (`ox`), the
  public derivative hash (`x`), and the exact medicine fields to a checker-signed
  Nostr attestation, valid for at most 24 hours. This attestation certifies the
  screen and signed source/derivative binding, not visual derivation or the medicine.
- **Browse:** only offers with a valid attestation from a configured checker are
  shown, including in development. Empty checker configuration fails closed.
- **Need/contact:** requests use one-time keys and approximate areas. Contact is
  through NIP-17 encrypted messages. No automated clinical recommendation is made.
- **Assistant:** cited answers use medicine cards, trusted pharmacist lessons and
  screened stock. It does not provide dose or diagnosis recommendations.

## Run locally

Use Node.js 24+ (native TypeScript execution), an OpenAI-compatible vision service,
and a model that supports multiple images. The existing default is local Ollama
with `gemma3:12b`; it is a compatibility default, **not a validated medical model**.

```sh
npm ci
cp .env.example .env
cp checker/.env.example checker/.env
npm run checker
```

Keep the two configuration files separate:

- `.env` (from `.env.example`) contains public app settings. `VITE_*` variables
  enter the public bundle; the build rejects names or values that resemble secrets.
- `checker/.env` (from `checker/.env.example`) contains only server settings and
  provider/checker keys. Copy it before starting the checker.

Copy the public checker key printed at startup into `VITE_REMEDY_CHECKER_PUBKEYS`
in `.env`, then start/restart the frontend:

```sh
npm run dev
npm test
```

The checker loads `checker/.env` itself. Set `CHECKER_AI_BASE_URL`, `CHECKER_AI_MODEL`, and
`CHECKER_AI_KEY` for your provider. A second model can be selected using
`CHECKER_REVIEW_MODEL`; otherwise the same model runs twice with different
instructions. These passes can share systematic errors. Strict schema output can
be enabled with `CHECKER_STRUCTURED_OUTPUT=true` on compatible providers; local
schema validation is always mandatory. API keys must never use a `VITE_` variable.

For phones/production, configure HTTPS for the checker, set matching
`CHECKER_PUBLIC_URL` and `VITE_REMEDY_CHECKER_URL`, allow the exact app origin in
`CHECKER_ALLOWED_ORIGINS`, and restart/rebuild as appropriate. The service binds
loopback by default. Place it behind an authenticated/rate-limited reverse proxy
for internet use. Do not expose your local model endpoint directly.

[Assessment behavior, limitations, deployment and evaluation](checker/README.md)

## Nostr and trust

Listings reuse NIP-99 (30402) and NIP-32 labels. Screening attestations use kind
31871. NIP-98 signs checker requests; signing proves account control, not identity
or professional credentials. Medicine cards are seed support data, not an
approved donation formulary. The existing web of trust, pharmacist batch checks,
reporting, and flagged-offer controls remain available. Self-declared pharmacist
claims alone confer no trust. Batch-check attestations are distinct from AI photo
screens; physical inspection and local transfer eligibility still require human
review. See [NIP.md](NIP.md).

## Roadmap

Production web app, an Android app on Zapstore, and an nsite mirror on Nostr: see [ROADMAP.md](ROADMAP.md).

## Credits and license

Built on [MKStack](https://gitlab.com/soapbox-pub/mkstack) (public domain).
Remedy is released under the [MIT License](LICENSE).
