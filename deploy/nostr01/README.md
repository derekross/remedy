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
4. `sudoedit /etc/remedy-checker/checker.env`: AI base URL, model, key (dedicated key with a spend limit). With GLM, `CHECKER_AI_THINKING=disabled`. For Marcel's Finite brain: `CHECKER_FINITE_BRAIN` and a key of Remedy's own (`CHECKER_FINITE_NSEC`) that Marcel has added to the brain as a viewer. The MoPH lists are cached in the state directory and refreshed daily.
5. GitHub repo settings:
   - secrets `PROD_HOST`, `PROD_USER` (deploy), `PROD_SSH_KEY`, `PROD_PATH` (`/var/www/html/<domain>`), `PROD_PORT` (1022)
   - variables `REMEDY_DOMAIN`, `VITE_REMEDY_TRUST_ROOTS`, and after the first start `VITE_REMEDY_CHECKER_PUBKEYS`
     (the pubkey the checker prints: `journalctl -u remedy-checker -n 20`).

## Every deploy

Merging to `main` runs `.github/workflows/deploy.yml`: tests, builds the app and the single-file checker
(`npm run build:checker`), rsyncs both, then touches `/opt/remedy-checker/.deployed`, which restarts the checker.

## Updating Node (security releases)

Deploys don't touch the server's Node. When Node 24 gets a security release, copy this folder to the server
and re-run `sudo DRY_RUN=1 bash setup-checker.sh <domain>`, then the real run. It installs the latest Node 24
(checksum-verified, root-owned), restarts the checker if it is running, and goes back to the previous version
if the checker doesn't come up healthy. No reboot needed.

## Why it's safe

- The checker listens on loopback only. nginx overwrites `X-Forwarded-For` with the real client address,
  and the checker trusts that header only from loopback (`CHECKER_TRUST_PROXY=true`), so per-person
  rate limits work and can't be spoofed.
- The AI key and checker nsec never enter the repo, the build or the webroot.
- systemd sandboxing: no home access, read-only system, no new privileges, 1 GB memory cap.
