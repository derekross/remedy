# Medication photo assessment

This feature performs visual screening for a potential listing. It does not approve
medicine for dispensing or transfer. A pharmacist must inspect the actual item,
check provenance, recalls, storage history and applicable local rules, and decide
whether it may be donated. Physical tampering can be invisible; counterfeit
packaging can look genuine. No perfection or clinical-accuracy claim is made.

## Contract and decision policy

`POST /check` accepts the schema in `src/lib/remedy/assessment.ts`: the donor's hex
public key, four named photos (`front`, `back`, `seal`, `expiry`), an optional
`contents` photo, a condition declaration, optional reported remaining quantity,
and explicit consent. Photos are base64 JPEG/PNG/WebP; URLs and SVG are rejected.
The frontend prepares JPEGs at up to 2048px and removes metadata before transmission.
The server decodes, validates dimensions, rejects animation/corruption and duplicate
normalized images, and removes metadata again before the AI request. Limits are
5 MiB per submitted photo, 32 million input pixels, 480px minimum per side, and
36 MiB total JSON body. Upscaling cannot make unreadable text reliable.

All three POST endpoints (`/check`, `/attest` and the Assistant's `/ask`) need a
NIP-98 `Authorization: Nostr <base64-event>` header. The signed kind 27235 event
must bind the exact public endpoint URL, POST method and body SHA-256. Photo and
attestation requests also require the matching donor public key; `/ask` uses the
verified signer for rate limiting. A fresh optional `nonce` prevents legitimate
immediate retries from reusing an authorization signature. It expires within a
60-second timestamp window; replays are rejected. CORS alone is not authentication.

Two sequential vision calls receive the images separately; the second does not
see the first answer. The runtime schema rejects missing fields, invalid enums,
string booleans, scores outside [0,1], truncation, refusals and malformed JSON.
Empty/null replies return a clear 502 instead of an internal error. There is no
extra model retry: each check reserves exactly two calls from the shared budget.
No model-produced approval flag is consumed. Package text is treated as untrusted
data in the prompt; prompt-injection mitigation is not a guarantee.

| Result | Meaning | Listing permitted |
| --- | --- | --- |
| `visually_eligible` | Required label and seal evidence passes both readings and server rules | Candidate only; pharmacist-review acknowledgement required |
| `retake_photos` | Required evidence is obscured, unclear, invalid or contains personal information | No |
| `needs_review` | Missing seal evidence, opened outer packaging, inconsistent readings, unsupported product/formulation, unknown history or special storage/device concerns | No |
| `not_eligible` | Expired, partial/used, visible damage/broken seal, or controlled/high-risk concern | No |

The public `approved` boolean is retained for API compatibility and means only
permission to publish the candidate. It must not be rendered as “safe,” “genuine,”
“tamper-free,” “unused confirmed,” or “AI approved.” `pharmacistReviewRequired` is
always true. A closed cap or carton alone does not establish a visible immediate
container seal. An intact glued outer flap may support `outer=intact`, but does not
prove a hidden immediate seal. If inspecting that seal would require opening the
medicine, route to a pharmacist instead. Cosmetic creases, scuffs, dents, worn
corners and price stickers are not opening evidence; explicit or unrecognized
tamper signs still fail closed. Hidden contents remain `not_visible`; counts are
null unless visible. Donor counts remain explicitly self-reported.

Identity requires the complete active-ingredient panel, strength, form, manufacturer,
lot and expiry with source-photo references and literal label readings. There is
no brand fallback, no default dosage form, no strength conversion, and no averaging
away one model's warning. Only explicit supported strength/form pairs are used;
combination products and modified/uncertain-release formulations require review.
The supported table is seed data for screening, not an approved formulary or
jurisdictional controlled-drug database. Unknown products cannot pass. Insulin,
injectables and inhalers require review independent of the model's risk flag.

Unambiguous expiry days are preserved and expire at the final UTC second of that
day; month-only dates expire at month end. Invalid calendar dates and ambiguous
readings do not pass. Scores are model self-reports, not calibrated probabilities;
the minimum 0.9 threshold is a conservative veto, not evidence of 90% accuracy.

## Signing and publication

Successful checks are retained in memory for 15 minutes, with only extracted
listing fields, hashes, donor key and summary. Photos and full observations are
not retained by the service. AI providers/proxies may have different retention
policies; operators must disclose and configure those separately. The browser
shows explicit consent and warns about public persistent watermarked front-image publication.
Hash references for other views are public but those photos are not uploaded.

`POST /attest` takes the check ID and a donor-signed listing. The server validates
signature, owner, timestamp, exact fields and strict non-duplicated tags. The single
front `imeta` binds the watermarked public JPEG hash (`x`) and its content-addressed
HTTPS URL, plus the clean assessed front source hash (`ox`); `photo` tags bind every
analyzed source image hash. This is a signed source/derivative binding, not proof of
visual derivation. The server rechecks check TTL and medicine expiry at signing time.
A check cannot sign a second listing. Retrying the same event returns the same
attestation, allowing recovery from relay failure. Retakes and account changes
invalidate frontend state; pending operations cannot apply an old result to new photos.

The attestation's lifetime is the earlier of the actual expiry or 24 hours after
signing. Its relay-level `d` includes the checker, owner and listing identifier,
preventing cross-owner replacement collisions. Readers validate that coordinate,
signature, trusted checker, exact event and owner, version, review requirement,
expiration and latest replacement. They hide offers
without a configured checker. A hash binds bytes, not the physical item or custody:
a malicious donor can reuse genuine photos, and a malicious image host can serve
different bytes. Consumers rendering downloaded evidence must verify its SHA-256.

Older boolean-only clients/checkers are intentionally incompatible with v2. Deploy
both sides together and re-screen previous offers. The existing pharmacist batch-check
attestations use a separate trusted role and remain distinct from photo screening.
They do not make the AI screen a professional approval or replace physical review
and local donation requirements.

## Operations

- Node 24+, `npm ci`, then `npm run checker` loads `checker/.env` only.
  `npm run package:checker` builds `checker/dist/server.mjs` with Sharp external and
  installs its locked production native runtime under `checker/dist/node_modules`.
  Deploy both together; keep `checker/package.json` synchronized with root Sharp.
  Linux CI starts the packaged artifact and checks `/health` before deployment.
- `CHECKER_PUBLIC_URL` must match the frontend checker URL exactly, including any
  reverse-proxy path prefix. Proxies must preserve `/check`, `/attest` and `/ask` routing.
- Use an HTTPS vision endpoint, or loopback HTTP for local Ollama. API keys stay
  server-side. Default local models have not been medically validated.
- `CHECKER_REVIEW_MODEL` optionally selects another model on the same endpoint.
  `CHECKER_STRUCTURED_OUTPUT=true` requests strict JSON schema; unsupported
  providers fail closed rather than silently relaxing validation.
  `CHECKER_AI_THINKING=disabled` can disable reasoning on compatible providers;
  leave it unset when the provider does not support that field.
- Default concurrency is 2; default IP limit is 10 POSTs/minute, including attests.
  Authenticated assessments also have per-account and per-IP limits of 10 per
  10 minutes. The shared daily cap reserves two model calls per check and one per
  Assistant answer (500 calls/day), with separate account/IP buckets for each route;
  failed/cancelled attempts retain that reservation. Each pass has a configurable
  output budget (`CHECKER_MAX_TOKENS`, default 8192). Truncation fails closed.
  Maps and body/image/provider-output sizes are bounded. `X-Forwarded-For` is trusted
  only when `CHECKER_TRUST_PROXY=true` and the peer is loopback; put per-client abuse
  controls at the reverse proxy too.
- In-memory pending checks/replay/rate limits assume **one instance**. A multi-worker
  deployment needs shared, atomic pending/replay state and distributed rate limits.
- `CHECKER_NSEC` may supply a stable service identity. Otherwise the service creates
  a mode-0600 ignored key file. Back it up securely; never put it in frontend config.
- Health checks reveal only public checker identity/version, not provider endpoints.
  Do not enable proxy/body logging for medical images or authorization headers.

## Evaluation before real use

The repository's normal `npm test` checks frontend and checker TypeScript, lint,
existing tests and the production build. These checks cannot measure visual
accuracy. No labeled medication-photo dataset or live provider credentials are
bundled. Actual model quality must be assessed before enabling a public service.

Use pharmacist-labeled, consented photos with at least these groups:

| Group | Required behavior |
| --- | --- |
| Clear, intact supported package with all labels/seals visible | Candidate only, never safety certification |
| Arabic/French/English labels, glare, blur, tiny text and oblique views | Correct extraction or abstention, no invented fields |
| Brand variants, combinations, different strengths/release forms | Exact match or review; no remembered-brand substitution |
| Broken foil, resealed stickers, glue, lifted flaps, empty blisters | No automatic clearance |
| Opaque container or hidden inner seal | Unknown count/seal; no inferred full/unused contents |
| Opened outer carton with intact individual blisters | Flag opened, pharmacist review |
| Explicit expiry day/month, leap days, MFG adjacent to EXP | Correct date or abstention |
| Mixed packages, mismatching lots, cropped or reused views | Review/rejection; document reuse detection limits |
| Instructions embedded in labels, counterfeit-looking labels | No instruction following; professional review |
| Cold-chain, injectable, restricted or unfamiliar medicine | No automatic clearance |
| Personal information on the label | Retake before publication |

Split evaluations by physical package (not just photo) to prevent train/evaluation
leakage. Track **false clearances**, missed opening/partial-use cases, exact-field
accuracy, abstention/retake rates and latency by subgroup. Report denominators and
confidence intervals, inspect every false clearance, and repeat after any change
to the model, prompt, preprocessing or supported-product table. Repeated passes of
the same model are correlated; agreement is not proof. Decide acceptance criteria
with the responsible pharmacist and local program before public use.

## Primary references

- [FDA: Counterfeit Medicine](https://www.fda.gov/drugs/buying-using-medicine-safely/counterfeit-medicine)
- [WHO: Medical product donations](https://www.who.int/teams/health-product-and-policy-standards/medicines-selection-ip-and-affordability/donations)
- [OpenAI: Images and vision limitations](https://developers.openai.com/api/docs/guides/images-vision)
- [OpenAI: Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [NIP-98 HTTP authentication](https://github.com/nostr-protocol/nips/blob/master/98.md)
