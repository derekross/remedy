# Deploying Remedy to nostr01

One domain serves both: the app at `/`, the checker at `/api` (nginx → `127.0.0.1:8787`, never public).
nostr01 has no GPU, so the checker calls an OpenAI-compatible vision API. Its key lives only in
`/etc/remedy-checker/checker.env` on the server.

## One-time setup (Derek runs the sudo steps)

1. Point the domain's A/AAAA records at nostr01.
2. `setup-site.sh <domain> <email>` (deploy-nostr01 skill): webroot, Let's Encrypt, hardened vhost.
3. Copy this folder to the server, then `sudo DRY_RUN=1 bash setup-checker.sh <domain>`, then the real run.
   It installs Node 24 (checksum-verified) in `/opt/node`, a `remedy-checker` system user, the hardened
   systemd unit, a path unit that restarts the checker after each deploy, and the `/api` nginx include.
4. `sudoedit /etc/remedy-checker/checker.env`: AI base URL, model, key (dedicated key with a spend limit).
5. GitHub repo settings:
   - secrets `PROD_HOST`, `PROD_USER` (deploy), `PROD_SSH_KEY`, `PROD_PATH` (`/var/www/html/<domain>`), `PROD_PORT` (1022)
   - variables `REMEDY_DOMAIN`, `VITE_REMEDY_TRUST_ROOTS`, and after the first start `VITE_REMEDY_CHECKER_PUBKEYS`
     (the pubkey the checker prints: `journalctl -u remedy-checker -n 20`).

## Every deploy

Merging to `main` runs `.github/workflows/deploy.yml`: tests, builds the app, and packages the checker
with its production Sharp/libvips runtime (`npm run package:checker`). The pull-request workflow also
smoke-tests that exact packaged artifact on Linux. Deployment rsyncs the app, bundled server and runtime,
then touches `/opt/remedy-checker/.deployed`, which restarts the checker only after all files arrive.
Keep `checker/package.json` and its lockfile in sync with the root Sharp version.

### Upgrading an existing checker to photo v2

Before the v2 restart, edit `/etc/remedy-checker/checker.env` and set
`CHECKER_MIN_CONFIDENCE=0.9` (or higher); the old `0.7` value is intentionally rejected.
From this deploy folder, install the expanded request/timeout proxy configuration and reload it:

```sh
sudo install -o root -g root -m 0644 remedy-api.conf /etc/nginx/snippets/remedy-api.conf
sudo nginx -t && sudo systemctl reload nginx
```

The packaged Sharp runtime arrives before the deploy signal restarts systemd. Check
`journalctl -u remedy-checker -n 20` and `curl http://127.0.0.1:8787/health` afterward.
Existing offers and boolean-only attestations require re-screening.

## Why it's safe

- The checker listens on loopback only. nginx overwrites `X-Forwarded-For` with the real client address,
  and the checker trusts that header only from loopback (`CHECKER_TRUST_PROXY=true`), so per-person
  rate limits work and can't be spoofed.
- The AI key and checker nsec never enter the repo, the build or the webroot.
- systemd sandboxing: no home access, read-only system, no new privileges, 1 GB memory cap.
