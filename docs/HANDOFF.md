# Handoff — Geography App

Date updated: 2026-06-25
Current handoff: Geography App 3.0 GitHub/Vercel transition preparation
Authority status: `TRANSITION_PENDING`

## Transition status

The local project folder had no `.git` directory at transition entry. There
was no existing local Git history, branch, tag, or remote to preserve. A
pre-transition source snapshot was created outside the repository before
cleanup:

`/private/tmp/geo-app-pre-github-transition-20260625-1950.tar.gz`

GitHub is not authoritative yet. Vercel Git integration is not active yet.
Routine ZIP handoffs remain historical/local fallback until activation, then
become emergency-only.

## Local transition changes

- Removed generated/local artifacts from the publishable tree:
  `node_modules/`, `dist/`, `.vercel/`, old `logs/`, old `log/`,
  Playwright report/result folders, and `.DS_Store`.
- Hardened `.gitignore` for dependencies, builds, caches, local Vercel state,
  environment files, logs, handoff folders, and root ZIPs while keeping local
  geography data, flags, relief assets, scripts, docs, and licenses eligible
  for Git.
- Added GitHub Actions CI validation at `.github/workflows/ci.yml`. It runs
  install, data preparation, generated-data diff check, data validation, asset
  checks, lint, typecheck, tests, and build. It does not deploy to Vercel.
- Updated `vercel.json` for GitHub-connected static deployment. Because the
  app currently has no history router or deep route classes, the previous
  catch-all SPA rewrite was removed.
- Added `docs/DEPLOYMENT.md`, `docs/DATA_ASSET_PROVENANCE.md`, and
  `THIRD_PARTY_NOTICES.md`.
- Preserved the existing MIT `LICENSE`; no new code license was chosen.
- Selected normal Git for current required files. Largest publishable files
  are Natural Earth GeoJSON files between 10 and 20 MiB; no current file needs
  Git LFS.

## Remaining external gates

Codex stopped before external publication. Local validation, local production
preview smoke, production-dependency audit, and local Git initialization have
been completed or are being completed as part of this transition checkpoint.

Codex must not create or connect a GitHub remote until the user
identifies/verifies the exact GitHub owner/repository.

Remaining gates:

1. verify/create/connect the exact approved GitHub repository;
2. push `main` without force;
3. verify local/remote SHAs;
4. clean-clone validation from the GitHub repository;
5. branch protection after CI succeeds;
6. GitHub-connected Vercel import;
7. preview smoke test from exact GitHub commit;
8. protected merge to `main`;
9. production smoke test from GitHub `main`;
10. activation documentation commit.

## Latest transition validation

Verified after cleanup/documentation/CI changes:

- `npm ci` — passed initially, but produced a damaged `node_modules` tree from
  the local cache.
- `npm install --prefer-online --cache /private/tmp/geo-app-npm-cache` —
  repaired the install; it reported one low-severity audit finding.
- `npm run prepare:data` — passed.
- `npm run validate:data` — passed with documented warnings only.
- `npm run check:assets` — passed before and after build.
- `npm run lint` — passed after repair.
- `npm run typecheck` — passed after repair.
- `npm test` — passed after repair, 104 tests.
- `npm run build` — passed after repair with known large-chunk warning.
- `npm run test:e2e` — passed after repair, 15/15.
- `npm run preview -- --host 127.0.0.1` — passed in local production preview.
  Root HTML, built JS/CSS, and the local relief raster loaded with expected
  first-party content types.
- `npm audit --omit=dev --audit-level=moderate` — passed, 0 production
  vulnerabilities at moderate threshold.

Post-build audit found no token-shaped secrets, no personal `/Users`/`/home`
paths, and no Git LFS pointer text in `dist`. The only `file://` occurrence in
`dist` is a generic MapLibre origin string, not a local machine path.

## Stabilized implementation baseline carried into transition

- Removed the visible success sentence from correct-answer feedback in the
  bottom action dock. Correct answers still keep map highlight/animation and a
  visually hidden `aria-live` success announcement.
- Added a documented `shouldConfirmExit` policy:
  - untimed pristine sessions exit directly to setup;
  - selected answers, submitted/pending validation, feedback, next-question
    delay, auto-advance delay, committed answers, or an active Time Attack
    timer require confirmation.
- Changed confirmed explicit exit to discard the incomplete active run without
  writing completed-session summaries, even when committed answers exist.
- Hardened exit cleanup so confirmed exit cancels validation, next-question,
  and auto-advance timers; clears transient text/validation/map state; preserves
  the latest setup draft; and returns focus to setup.
- Hardened the exit dialog accessibility: initial focus moves to “Keep
  playing”, Tab/Shift+Tab are contained, Escape cancels, cancel restores focus
  to Exit, and confirmed exit restores focus to setup.
