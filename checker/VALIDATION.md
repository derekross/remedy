# Validation record — 2026-12-03

## Consolidated integration

Base: `origin/main` at `adf37f09484c922af1a3f787903fba99cf5f2506`.
Branch: `feat/consolidated-open-prs`.

This integrates draft PR #11 with the current Apple UI and localization, live
camera, watermark, concise Assistant copy and upstream checker resilience fixes
from PRs #21, #22, #23 and #24. Existing PR branches were not modified.

- `npm test` passed TypeScript (including the checker), ESLint, all **91 tests in
  18 files**, and the production Vite build/SPA fallback copy. On this Windows
  runner, the same script was executed with Git Bash as npm's script shell because
  the repository script uses Unix `cp`.
- `npm run package:checker` passed, producing the Node ESM bundle with Sharp external
  and its locked production native runtime. The exact packaged server started locally
  and returned a healthy `remedy-photo-v2` response. The pull-request workflow runs
  the same package-and-health smoke test on Linux before deployment can use it.
- Chromium smoke checks rendered Home and Share without console errors. Share showed
  all five photo inputs in English and Arabic/RTL, kept analysis disabled without a
  trusted checker, and had no horizontal overflow at the tested 1000px viewport.
- The v2 port handles empty/null model replies without a 500, rejects truncated
  output, supports the upstream optional reasoning switch, and applies the
  cosmetic-wear backstop without discarding explicit or unknown tamper evidence.
  It retains exactly two provider calls per check, matching its shared budget
  reservation. The stricter v2 visible-immediate-seal requirement is unchanged.
- Type-safe English, Arabic and French locale coverage passed. The full suite
  includes the upstream reply parsing and tamper-sign regression tests.

## Inherited PR #11 assessment validation

Original base: `main` at `a3fefcbacc30479b8e147ebc94730b87dfd2f246`.
Original branch: `feat/medication-image-assessment`.

The following results came from the original PR #11 validation run; they are
retained as historical evidence, not represented as a fresh consolidated run.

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
- Integration with the then-current main branch preserved pharmacist trust, batch
  checks, reports, separate server-only configuration and authenticated calls.
  Checks covered attestation authorization ownership/URL/replay, per-account and
  IP limits, forwarded-IP spoofing, daily two-pass reservations, and provider
  output-token budgets.

## What these results do not establish

PR #11 used synthetic raster images and deterministic model-response fixtures.
The real checker, image decoder, browser frontend and Nostr signatures were used;
vision-model inference was mocked. All external relay and Blossom writes in that
browser run were intercepted locally. No live offers were published. The
consolidated run did not repeat that temporary browser harness or use a live model.

**Visual accuracy was not measured.** No live model credentials or pharmacist-
labeled medication-photo dataset were provided for this integration. These results
establish software behavior for the exercised cases, not sensitivity/specificity,
authenticity, medical safety, resistance to every adversarial image, or legal
donation eligibility. Upstream PR #24's provider observations were not independently
reproduced. Follow the evaluation plan in [README.md](README.md) before public use.
