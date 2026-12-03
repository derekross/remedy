# Validation record — 2026-12-03

Base: `main` at `a3fefcbacc30479b8e147ebc94730b87dfd2f246`.
Branch: `feat/medication-image-assessment`.

- `npm test`: passed TypeScript (including the checker), ESLint, all 35 existing
  tests in 10 files, and the production Vite build.
- Targeted temporary validation harness: **98 checks passed**. This included 89
  policy, raster-input, HTTP and signature checks plus browser integration/layout
  checks. An additional two-start check confirmed that a blank `CHECKER_NSEC`
  correctly creates/reuses the same persisted checker identity.
- Chromium/Playwright: inspected 360px, 768px and 1280px layouts with no horizontal
  overflow. Confirmed consent, four-photo preparation, real NIP-98 authentication,
  successful screening, declaration changes invalidating results, partial-use
  withholding, cancellation suppressing a late result, and signed publication.
  No uncaught browser errors occurred.
- Backend negative cases: broken/hidden seals, opening evidence, partial/used
  quantities, missing fields, mixed packages, unreadable labels, wrong strength/form
  pairs, brand fallback attempts, unsupported/combination/modified-release products,
  privacy concerns, ambiguous/impossible/expired dates, reviewer disagreement,
  malformed/refused/truncated/upstream-failure responses, corrupt/duplicate/tiny
  images and remote image URLs.
- Trust checks: unsigned/replayed requests, disallowed origins, missing consent,
  changed strength/photo/title, duplicate ingredient/review tags, arbitrary image
  URLs, added content, expired check state, exact signature binding, idempotent
  attestation retries, and prevention of reuse for a different listing.
- Integration with the updated main branch preserves pharmacist trust, batch checks,
  reports, separate server-only configuration, and authenticated calls to both POST
  endpoints. Added checks cover attestation authorization ownership/URL/replay,
  per-account and IP limits, forwarded-IP spoofing, daily two-pass reservations,
  and the provider output-token budget. Fixed five-link navigation overflow at 360px.

## What these results do not establish

Images were synthetic rasters and model responses were deterministic fixtures.
The real checker, image decoder, browser frontend and Nostr signatures were used;
vision-model inference was mocked. All external relay and Blossom writes in the
browser run were intercepted locally. No live offers were published.

**Visual accuracy was not measured.** No live model credentials or pharmacist-
labeled medication-photo dataset were provided. These results establish software
behavior for the exercised cases, not sensitivity/specificity, authenticity,
medical safety, resistance to every adversarial image, or legal donation eligibility.
Follow the evaluation plan in [README.md](README.md) before public use.
