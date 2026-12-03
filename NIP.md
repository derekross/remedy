# Remedy event schema

Remedy reuses existing NIPs; nothing here is a new kind. This file documents the
tags Remedy adds. All Remedy events carry `["t", "medex"]`.

## Listings: NIP-99 classified (kind 30402)

Offers (`["t", "medex-have"]`) and needs (`["t", "medex-need"]`) share one shape.

| Tag | Example | Notes |
| --- | --- | --- |
| `d` | `<uuid>` | |
| `title` | `Need: Paracetamol 500 mg tablet` | |
| `t` | `medex`, `medex-have` or `medex-need` | relay-filterable |
| `L` / `l` | `["L","medex/ingredient"]`, `["l","paracetamol","medex/ingredient"]` | NIP-32 label: active ingredient (lowercase INN), relay-filterable with `#l` |
| `strength` | `500 mg` | |
| `form` | `tablet` | |
| `expiry` | `2027-06` | offers only |
| `location` | `Beirut` | preset area name |
| `g` | `sv8w` | geohash, **4 characters maximum** (privacy) |
| `status` | `active` / `sold` | NIP-99 values; `sold` = closed |
| `published_at` | unix seconds | |
| `imeta` | NIP-92 | offers only, photos stripped of EXIF/GPS |
| `alt` | human-readable | NIP-31 |

**Needs** are signed by a one-time key generated on the device for that single
listing, never the user's main key. Content is empty: no free text.

**Offers** are only shown when an AI checker has approved them (below).

## AI checker approval: Attestation (kind 31871)

Attestations NIP (Nathan Day). The checker service (`checker/server.ts`) signs,
with its own key: `["e","<offer event id>"]`, `["p","<offerer>"]`, `["s","valid"]`,
`valid_to` and `expiration` = end of the medicine's expiry month, content = what it
saw ("Sealed, unused, Paracetamol 500 mg tablet, exp 2027-06"). It points at the
exact event id, so re-publishing the listing with different details drops the
approval. The checker only signs if the listing's tags match what it approved. Clients trust only the
checker pubkeys they are configured with (`VITE_REMEDY_CHECKER_PUBKEYS`).

## Planned (not built yet)

- Medicine cards: kind 30078, `d` = `medex:card:<ingredient>`
- Lessons: kind 30078, `d` = `medex:lesson:<id>`
- Pharmacist claim: kind 30078, `d` = `medex:pharmacist-claim`
- Pharmacist trust: 31871 attestations, 31873 recommendations