- Removed visual-choice answer leakage by giving flag option buttons neutral
  accessible names such as “Flag option 1 of 4”; flag images remain decorative.
- Replaced the crop-only relief preprocessing with an offline Web Mercator
  reprojection/resampling pipeline. The browser still displays one static local
  MapLibre image source and performs no runtime reprojection or elevation work.
- Regenerated `public/assets/cartography/relief-pilot.png` as a 1,800 × 1,800
  Web Mercator PNG.
- Extended `npm run check:assets` to verify relief projection metadata, square
  dimensions, and SHA-256 parity.
- Stabilized the reviewed E2E race by diagnosing the prior marker failure as a
  tiny-island near-miss in the test precondition, then adding an E2E-only seed
  seam and using state-appropriate feedback assertions.
- Updated unit/E2E tests and documentation for the corrected behavior.

## Stabilized baseline scope boundaries

- During the E1 baseline, no deployment occurred and GitHub/Vercel were not
  activated. The current transition may initialize local Git, but must not push
  or connect a remote before the remaining external gates.
- No backend, accounts, analytics, secrets, paid service, external map service,
  hosted tile dependency, runtime Wikipedia fetch/scrape, external flag API,
  flag CDN, or emoji flags were added.
- No raw source rasters, DEMs, GeoTIFFs, source ZIPs, or elevation grids were
  committed.
- No runtime elevation/bathymetry calculation, app-computed hillshade, or
  runtime reprojection was added. The browser only displays the static
  optimized PNG.
- No gameplay mode, pool count, playable dataset, flag source, or flag mapping
  policy changed.
- Modes 1, 4, and 10 remain the only enabled modes; modes 2–3, 5–9, and 11–12
  remain gated.

## Source and runtime asset notes

- Source: Natural Earth 1:10m Natural Earth I with Shaded Relief and Water,
  medium size, source sidecar version 2.0.0.
- Source URL:
  `https://naturalearth.s3.amazonaws.com/10m_raster/NE1_LR_LC_SR_W.zip`.
- Source ZIP SHA-256:
  `8e30c15d49bc73223a36eaeffc07fd49998e658e373a5498f276f5d26bfd1d0a`.
- Source TIFF dimensions: 16,200 × 8,100.
- Source CRS/transform inspected from sidecars:
  - `.prj`: WGS84 geographic;
  - `.tfw`: 0.02222222222222° X pixel size, -0.02222222222222° Y pixel size,
    zero rotation, global placement.
- Preprocessing: convert source TIFF to a temporary PNG outside the repository,
  resample each output pixel through the nonlinear Web Mercator Y transform,
  and export PNG with zlib level 9 plus adaptive row filters.
- Runtime output: `public/assets/cartography/relief-pilot.png`.
- Runtime dimensions: 1,800 × 1,800.
- Runtime file size: 4,919,478 bytes.
- Runtime SHA-256:
  `e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094`.

## Validation status

Historical raw command output and exit statuses were recorded in
`logs/test-output-latest.txt` and in the Prompt E1 review packet before
transition cleanup. New GitHub-transition validation must be rerun after clean
install and recorded in the final transition report/docs.

Commands run for this batch:

- `npm run generate:relief -- --source /tmp/geo-relief-source-ne1/extracted/NE1_LR_LC_SR_W.tif` — passed.
- `npm run prepare:data` — passed.
- `npm run validate:data` — passed with documented warnings only.
- `npm run check:assets` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed.
- `npm run lint` — passed.
- `npm run build` — passed with the known MapLibre chunk-size warning.
- Targeted Playwright repeat: overlay/exit test, 10/10 passed.
- Targeted Playwright repeat: Time Attack expiry test, 10/10 passed.
- Full `npm run test:e2e` — passed three consecutive executions, 15/15 each.

## Manual smoke notes

Manual/local smoke evidence is included in the Prompt E1 packet. The verified
areas include compact desktop/mobile overlays, no visible correct dock message,
wrong-answer anchored distance, exit confirmation/focus behavior, visual-choice
neutral accessible names, relief enabled and flat fallback, click safety, and
absence of external map/relief requests.

## Known risks and follow-ups

- The underlay is a pre-rendered Natural Earth visual raster, not an
  interactive elevation model, not app-computed hillshade, and not
  high-resolution scientific bathymetry.
- A raster tile pyramid is still deferred; one global image source is adequate
  for the current zoom model unless review finds otherwise.
- The build still has known large chunks because MapLibre and local data remain
  in the client bundle.
- The processed GeoJSON remains a performance watch item at approximately
  11.35 MB uncompressed.
- Prompt F remains blocked pending ChatGPT review of the Prompt E1 packet.

## Next instructions

Codex should finish local transition validation and commits, then stop for the
external GitHub owner/repository gate. Do not declare GitHub authoritative
until the push, SHA verification, clean clone, GitHub-connected Vercel preview,
and GitHub-connected Vercel production checks all pass.
