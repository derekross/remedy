# Remedy roadmap

Remedy started at AI Hack for Freedom SF (Dec 2026). This is what comes after the hackathon.
The theme: listings that can't be taken down should live in an app that can't be taken down either.

## Distribution: three ways to get Remedy, none of them a single point of takedown

### 1. Web: production on nostr01
Status: **ready, waiting on a domain.** The kit and the GitHub Actions deploy are merged (`deploy/nostr01/`, PR #16).
- [ ] Pick the domain and point its DNS at nostr01
- [ ] Run `setup-site.sh`, then `setup-checker.sh` (sudo), then fill in `checker.env` with the AI endpoint and key
- [ ] Add the repo secrets (`PROD_*`) and variables (`REMEDY_DOMAIN`, `VITE_REMEDY_TRUST_ROOTS`, `VITE_REMEDY_CHECKER_PUBKEYS`)
- [ ] The checker stays here for every distribution below: it holds the AI key and signs approvals, so it can't be static

### 2. Android app: Capacitor APK on Zapstore
Zapstore distributes apps through Nostr: no Play Store account to suspend, and releases are signed by our Nostr key.
- [ ] Wrap the Vite build with Capacitor (Android first). The camera already uses `<input type="file" capture>`, which works in the Android WebView.
- [ ] Build with `VITE_REMEDY_CHECKER_URL` set to the absolute production checker URL (a native app has no same-origin `/api`), and allow the app's origin in `CHECKER_ALLOWED_ORIGINS`
- [ ] Keys: move the generated key and its backup from `localStorage` to Android Keystore-backed secure storage, and support a signer app (NIP-55, e.g. Amber) for people who already have a Nostr key
- [ ] Offline-friendly: keep the last listings and the medicine cards in the app for bad-connection days
- [ ] Release APK signed with a dedicated release key (kept offline), reproducible build if we can
- [ ] Publish to Zapstore with its CLI and `zapstore.yaml`; the release event is signed by the Remedy/Derek Nostr key. Derek signs; never automated with a key in CI
- [ ] Later: iOS (TestFlight / direct), if Marcel's network needs it

### 3. nsite: the web app hosted on Nostr itself
An nsite serves the static build from Blossom servers, listed in signed Nostr events, so any nsite gateway can serve Remedy even if our domain goes down.
- [ ] Deploy `dist/` as an nsite (e.g. with `nsyte`) from a dedicated Remedy key, mirrored to several Blossom servers
- [ ] SPA routes already work: the build copies `index.html` to `404.html`
- [ ] Point it at the production checker (absolute `VITE_REMEDY_CHECKER_URL`) and allow the gateway origins in `CHECKER_ALLOWED_ORIGINS`
- [ ] Publish the nsite on every release from CI only if it can sign without holding the key (bunker / NIP-46); otherwise Derek publishes by hand
- [ ] Link it from the website and the Zapstore listing as the "can't be taken down" mirror

## Trust and safety
- [ ] Stricter four-photo checker (PR #11, lukcode46): measure on 10–20 real boxes, then merge with the fixes requested in review
- [ ] Measure the vision model on real Arabic, French and English boxes; pick the production model
- [ ] Pharmacist-published medicine cards (kind 30078 `medex:card:<ingredient>`), replacing the seed cards
- [ ] Counterfeit lessons from Marcel and other verified pharmacists for the assistant
- [ ] Self-hosted map tiles, so viewers' areas aren't visible to OpenStreetMap
- [ ] Persistent checker state (single-use checks and rate limits survive restarts), key rotation, monitoring
- [ ] Branch protection on `main` (PR + passing `test` check)

## Network
- [ ] Shortage log over time by medicine and area for NGOs (the NAS stats use case)
- [ ] More preset areas, chosen with Marcel's network
- [ ] Native-speaker review of every Arabic and French string
