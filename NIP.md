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
| `L` / `l` | `["L","medex/ingredient"]`, `["l","paracetamol","medex/ingredient"]` | NIP-32 label: the medicine key. Active ingredients as lowercase INNs, salts dropped, sorted and joined ` + ` (`"hydrochlorothiazide + nebivolol"`); or `brand:<brand>` when only the Ministry brand is known. Relay-filterable with `#l` |
| `L` / `l` | `["L","medex/brand"]`, `["l","nebilet plus","medex/brand"]` | Optional NIP-32 label: the Lebanon Ministry of Health brand (lowercase). A need and an offer match when their medicine keys are equal, or when both carry the same brand |
| `name` | `["name","Hydrochlorothiazide + Nebivolol"]` | Optional English display name, for medicines without a translated card |
| `strength` | `500 mg` | optional; combinations as `500 mg / 30 mg` |
| `form` | `tablet` | |
| `expiry` | `2027-06` | offers only, optional: present only when the checker read a date |
| `location` | `Beirut` | town name (a preset, OpenStreetMap search, or Use my location) |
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
`valid_to` and `expiration` = 180 days after approval (not tied to the printed expiry,
which is informational), content = what it saw ("Sealed, unused, Paracetamol 500 mg
tablet, exp 2027-06, over the counter"). It points at the
exact event id, so re-publishing the listing with different details drops the
approval. The checker only signs if the listing's tags match what it approved. Clients trust only the
checker pubkeys they are configured with (`VITE_REMEDY_CHECKER_PUBKEYS`).

The check requires a front photo (box, bottle label or blister pack) and accepts an
optional back or seal photo.
The model reports what it sees (`seal`: intact / opened / cannot_tell; `contents`: untouched /
used / cannot_tell), and the checker decides: only visible opening evidence rejects an offer. A
closed carton's unseen contents are fine; a seal it can't see is approved as "No sign of opening
(back or seal not photographed)" rather than "Sealed". A blister pack with every pocket full is
sealed. Confidence is about reading the label, not the contents.

**What is allowed.** The model only reports the active ingredients printed on the
package; code decides (`checker/allow.ts`), so the same box always gets the same
answer. Allowed: an ingredient combination on the National OTC list (tier `otc`), or
of any product on the Ministry lists, marketed or not (tier `rx`); or, when it is on
neither, a box whose every ingredient is a safe vitamin, mineral, omega-3 or probiotic
(tier `supplement`, `checker/supplements.ts`). Refused: Law 673
tables 1–3 plus Remedy's safety-net list (`src/lib/remedy/controlled.ts`), except an
exact OTC-list combination and Ministry-listed codeine combinations; anything else.

**Lebanon MoPH registry.** When the checker can read the Ministry of Public
Health drug lists (from the partner pharmacist's Finite brain, `checker/finite.ts`)
and the box's own brand is on them, the approval carries:

```json
["registry", "lb-moph", "<MoPH registration number>", "<list date YYYY-MM-DD>", "marketed" | "not-marketed"]
```

and its content says so. Clients show "MoPH registered" only for this tag on an
approval from a trusted checker key. A box whose brand is not on the lists (a CVS
or Walgreens box) is approved by its active ingredient and just carries no tag.

## Private messages: NIP-17 (kind 14, sealed and gift-wrapped)

Contacting someone about a listing is a NIP-17 message (kind 14 rumor, NIP-59
kind 13 seal, kind 1059 gift wrap). Each message is wrapped twice: once for the
recipient and once for the sender, so it shows up in the sender's own thread.
Wraps go to the app's relays; Remedy doesn't read kind 10050 inbox relay lists yet.

| Tag | Example | Notes |
| --- | --- | --- |
| `p` | `<recipient pubkey>` | NIP-17 |
| `a` | `30402:<listing author>:<d>` | the listing the conversation is about |
| `subject` | `Need: Paracetamol 500 mg tablet` | NIP-17 conversation title |
| `contact` | `["contact","whatsapp","96170123456"]` | optional, see below |

**Who sends.** A need's replies arrive at its one-time key. Someone asking for an
offer writes from a new one-time key made for that conversation and kept on the
device, so their request can't be tied to their account. A logged-in helper
answering a need writes from their account. Anyone else uses a one-time key too.

**Moving to WhatsApp, Signal or Telegram.** A `contact` tag carries a channel
(`whatsapp`, `signal` or `telegram`) and a value: an international phone number as
digits only (no `+`), or a Telegram username. It is only ever sent inside a
gift-wrapped message to one person, never in a public event. The message content
also states the detail in plain text for other NIP-17 clients. Clients validate the
value and build the link themselves (`https://wa.me/<digits>`,
`https://signal.me/#p/+<digits>`, `https://t.me/<username>`); a received string is
never used as a URL.

**Closing.** The listing's author republishes it with `["status","sold"]` once the
medicine has changed hands ("Mark as given" for offers, "I received it" for needs).

## Verification requests: app data (kind 30078)

A person asks to be verified from `/verify`, after backing up their key. The
request is a public, replaceable claim signed by their own account key:

| Tag | Example | Notes |
| --- | --- | --- |
| `d` | `medex:member-claim` or `medex:pharmacist-claim` | one live claim per role |
| `t` | `medex` | |
| `role` | `member` / `pharmacist` | |
| `name` | `Rania Haddad` | also saved as the kind 0 `name` |
| `location` | `Beirut` | town name (a preset, OpenStreetMap search, or Use my location) |
| `pharmacy` | `Haddad Pharmacy` | pharmacists only |
| `alt` | human-readable | NIP-31 |

Content is empty. A claim grants nothing by itself: verifiers approve it with a
kind 31871 attestation about the claimant (see Trust below).

**The registration number is never public.** A pharmacist's Order of Pharmacists
number is sent as a NIP-17 private message (kind 14 rumor, sealed and
gift-wrapped) from the claimant's account to each trust root and step-1 verifier:
`subject` = `Pharmacist registration number (private)`, `["a","30078:<pubkey>:medex:pharmacist-claim"]`,
content `Registration number: <number>` plus a note. Older claims carried a public
`license` tag; clients still read it for verifiers, but no longer write it.

## Assistant: pharmacist lessons (kind 30078)

Short notes from pharmacists ("how to spot fake Panadol"). Replaceable; empty `content` withdraws the lesson.

```json
{
  "kind": 30078,
  "content": "Check the hologram strip on the side of the box…",
  "tags": [
    ["d", "medex:lesson:<random id>"],
    ["title", "How to spot fake Panadol"],
    ["t", "medex"],
    ["t", "medex-lesson"],
    ["L", "medex/ingredient"],
    ["l", "paracetamol", "medex/ingredient"],
    ["alt", "Remedy pharmacist lesson"]
  ]
}
```

Clients query `{"kinds":[30078],"authors":[<verified pharmacists>],"#t":["medex-lesson"]}` and use lessons only from pharmacists verified in the reader's own web of trust. The ingredient label is optional.

**Ask the assistant** is not an event: the app sends the question with its sources (medicine cards, trusted lessons, per-area offer counts with no pubkeys) to the checker's NIP-98-authenticated `/ask`, which adds the partner pharmacist's knowledge base and the Ministry lists as further sources. The checker refuses dose and diagnosis questions without calling a model, and returns an answer only if it cites the given sources as `[card:…]`, `[lesson:…]` or `[stock:…]`.

## Accounts and key backups (client only, nothing published)

A visitor with no account gets a fresh key on first load, kept in the browser's
login store. Settings exports it only as a NIP-49 `ncryptsec` (scrypt log_n 16,
key-security byte `0x02`) inside a text file; the raw `nsec` is never shown or
downloaded. Restore takes that file plus its password.

## Planned (not built yet)

- Medicine cards: kind 30078, `d` = `medex:card:<ingredient>`

## Pharmacist trust (Attestations NIP)

Computed in the app (`src/lib/remedy/trust.ts`, `src/hooks/useTrust.ts`).

**Web of trust.** Hop 0 = trust roots (`VITE_REMEDY_TRUST_ROOTS`, or an on-device
override on the Trust page). Hop 1 = people a root recommends; hop 2 = people a hop-1
verifier recommends. Recommendations are kind 31873:

| Tag | Value |
| --- | --- |
| `d` | `<verifier pubkey>:medex` |
| `p` | verifier pubkey |
| `k` | `30078`, `30402` |
| `t` | `medex` |

Removing a verifier = NIP-09 kind 5 with `["a","31873:<author>:<d>"]`; only the
author's own deletion counts.

**Verifying people.** Claims are kind 30078 (`d` = `medex:pharmacist-claim` or
`medex:member-claim`, see `verification.ts`). A verifier attests with kind 31871:
`d` = `<verifier>:medex-verify:<role>:<person>`, `["a","30078:<person>:<claim d>"]`,
`["p",<person>]`, `s` = `valid` / `invalid` / `revoked`. Only attestations from
hops 0–2 count, weighted by hop: root and step 1 = 1, step 2 = 0.5. The latest
per verifier wins; expired (`valid_to`/`expiration`) and self-attestations are
ignored. Valid score ≥ 1 = verified; invalid score ≥ 1 = flagged (negative beats
positive); a smaller invalid score = disputed (shown to verifiers only). A verifier
who is flagged stops counting. Roots with a pharmacist claim count as verified
pharmacists. Clients show no badges until the trust walk has loaded (fail closed).

**Choosing whom you trust.** Each user picks their own trust roots (NostrHub's
"experts" pattern), kind 30078 by the user, `d` = `medex:trust-roots`, `["t","medex"]`.
Public form: one `["p",<hex>]` per root, empty content. Private form: no `p` tags;
content = NIP-44 encryption to oneself of a JSON array of hex pubkeys. An empty list
means "use the default". Clients resolve roots as: the user's published list, else
an on-device choice, else the app default (`VITE_REMEDY_TRUST_ROOTS`).

**Reports.** Anyone can report an offer with NIP-56 kind 1984, signed by a
fresh one-time key: `["e",<offer id>,"other"]`, `["p",<poster>,"other"]`,
`["L","medex/report"]`, `["l",<reason>,"medex/report"]` (`counterfeit`, `expired`,
`opened`, `wrong`, `scam`), `["t","medex"]`. Reports whose `p` isn't the offer's
poster are ignored. Reports never hide anything: they appear in verifiers' review
queue, and only a trusted 31871 `invalid` on the offer flags it.

**How I verify.** Verifiers explain their method with an Attestor Proficiency
Declaration, kind 11871 (replaceable, one per person): `["k","30078"]`,
`["k","30402"]`, `["t","medex"]`, content = how they check people and medicine.
Empty content withdraws it. Clients read it only from the current verifier set
and show it when someone taps a verifier's name. (Same idea as Agora's verifier
statement, using the Attestations NIP's own kind.)

**Batch checked.** A verified pharmacist attests an offer with kind 31871:
`d` = `<pharmacist>:medex-batch:<offer id>`, `["e",<offer id>]`, `["p",<poster>]`,
`["k","30402"]`, `s` = `valid` (batch checked) or `invalid` (flagged). Verified
pharmacists weigh 1; verifiers weigh by hop (they can flag, not batch check); the
poster's own attestations are ignored. Batch checks are optional trust signals, not
a publication or transfer requirement. Browse ranks batch-checked offers first,
then verified pharmacists, then verified members; flagged offers are hidden behind
a "Show anyway" notice.
