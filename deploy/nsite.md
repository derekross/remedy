# Remedy as an nsite

The same web app is also published to Nostr + Blossom as an nsite, so it stays up even if
rxemedy.net or nostr01 is taken down. Config: `.nsite/config.json` (no secrets).

- **Team key:** `npub1yu96k34zh0ry4nuchpw4ftdylkq5ttx6xrcfqrxn23tqdrwtwwyq8hywcn`
  The nsec is held by the team (password manager / bunker), **never** in this repo.
- **Address:** https://npub1yu96k34zh0ry4nuchpw4ftdylkq5ttx6xrcfqrxn23tqdrwtwwyq8hywcn.nsite.lol (and any other nsite gateway)
- **Checker:** the build keeps the absolute checker URL from `.env.production`
  (`https://rxemedy.net/api`), and the checker allows the gateway origin
  (`CHECKER_ALLOWED_ORIGINS` in `/etc/remedy-checker/checker.env`).

## Commands (nsyte, https://github.com/sandwichfarm/nsyte)

```sh
npm run nsite:dry-run    # builds, secrets scan, writes the events it WOULD publish; uploads nothing
npm run nsite:deploy     # builds and publishes (asks for the nsec or nbunksec, masked)
```

Feeding the key from a private file instead of typing it:
`npm run nsite:deploy < ~/.nostr-keys/remedy-team.nsec`

## Secrets scan

`nsyte scan dist` reports ~27 "potential secrets" in the JS bundle. All are reviewed false
positives: the login code that parses `bunker://` URIs, crypto function names
(`getSharedSecret`), and the checker's **public** key. Re-check if the count changes.

## CI later

`nsyte ci` creates a revocable `nbunksec` credential; store it as a repo secret to publish
on every merge. Not set up yet: publishing waits for end-to-end testing.
