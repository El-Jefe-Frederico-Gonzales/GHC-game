# Changelog — Geography App

## 2026-07-01 — GitHub/Vercel transition activation documentation

- Recorded the transition from local-first ZIP handoffs to GitHub `main` as
  the source of truth for `El-Jefe-Frederico-Gonzales/GHC-game`.
- Recorded public GitHub repository visibility, active branch protection,
  GitHub Actions CI success, and clean GitHub clone validation success.
- Recorded active Vercel Git integration for
  `el-jefe-frederico-gonzales-projects/ghc-game`
  (`prj_pNJrOnZ55DYYnSxLkSBHNg30PaTx`) with Vite, root `.`, build command
  `npm run build`, output `dist`, production branch `main`, no environment
  variables, and Git LFS disabled.
- Recorded preview PR #1 verification:
  `dpl_6VSa5z1JmjfUZhHBJinGo5x6TnzF`, SHA
  `9324cbeb0698b2586c74d48edc066df2954c0407`, target preview, Ready.
- Recorded the first GitHub-connected production verification after PR #1:
  `dpl_4LNyvxG15jeaFFUDqJeuqC15tyxm`, SHA
  `39dd7cb8ab22f80976ad94aa927847fa9f7f8426`, target production, Ready.
- Documented that local VS Code development remains supported, while routine
  ZIP handoffs are retired and emergency fallback only.

## 2026-06-25 — Geography App 3.0 GitHub/Vercel transition preparation

- Began the approved transition from local-first ZIP handoffs to GitHub as
  source of truth with GitHub-connected Vercel deployment.
- Inspected the repository and confirmed there was no existing `.git`
  directory, remote, branch, tag, or Git history in the local project folder.
- Created a pre-transition source snapshot outside the repository at
  `/private/tmp/geo-app-pre-github-transition-20260625-1950.tar.gz`.
- Removed generated/local artifacts from the publishable tree, including
  `node_modules/`, `dist/`, `.vercel/`, old local logs/handoff folders,
  Playwright reports/results, and `.DS_Store`.
- Hardened `.gitignore` for dependency/build/cache/log/environment/local
  handoff artifacts without excluding required geography data, local flags,
  relief assets, docs, scripts, or licenses.
- Added GitHub Actions CI validation at `.github/workflows/ci.yml`; the
  workflow validates data, assets, lint, typecheck, tests, and build but does
  not deploy to Vercel.
- Updated Vercel configuration for GitHub-connected static Vite deployment and
  removed the old catch-all SPA rewrite because the app currently has no
  history router or deep route classes.
- Added deployment, provenance, and third-party notice documentation.
- Preserved the existing MIT application code license and selected normal Git
  for current assets; no current file requires Git LFS.
- Local data validation, asset checks, lint, typecheck, unit/integration tests,
  build, and E2E passed after repairing a damaged `node_modules` install.
- Local production preview smoke passed: root HTML, built JS/CSS, and the local
  relief raster loaded from the static build.
- Production-dependency audit passed with 0 vulnerabilities at the moderate
  threshold.
- Local Git was initialized on `main` for the publishable baseline.
- Status remains `TRANSITION_PENDING` until GitHub push, SHA verification,
  clean-clone validation, and GitHub-connected Vercel preview and production
  smoke tests pass.

## 2026-06-25 — Prompt E1 — Gameplay, exit, accessibility and relief projection blocker remediation

- Removed visible correct-answer success text from the bottom action dock while
  preserving visually hidden accessible success feedback and map highlight
  behavior.
- Implemented the reviewed exit-confirmation policy: pristine untimed sessions
  exit directly; sessions with selections, pending validation, feedback,
  delayed transitions, committed answers, or active Time Attack timers ask for
  confirmation.
- Confirmed explicit exit now discards the incomplete active run and writes no
  completed-session summary, including after committed answers.
- Hardened exit cleanup for validation, next-question, and auto-advance timers,
  transient map/text/validation state, setup-draft preservation, and dialog
  focus trapping/restoration.
- Removed visual-choice answer leakage by using neutral accessible button names
  such as “Flag option 1 of 4”; flag images remain decorative.
- Replaced the crop-only relief output with a deterministic offline Web
  Mercator/EPSG:3857 resampling pipeline from the local Natural Earth raster
  sidecars.
- Regenerated `public/assets/cartography/relief-pilot.png` as a 1,800 × 1,800
  PNG, 4,919,478 bytes, SHA-256
  `e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094`.
- Extended asset checks to validate relief projection metadata, square output
  dimensions, and SHA-256 parity.
- Stabilized the reviewed Playwright flakes with an E2E-only deterministic
  seed seam and state-appropriate feedback assertions. Targeted overlay/exit
  and Time Attack tests each passed 10 repeated executions; the full E2E suite
  passed three consecutive executions.
- No deployment occurred. GitHub and Vercel were not activated.

## 2026-06-25 — Natural Earth pre-rendered relief wording corrections

- Clarified that the runtime relief PNG is derived offline from Natural
  Earth's pre-rendered shaded-relief product, itself based on real
  elevation-derived cartographic data.
- Clarified that the app does not compute hillshade from DEM data and the
  browser only displays a static optimized raster through MapLibre.
- Clarified that ocean/depth wording refers to Natural Earth's cartographic
  ocean-bottom visual relief, not high-resolution scientific bathymetry.
- No runtime behavior, source raster, MapLibre layer ordering, gameplay logic,
  click handling, fallback behavior, or performance budget changed.
- No deployment occurred. GitHub and Vercel were not activated.

## 2026-06-25 — Natural Earth pre-rendered land/ocean relief underlay pilot

- Added an optional local MapLibre relief raster underlay below gameplay
  layers with land relief and Natural Earth cartographic ocean-bottom visual
  relief.
- Added `scripts/generate-relief-pilot.ts` and `npm run generate:relief` to
  generate `public/assets/cartography/relief-pilot.png` from Natural Earth
  1:10m Natural Earth I with Shaded Relief and Water
  (`NE1_LR_LC_SR_W`; later Prompt E1 sidecar inspection recorded version
  2.0.0).
- Replaced the earlier procedural/vector-derived placeholder with a runtime
  raster derived offline from Natural Earth's pre-rendered shaded-relief
  product.
- Superseded by Prompt E1: the runtime relief output is now a square
  Web Mercator raster, 1,800 × 1,800 PNG, 4,919,478 bytes.
- Kept raw source ZIPs, GeoTIFFs, DEMs, and elevation grids out of the repo.
- Added `src/config/cartography.ts` for the relief feature gate, local asset
  path, Web Mercator image coordinates, opacity, mobile/reduced-data behavior,
  and budgets.
- Confirmed the app performs no runtime elevation/bathymetry calculation,
  runtime reprojection, app-computed hillshade, or remote map/tile fetch.
- Kept relief out of map click/query layers; gameplay still queries only
  small-place hit targets and country fill.
- Added flat-map fallback through `window.__GEOGRAPHY_APP_CARTOGRAPHY__`.
- Extended `npm run check:assets` to report and budget the relief pilot asset.
- Added unit and E2E coverage for local asset safety/budget, fallback,
  mobile opacity, click-layer safety, and correct-answer click behavior with
  relief enabled/disabled.
- Updated cartography asset provenance, architecture, decision, review,
  handoff, next-step, and README documentation.
- No deployment occurred. GitHub and Vercel were not activated.

## 2026-06-25 — Minor compact UI documentation and focus corrections

- Documented that wrong-answer distance labels are anchored to the clicked
  WGS84 coordinate stored in game state/result data, not to a projected screen
  coordinate.
- Documented that MapLibre reprojects the clicked marker/label during pan and
  zoom, while the connector is a GeoJSON line from clicked coordinate to
  `AnswerResult.nearestPoint`.
- Clarified the current distance method: gameplay-grade geodesic distance from
  the clicked point to the nearest simplified target geometry ring-segment
  candidate, with approximation limits from Natural Earth simplification and
  the lon/lat nearest-segment method.
- Added a small exit-dialog accessibility correction: focus moves to “Keep
  playing” when the dialog opens, Escape cancels, and cancelling restores focus
  to Exit.
- Documented that confirmed exit cancels pending validation/advance callbacks
  and clears transient validation/map state before returning to setup.
- No deployment occurred. GitHub and Vercel were not activated.

## 2026-06-25 — Compact UI feedback alignment batch

- Kept the existing compact floating gameplay UI: top session HUD, separate
  question cue, and small bottom action dock with no permanent map-space
  reservation.
- Confirmed correct feedback remains generic and no standalone visible
  “Correct answer” panel is rendered in the action dock.
- Reinforced the pre-validation answer-disclosure boundary with E2E coverage:
  hover and selected-but-unvalidated map states do not reveal hovered or
  clicked entity names.
- Changed the default wrong-answer map feedback policy so a validated wrong map
  answer shows the rounded distance beside the clicked coordinate, the dashed
  connector, and the correct-target marker/label.
- Preserved the `showCorrectAfterMistake` policy seam so tests or future
  reviewed settings can suppress the correct target and distance overlay.
- Added visually hidden live feedback detail so the anchored distance result is
  announced accessibly without enlarging the visible action dock.
- Kept the existing exit-current-game control and setup-preservation behavior.
- No deployment occurred. GitHub and Vercel were not activated.

## 2026-06-25 — Explicit-exit setup and summary blocker correction

- Fixed the remaining explicit-exit blocker from the shared game-engine
  representative-mode rollout.
- App state now keeps the latest setup draft in React state, initialized from
  versioned setup preferences at startup.
- Starting a session now saves the draft to localStorage and updates the
  in-memory draft, so returning to setup after explicit exit, restart,
  configure, or completed-session configuration receives the latest selected
  values rather than the startup-time draft.
- Superseded by Prompt E1: explicit exit now discards the incomplete active run
  and writes no completed-session summary, including after committed answers.
- Added unit and E2E regression coverage for zero-answer exits, one-answer
  scored exits, pending-validation exits, and setup-draft preservation.
- Modes 1, 4, and 10 remain the only enabled modes; modes 2–3, 5–9, and 11–12
  remain gated.
- No deployment occurred. GitHub was not used.

## 2026-06-25 — Shared game-engine BLOCK review corrections

- Fixed Fixed/Progressive setup validation to use mode-specific eligible
  question counts instead of raw playable pool size.
- Updated setup UI to display the eligible count for the selected mode, pool,
  Antarctica preference, and data capability.
- Implemented Progressive as ordered easy → medium → hard quotas with
  deterministic tier shuffling and no repeats; invalid tier capacity now blocks
  session start.
- Moved Time Attack submit-versus-expiry adjudication into the shared session
  state machine. Submission timestamps captured at validation time decide
  whether an answer commits or the session expires.
- Added explicit `explicit-exit` completion behavior for active/partially
  answered sessions without counting unanswered questions wrong.
- Removed the active mistake-limit control from the rollout; termination now
  comes only from the six canonical session policies.
- Added score visibility to effective session config as a display-only field.
- Hardened visual-choice answers to commit only when the selected option ID
  belongs to the current question.
- Extended mode registry contracts with answer target, required capabilities,
  candidate policy, distance policy, text policy, distractor policy, and prompt
  icon policy.
- Made prompt icons renderer-driven so future gated map modes do not inherit
  entity flags through a generic map-selection branch.
- Updated map feedback to use `AnswerResult.nearestPoint` for wrong-answer
  reveal connector/correct-marker endpoints.
- Updated text validation so preferred/canonical labels are accepted and
  tolerant fuzzy matching returns ambiguous when multiple stable candidates are
  within threshold.
- Added regression tests for the BLOCK-review issues. Modes 1, 4, and 10 remain
  the only enabled modes; modes 2–3, 5–9, and 11–12 remain gated.
- No deployment occurred. GitHub was not used.

## 2026-06-24 — Shared game-engine architecture and representative modes

- Added a declarative 12-mode `GameModeDefinition` registry with stable
  semantic IDs and preserved numeric ordinals.
- Enabled only the first representative rollout modes:
  - mode 1: entity name → map selection;
  - mode 4: entity name → capital text answer;
  - mode 10: entity name → local SVG flag choice.
- Kept modes 2–3, 5–9, and 11–12 unavailable behind explicit capability gates.
- Added shared immutable question planning, three answer-engine contracts
  (map selection, text input, visual choice), one shared answer result, six
  canonical session policies, and deterministic seeded planning/distractor
  logic.
- Changed scoring to `correct-count-v1`: committed correct answers add 1 point;
  committed wrong answers add 0.
- Added strict/tolerant capital text validation using audited aliases, Unicode
  normalization, punctuation/apostrophe/hyphen normalization, and restricted
  unique fuzzy matching.
- Added deterministic four-option local SVG flag choices with unique flag
  equivalence keys.
- Replaced active-session reload resume with versioned setup-preference and
  completed-summary storage adapters. Reloading an active question now
  abandons that question without counting it wrong.
- Improved map-answer distance measurement to use the clicked WGS84 point and
  nearest correct polygon/MultiPolygon boundary, while preserving raw metres.
- Kept wrong-answer correct-target reveal disabled by default. When the
  existing test/config seam enables reveal, the map shows a correct marker,
  anchored label, dashed connector, and distance.
- Updated unit/integration and Playwright coverage for registry invariants,
  policies, map/text/visual modes, deterministic cycles, storage adapters,
  scoring, and representative E2E flows.
- No deployment occurred. GitHub was not used. Vercel settings, map resolution,
  flag source, flag mapping policy, playable dataset, and pool counts were not
  changed.

## 2026-06-24 — Canonical capital identity blocker correction

- Added reviewed frozen capital identity registry:
  `src/data/canonical/capital-id-registry.json`.
- Replaced generated capital-place and capital-assignment IDs based on
  `legacyRuntimeId + capitalName` with opaque app-owned IDs.
- Updated the canonical generator so selected Natural Earth Populated Places
  capital rows must have reviewed registry mappings; missing mappings fail
  instead of minting new persistent IDs.
- Added generated identity metadata for capital places/assignments:
  reviewed identity status, source-feature binding keys, shared-place policy,
  and identity notes.
- Added shared capital-place support and validation. Shared capital places are
  allowed only with explicit policy, and single-answer `capital_to_country`
  excludes them until future multi-answer/disambiguated prompts exist.
- Extended previous-error migration coverage for renamed capital places, merged
  duplicate places, split places requiring review, retired assignments, changed
  assignment targets, unknown records, and ambiguous legacy records.
- Updated reports to include capital-place ID stability, capital-assignment ID
  stability, shared capital-place cases, capital migration fixture coverage,
  and unresolved capital identity warnings/errors.
- G2, G6, and G13 pass. No deployment occurred. GitHub was not used. Runtime
  gameplay UI, Vercel settings, map resolution, flag source, flag mapping
  policy, playable dataset, and pool counts were not changed.

## 2026-06-24 — Canonical capital-data blocker correction

- Added Natural Earth Populated Places 1:10m v5.1.1 as the documented local
  capital-place source.
- Added the pinned local source file:
  `src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson`.
- Populated canonical capital places and assignments with app-owned IDs,
  coordinates, English/French labels, aliases, roles, temporal status, and
  prompt policies.
- Updated capital mode eligibility so `place_this_capital` and
  `capital_to_country` use capital-place subjects, while `country_to_capital`
  uses entity subjects.
- Excluded ambiguous multiple-current-capital entities from single-answer
  `country_to_capital` instead of resolving by row order.
- Added capital validation and a geometry-binding fixture proving one canonical
  entity can map to multiple geometry features.
- Fixed G13 wording so it fails only for unresolved blockers or structural
  errors, not because report generation failed.
- G6, G7, and G13 now pass. All canonical gates G0-G15 pass after validation.
- No deployment occurred. GitHub was not used. Runtime gameplay UI, Vercel
  settings, map resolution, flag source, flag mapping policy, and pool counts
  were not changed.

## 2026-06-24 — Canonical-data foundation

- Added a generated canonical data foundation with application-owned stable
  IDs, source geometry references, entity-to-geometry bindings,
  representative points, region assignments, explicit flag asset bindings,
  per-mode capability/eligibility records, mode-specific difficulty profiles,
  deterministic progression plans, and storage migration policy.
- Integrated `scripts/prepare-canonical-data.ts` into `npm run prepare:data`.
- Extended `npm run validate:data` to validate the canonical foundation and
  write machine/human coverage reports under `logs/canonical-foundation/`.
- Added storage migration helpers for one-to-one redirects, merges,
  retirements, split-review cases, stale modes, stale subjects,
  unambiguous/ambiguous legacy display-name keys, and invalid records.
- Added unit coverage for canonical schema expectations and migration behavior.
- Documented that full mode/settings implementation is blocked by
  `capital-source-missing`; no local capital source exists yet, so capital
  places/assignments and capital modes are intentionally excluded rather than
  guessed.
- No deployment occurred. GitHub was not used. Runtime gameplay UI, Vercel
  settings, map resolution, flag source, flag mapping policy, and pool counts
  were not changed.

## 2026-06-24 — Frozen batch-1 gameplay UX

- Replaced the fixed bottom bar with floating gameplay overlays: top session
  HUD, separate question cue, and compact bottom action dock.
- Added authoritative UI phase handling for pre-selection,
  selected-but-unvalidated, validating, correct, wrong, and next-question
  states.
- Preserved the full map viewport by removing the permanent gameplay header and
  footer layout reservation.
- Made committed validation the answer-disclosure boundary: before validation,
  selected entity names and answer-derived names are not rendered or announced.
- Changed correct feedback to generic “Correct” and removed standalone
  “Correct answer” disclosure from default wrong feedback.
- Kept wrong-answer distance feedback geographically anchored beside the exact
  clicked coordinate.
- Added a default-off `showCorrectAfterMistake` policy seam that can reveal one
  correct-target marker/label in tests or future reviewed configuration.
- Added guarded Exit behavior: pristine sessions exit immediately; active runs
  show a confirmation dialog and do not commit unvalidated or pending results.
- Added/updated tests for dock states, double validation, disclosure leakage,
  distance anchoring, reveal policy off/on, exit behavior, wrapping, local
  persistence, session endings, and desktop/mobile overlay layout.
- No deployment occurred. GitHub was not used. Dataset, pools, flags, scoring,
  timers, persistence, and Vercel settings were not changed.

## 2026-06-24 — Prompt 007 — Vercel preview deployment update

- Deployed the current locally validated Geography App build to Vercel preview
  using pinned CLI `54.15.1` and explicit `--target=preview`.
- Preview deployment:
  `https://geography-h018pdgyx-el-jefe-frederico-gonzales-projects.vercel.app`
- Deployment ID: `dpl_F7PBD2VGB4faBYbyr6KbmeTshM4r`.
- Vercel inspect confirmed the deployment target is `preview` and status is
  Ready.
- Verified protected preview routes with `vercel curl`: `/` and
  `/play/countries` return SPA HTML with revalidation/security headers.
- Verified local GeoJSON and hashed JavaScript assets return 200 with immutable
  caching and expected MIME types.
- Local validation before deployment passed: data validation, typecheck, 62
  Vitest tests, lint, build, 7 Playwright E2E tests, and production-only
  moderate npm audit.
- Vercel build passed with the known MapLibre chunk-size warning. The remote
  `npm ci` build log reported one low-severity all-dependency audit item; the
  local required `npm audit --omit=dev --audit-level=moderate` found 0
  vulnerabilities.
- Production was not deployed or modified. GitHub was not used.

## 2026-06-24 — Prompt 007 minor correction — SVG diagnostic regression coverage

- Confirmed the imported SVG `url(...)` safety diagnostic reports the affected
  asset path correctly.
- Added regression coverage for unsafe non-fragment `url(...)` references so
  the `unsafe-flag-svg-external-reference` message includes the flag asset path
  and unsafe reference.
- Preserved internal fragment references such as `url(#stripe)`.
- No deployment, GitHub action, Vercel settings change, flag source change,
  flag mapping policy change, playable dataset change, pool-count change, map
  resolution change, dependency change, or product behavior change occurred.
- Focused validator test, data validation, asset check, typecheck, full Vitest,
  lint, build, Playwright E2E, and production-only moderate npm audit passed
  locally.

## 2026-06-24 — Prompt 005B-B minor review corrections — Flag validation hardening

### Code and validation changes

- Moved the runtime public-asset URL helper from `src/data/flags/resolveFlag.ts`
  to `src/lib/assets/publicAssetUrl.ts`.
- Updated the prompt HUD so it imports only the lightweight asset URL helper,
  avoiding a runtime dependency on flag override/mapping JSON just to render an
  image URL.
- Kept `resolveFlag.ts` focused on entity-to-flag mapping and data-preparation
  support.
- Extended geography data validation to compare every imported flag SVG's
  current SHA-256 hash with `flag-source-manifest.json`.
- Extended geography data validation to reject unsafe or externally dependent
  imported SVG constructs including scripts, foreignObject, event handlers,
  javascript/data references, external href/url references, remote image
  references, and CSS imports, while allowing SVG namespace declarations and
  internal `#...` references.
- Added unit coverage for checksum mismatch, unsafe SVG content, and allowed
  internal SVG references.

### Scope boundaries

- No deployment occurred.
- No GitHub action occurred.
- No Vercel settings, playable dataset, flag source, flag mapping policy, pool
  counts, map resolution, dependency, or product behavior changed.
- This was a minor ChatGPT review correction; if validation passes, no
  correction-only ChatGPT review cycle is required.

### Validation status

- Data preparation, data validation, post-build asset check, typecheck, 61
  Vitest tests, lint, build, 7 Playwright E2E tests, and production-only
  moderate npm audit all passed locally.
- Build still reports the known MapLibre chunk-size warning.

## 2026-06-24 — Prompt 005B-B — Local real flags, mapping, validation, and asset checks

### Flag/source changes

- Imported selected 4x3 SVG assets from `flag-icons@7.5.0` into
  `public/assets/flags/4x3/`.
- Added source/license documentation and retained the MIT license notice under
  `docs/data/`.
- Added durable flag mapping files under `src/data/flags/`.
- Generated metadata now maps 239 entities to real local flags and 19 entities
  to documented category fallback icons.
- Added explicit mapping rationale and neutrality notes for disputed/special
  entity symbols where relevant.

### UI and data changes

- Updated the current prompt HUD to display a local flag/fallback icon beside
  the searched entity name.
- Kept flag images decorative for accessibility while preserving visible prompt
  text.
- Added image-error fallback from a real flag to the documented category icon.
- Preserved the existing 1:10m Natural Earth Admin-0 dataset, playable pools,
  game flow, persistence, map wrapping, and static Vite model.

### Validation and tests

- Extended `npm run validate:data` for flag source manifest, local SVG paths,
  mapping rationale, fallback reasons, no emoji flags, no external flag URLs or
  APIs, no bulk SVG imports into JavaScript, and flag documentation.
- Added `npm run check:assets` to report GeoJSON size, flag SVG size, largest
  SVG, mapped/fallback counts, and build JavaScript asset summaries.
- Added unit/integration/E2E coverage for flag resolution, generated flag
  metadata, local prompt flag rendering, local-only flag requests, and existing
  gameplay compatibility.

### Scope boundaries

- No deployment occurred.
- No GitHub action occurred.
- No Vercel settings, backend, accounts, analytics, secrets, paid services,
  external map service, runtime Wikipedia fetch/scrape, external flag API, flag
  CDN, or emoji flags were added.
- Oceans, lakes, rivers, relief, advanced labels, and broader cartographic
  styling remain deferred.

## 2026-06-24 — Prompt 005B-A — Data pools, territories, local icons, and 1:10m map detail

### Data/model changes

- Switched the active local Natural Earth Admin-0 source from 1:110m to 1:10m,
  version 5.1.1.
- Expanded generated coverage from 177 to 258 rendered Admin-0 features.
- Added explicit entity categories: `country`, `dependency`, `territory`,
  `disputed`, and `special`.
- Added three setup pool choices:
  - Countries: 194 entities.
  - Countries + dependencies: 237 entities.
  - All: 258 entities.
- Added metadata-driven fallback owner/parent fields for disabled clicked
  entities in narrower pools.
- Added Antarctica as visible, clickable, category `special`, and playable only
  in All.
- Added local category fallback SVG icons and generated `flagPath`/`iconPath`
  metadata for every playable entity.

### Gameplay/map compatibility

- Added pool selection to setup and game config.
- Updated click resolution so disabled entities resolve through generic
  metadata fallbacks when available.
- Updated localStorage persistence to schema v2 and stopped persisting completed
  games as resumable active state.
- Expanded the local representative-point hit layer to every playable entity and
  added a bounded nearest-point fallback for small-island clickability.

### Validation and tests

- Expanded validation for category/pool rules, fallback references, Antarctica
  policy, local icon paths, no emoji flags, no external icon URLs/APIs, no
  runtime Wikipedia dependency, generated-file metadata, and 1:10m source
  checksum.
- Updated unit/integration/E2E tests for pools, fallback resolution,
  persistence schema compatibility, local icons, Antarctica metadata/geometry,
  representative-point targets, and existing gameplay flow.

### Scope boundaries

- No deployment occurred.
- No GitHub action occurred.
- No backend, accounts, analytics, secrets, paid services, external map service,
  runtime Wikipedia fetch/scrape, external flag API, or emoji flags were added.
- Oceans, lakes, rivers, relief/raster terrain, advanced labels, and real
  per-entity flag assets remain deferred.

## 2026-06-24 — Prompt 5A — Gameplay, HUD, persistence, and feedback polish

### Gameplay and state

- Randomized the question order for each new game while keeping the generated
  order stable during the session and after a valid local reload/restore.
- Added versioned localStorage persistence for compatible in-progress games,
  including game mode/settings, selected round order, score, streak, errors,
  best streak, selection/feedback phase, and timer timestamps.
- Added safe discard behavior for invalid, stale, or incompatible saved game
  states.
- Added a global elapsed timer for every game mode and total-time display in
  the end-of-game summary.

### HUD and map feedback

- Moved question, score, streak, and errors into compact top-right stat cards.
- Added a small top-left elapsed timer card.
- Slimmed the bottom game bar so it focuses on the current target, feedback,
  primary controls, and automation toggles.
- Moved the selected-country display out of the bottom banner before
  validation; it now appears as a small label attached to the clicked point.
- Tuned the clicked-point marker to be smaller and less visually dominant.
- Made wrong-answer selection feedback redder and added dashed connector plus
  automatic viewport fitting between the clicked point and correct entity.

### Tests and validation

- Added/updated unit tests for randomized order stability, elapsed/completed
  timers, best streak, persistence/restore, and invalid saved-state discard.
- Expanded Playwright coverage for selected-point labels, persistence after
  reload, invalid saved-state discard, elapsed timer, wrong-answer connector
  state, and the existing manual/automatic/game-over/wrap flows.
- Data preparation, data validation, typecheck, 45 Vitest tests, lint, build,
  six Playwright tests, and production-only npm audit passed locally.

### Scope boundaries

- No deployment occurred.
- No GitHub action occurred.
- No playable-country dataset or resolution change occurred.
- Richer datasets, flags, oceans, lakes, rivers, relief, and broader
  cartographic detail remain deferred to Prompt 5B after ChatGPT review.

## 2026-06-24 — Iteration 004.1 — Vercel preview deployment

- Verified local Vercel CLI `54.15.1`, authenticated identity, and the linked
  `geography-app` project.
- Deployed the corrected local build with explicit `--target=preview`.
- Confirmed preview deployment `dpl_4rbwsUwVYjeKPpajUM6seiAPYwZi` is Ready and
  targets preview, not production.
- Verified root and SPA deep-link responses, security/cache headers, local
  GeoJSON MIME/caching, hashed assets, clean build logs, and byte identity
  between hosted assets and the validated local build.
- Kept Vercel deployment protection enabled. An unauthenticated hosted browser
  reached the expected Vercel login page; local Playwright remains the runtime
  gameplay proof.
- Production was not deployed or modified. GitHub was not used.

## 2026-06-24 — Iteration 004.1 — ChatGPT review corrections

- Recorded ChatGPT's verdict: approve with minor corrections and no critical
  issues.
- Added focused regression coverage proving that wrong-country feedback names
  the selected country and still displays the correct answer.
- Added answer/state coverage proving that a wrong `clickedCountryId` remains
  attached to the evaluated and stored wrong answer.
- Replaced the historical mixed test log with current-only Iteration 004.1
  validation evidence.
- Kept Natural Earth 1:110m pinned. A true 1:50m or 1:10m migration remains a
  separate material iteration requiring ChatGPT review.
- No product behavior, dependency, architecture, deployment, map data, or
  GitHub workflow changed.

## 2026-06-24 — Iteration 004 — Gameplay configuration and explicit validation flow

### Gameplay and UI

- Replaced the top-left game panel with a responsive bottom game bar.
- Added a pre-game setup for 10/20/30/50/100/all, timed sessions, sudden death,
  optional mistake limits, auto-submit, and auto-advance. Defaults are all
  playable entities and both automation settings off.
- Changed map clicks to selection-only by default. Validate/Enter submits;
  Next/Enter advances after feedback.
- Kept the exact click marker visible, named the selected entity or open water,
  and distinguished selected and correct map layers.

### Map and data

- Enabled MapLibre world copies and normalized unwrapped longitudes for pure
  geometry/distance fallback.
- Added a local representative-point layer for small existing geometries and
  included it in click picking.
- Retained Natural Earth 1:110m version 5.1.1. No external map service, API key,
  dependency, or new dataset was added. A measured 1:50m review remains future
  work.

### Tests and workflow

- Expanded unit coverage for phases, fixed/all sessions, timers, sudden death,
  mistake limits, and wrapped coordinates.
- Expanded Playwright coverage for setup, manual/Enter flow, automation, every
  game-over mode, click-marker persistence, zoom/pan, dateline crossing, and
  post-wrap feature picking.
- Hardened handoff generation so `.vercel/`, `.env`, and `.env.*` never enter a
  packet or its file-tree snapshot.
- No deployment or GitHub action occurred during this iteration.

## 2026-06-24 — Prompt 10 — Preview gate target incident

### External-state result

- The user authorized a preview deployment only.
- The exact pinned command used `deploy --logs` without `--prod`, but Vercel CLI
  `54.15.1` created a Ready production-target deployment and assigned production
  aliases.
- Codex stopped after read-only inspection confirmed the state. It did not run
  acceptance smoke tests, roll back, remove, redeploy, promote, or modify aliases.

### Workflow correction

- Future Vercel preview commands must include `--target=preview` explicitly.
- The first production deployment has no previous rollback target and awaits a
  user recovery decision.
- GitHub remains unused.

## 2026-06-24 — Prompt 10 — Vercel pre-preview setup

### Configuration

- Added the approved Vite static-hosting, SPA rewrite, caching, and baseline
  security/privacy header configuration in `vercel.json`.
- Ignored Vercel's local `.vercel/` project metadata.

### Validation and external state

- Repeated data validation, typecheck, 28 Vitest tests, lint, build, Playwright,
  and the production-only audit successfully.
- Verified pinned Vercel CLI `54.15.1`, completed interactive login, and linked
  `el-jefe-frederico-gonzales-projects/geography-app` with the expected Vite
  settings.
- Stopped before preview creation. Production was not deployed, and GitHub was
  not used.

## 2026-06-24 — Prompt 10 — VS Code deployment workflow preparation

### Workflow changes

- Reworked Prompt 10 into a two-phase deployment workflow: ChatGPT planning,
  then Codex execution from VS Code after explicit approval.
- Selected direct Vercel CLI as the primary candidate so the first deployment
  does not require GitHub.
- Added separate approval gates for external preview creation and production.
- Kept GitHub/Vercel Git integration as a clearly separated optional route only.

### Deployment safety

- Prompt 10 now requires an explicit CLI version, identity/team verification,
  project linking, preview smoke/log checks, production verification, rollback,
  secret-safe authentication, and persistent deployment records.
- Planning must not deploy. The generated Codex prompt must stop after preview
  verification and wait for separate production approval.

### Documentation changes

- Updated prompt library, project context, architecture, README, next steps,
  handoff, and review summary.

## 2026-06-24 — Prompt 8 — MVP pre-deployment validation

### Validation changes

- Completed local dependency, data, type, unit/integration, lint, build,
  production audit, development-server, production-preview, and browser checks.
- Expanded the Playwright flow to verify zoom, pan, correct/wrong behavior,
  target highlighting, progression, one canvas, one app-level GeoJSON request,
  and clean console/page/network state.
- Added map highlight diagnostics only after MapLibre layer filters are applied,
  giving the browser test a stable assertion without changing gameplay.

### Corrections

- Added retry-safe dataset promise caching keyed by fetch function. This removes
  the duplicate initial GeoJSON download caused by React development Strict
  Mode while preserving load-error retry behavior.
- Added an integration regression test for concurrent dataset consumers.
- Finished neutral country/territory wording in map accessibility, feedback,
  and runtime data errors.
- Excluded generated ZIPs under the prompt-specific `log/` folder from future
  packet contents and file-tree snapshots.

### Documentation changes

- Updated project context, performance architecture, review checklist, README,
  next steps, handoff, and review evidence for deployment readiness.

### Final status

- Local startup and production preview: passed.
- Data validation: passed with 0 errors and 3 documented warnings.
- Typecheck and lint: passed.
- Vitest: 28 tests passed in 8 files.
- Production build: passed with the existing lazy MapLibre chunk warning.
- Playwright: passed, 1 comprehensive Chromium flow.
- Production-only npm audit: 0 vulnerabilities.

## 2026-06-24 — Prompt 9 — Geography data validators

### Data and validation changes

- Expanded the existing typed validator to cover stable/source IDs, metadata
  completeness, ISO alpha-2/alpha-3 and numeric/M49-compatible formats,
  normalized alias uniqueness, geometry references, property parity,
  Polygon/MultiPolygon structure, coordinate ranges, ring length/closure,
  representative points, territory/dispute status, manifest parity, and raw
  source checksum.
- Reused existing longitude/latitude and point-in-polygon helpers; no dependency
  was added.
- Removed Eswatini's normalized self-alias and omitted Taiwan's source-specific
  `CN-TW` value from the ISO alpha-2 field.
- Normalized explicit Natural Earth dispute/claim notes for Taiwan, Northern
  Cyprus, and Somaliland to `disputed` metadata without changing gameplay or
  entity inclusion.
- Recorded Natural Earth representative coordinates with
  `method: 'source-label'` instead of incorrectly labeling them manual.

### Test changes

- Added five focused validator tests covering valid Polygon/MultiPolygon data,
  code/alias/reference failures, coordinate/ring failures, source-status parity,
  and off-geometry representative-point warnings.

### Documentation changes

- Added ADR-012 and updated architecture, project context, review checklist,
  next steps, handoff, scripts guidance, and review summary.

### Test/build status

- Data preparation: passed, 177 features / 175 playable entities.
- Geography validation: passed with 0 errors and 3 named representative-point
  warnings.
- Typecheck: passed.
- Unit/integration tests: 26 passed in 8 files.
- Lint: passed.
- Build: passed with the existing lazy MapLibre chunk-size warning.
- Playwright: passed, 1 Chromium gameplay flow.

## 2026-06-23 — Iteration 003.1 — Entity-scope wording correction

### Product changes

- Clarified that the current MVP uses Natural Earth Admin-0 entities and may
  include countries, territories, and disputed entities.
- Updated user-facing prompt and category wording so the app does not imply
  that every prompt is a sovereign country.
- Kept the existing dataset and prompt pool unchanged.

### Code and test changes

- Added an end-to-end assertion that protects the neutral prompt wording.
- Moved `gameState.ts` imports to the top of the file without changing behavior.

### Documentation changes

- Added ADR-011 for the MVP entity-scope policy.
- Updated project context, architecture notes, handoff, next steps, review
  summary, and README wording.

### Test/build status

- Data preparation and validation: passed, 177 features / 175 round-eligible
  entities.
- Typecheck: passed.
- Unit/integration tests: 21 passed in 7 files.
- Lint: passed.
- Build: passed with the expected warning for the lazy MapLibre chunk.
- Playwright: passed, 1 Chromium correct/wrong flow with the neutral wording
  assertion.
- Production-only npm audit: passed, 0 vulnerabilities.

## 2026-06-23 — Iteration 003 — Playable countries MVP

### Product changes

- Added a playable ten-round country game with deterministic, unique prompts.
- Added correct/wrong feedback, target highlighting after wrong answers,
  representative-point distance, score, streak, manual continuation, automatic
  progression, and replay.
- Added an interactive MapLibre world with pan/zoom and a responsive game panel.

### Data changes

- Added a pinned Natural Earth Admin 0 – Countries 1:110m version 5.1.1 source
  snapshot, public-domain/source documentation, and deterministic processing.
- Added 177 normalized country geometry/metadata records with stable lower-case
  `ADM0_A3` IDs; 175 are eligible for rounds.
- Excluded Antarctica and the French Southern and Antarctic Lands from prompts
  while retaining their geometry.
- Added real validation for ID uniqueness, metadata/geometry parity,
  Polygon/MultiPolygon preservation, representative points, manifest counts,
  and raw-source checksum.

### Code changes

- Added country category loading and O(1) metadata/geometry lookup maps.
- Added seeded randomization, game-state transitions, answer evaluation, Turf
  point-in-polygon/distance wrappers, scoring, and feedback modules.
- Added a lazy MapLibre adapter with local fill/border/clicked/target layers and
  no runtime tile or API dependency.
- Replaced the scaffold shell with the responsive game UI.

### Test changes

- Expanded coverage to 7 Vitest files and 21 passing unit/integration tests.
- Replaced the shell smoke test with a browser flow that answers Georgia
  correctly, advances, answers Belize incorrectly, verifies distance feedback,
  and checks score/streak behavior.

### Documentation changes

- Updated the project context, architecture, decisions, README, source/script
  documentation, next steps, handoff, and review summary.

### Test/build status

- Data preparation and validation: passed, 177 features / 175 playable.
- Typecheck: passed.
- Unit/integration tests: 21 passed.
- Lint: passed after the React best-practices pass.
- Build: passed. Geometry is a separate 264.11 KB asset; MapLibre is a lazy
  285.82 KB gzipped chunk. Vite reports its expected >500 KB uncompressed
  chunk warning.
- Playwright: passed, 1 full correct/wrong gameplay flow.
- Visual/browser verification: one canvas, Georgia prompt, zero console errors,
  and zero failed network responses.
- Production-only npm audit: 0 vulnerabilities.

## 2026-06-23 — Iteration 002.2 — Minor packet-script correction and workflow rule update

### Workflow changes

- Added the minor-correction bypass rule: when ChatGPT explicitly marks all
  corrections as minor and validation passes, Codex records the fix and
  continues to the next planned prompt without a correction-only review packet.
- Preserved mandatory ChatGPT review for critical, blocking, architectural,
  dependency/security, ambiguous, failed-validation, and material product
  behavior changes.

### Tooling changes

- Fixed explicit packet mode so deletion-only `--deleted` commands work without
  local Git metadata and still include required context and review metadata.

### Documentation changes

- Updated `docs/PROJECT_CONTEXT.md`, `docs/PROMPT_LIBRARY.md`,
  `docs/NEXT_STEPS.md`, `docs/HANDOFF.md`, and
  `logs/latest-review-summary.md` for the new routing rule and direct transition
  to Prompt 3.

### Validation status

- Deletion-only packet generation passed without Git metadata. Required context
  and metadata were present, the fake deleted path was recorded, and the
  temporary ZIP was removed.
- Typecheck, 11 unit tests, lint, build, and 1 Playwright smoke test passed.
- `validate:data` returned its expected placeholder exit 1.
- The production-only npm audit reported 0 vulnerabilities.
- Raw commands and output are recorded in `logs/test-output-latest.txt`.

## 2026-06-23 — Iteration 002.1 — Review corrections

### Workflow changes

- Added `logs/test-output-latest.txt` as durable raw command-output evidence for
  handoff reviews and made it an automatically included context file.
- Clarified that this local folder has no Git metadata, so modified-files-only
  packets must enumerate every changed/new file with repeated `--file` options
  and any removed file with `--deleted`.
- Kept GitHub outside the active workflow.

### Tooling changes

- Added `.nvmrc` for the locally verified Node.js `24.15.0` and declared the
  Vite-compatible Node engine range `^20.19.0 || >=22.12.0` in `package.json`
  and `package-lock.json`.
- Hardened the Git porcelain parser to include the destination path for
  renamed/copied files while recording `source -> destination` mappings in
  `review-metadata/renamed-or-copied-files.txt`.
- Added explicit `--deleted` support for packets created without Git metadata.

### Documentation changes

- Updated `README.md`, `docs/PROJECT_CONTEXT.md`, `docs/PROMPT_LIBRARY.md`,
  `docs/REVIEW_CHECKLIST.md`, `docs/NEXT_STEPS.md`, `docs/HANDOFF.md`,
  `scripts/README.md`, and `logs/latest-review-summary.md` for the review
  corrections.

### Test/build status

- `npm run typecheck`: passed.
- `npm test`: passed, 2 files and 11 tests.
- `npm run lint`: passed.
- `npm run build`: passed with Vite 7.3.5.
- `npm run test:e2e`: passed, 1 Chromium smoke test.
- `npm run validate:data`: exited 1 as intentionally designed and printed the
  clear not-implemented message.
- `npm audit --omit=dev --audit-level=moderate`: passed with 0 vulnerabilities,
  resolving the iteration-002 audit open item.

## 2026-06-23 — Iteration 002 — Initial local repository

### Product changes

- Added a responsive, accessible application shell that clearly marks gameplay
  as the next phase.
- Kept the implementation local-first and frontend-only; no GitHub workflow,
  backend, accounts, or premature gameplay were added.

### Code changes

- Added the React entry point and app shell under `src/main.tsx` and `src/app/`.
- Added the documented game-state contract and a fresh initial-state factory in
  `src/features/game/`.
- Added a pure longitude/latitude validity utility in `src/lib/geo/`.
- Added Vite, TypeScript, Vitest, Playwright, and ESLint configuration.
- Added two unit test files with 11 assertions and one Playwright app-shell
  smoke test.
- Added `scripts/create-handoff-packet.ts` with full-project, explicit-file, and
  version-control-changes modes. Packets include required context documents,
  an included-file manifest, a deleted-file list, and a current file tree.
- Added `scripts/validate-data.ts` as an explicit failing placeholder with
  actionable TODOs; it does not claim to validate absent data.
- Added a dependency lockfile by installing the declared packages.

### Data changes

- No country data was selected or added.
- Data-source licensing, schemas, identity checks, geometry checks,
  representative-point checks, and territory policy remain TODOs in the
  placeholder validator.

### Documentation changes

- Updated `README.md`, `docs/PROJECT_CONTEXT.md`, `docs/CHANGELOG.md`,
  `docs/NEXT_STEPS.md`, `docs/HANDOFF.md`, `src/README.md`,
  `scripts/README.md`, and `logs/latest-review-summary.md` for the implemented
  foundation and next review.

### Cleanup/refactor changes

- Removed obsolete `.gitkeep` files from directories that now contain real
  files.
- Used Node's `--import tsx` loader for repository scripts so they do not start
  an unnecessary IPC server.

### Test/build status

- `npm run typecheck`: passed.
- `npm test`: passed, 2 files and 11 tests.
- `npm run lint`: passed.
- `npm run build`: passed with Vite 7.3.5.
- `npm run test:e2e`: passed, 1 Chromium smoke test after installing the
  Playwright browser binary.
- `npm run validate:data`: exits 1 by design with a clear not-implemented
  message until country data is selected.
- `npm install`: succeeded; npm reported one low-severity advisory. A
  production-only audit retry could not be completed because the sandboxed
  advisory request had no DNS access.

## 2026-06-23 — Iteration 001 — Project foundation

### Product changes

- Defined the core product vision: an educational online geography game with an interactive world map and country-click quiz loop.
- Defined the MVP scope: countries only, local-first, no backend, no accounts, no leaderboards.
- Defined long-term ambition: scalable educational platform with multiple categories and modes.

### Code changes

- No final application code implemented yet.
- Initial repository scaffold recommended.
- Placeholder folder structure created for future implementation.

### Data changes

- Recommended GeoJSON as the first geometry format.
- Defined the initial country metadata schema.
- Identified required handling for disputed territories, overseas territories, microstates and MultiPolygon countries.

### Documentation changes

- Created core documentation set:
  - `docs/PROJECT_CONTEXT.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DECISIONS.md`
  - `docs/PROMPT_LIBRARY.md`
  - `docs/CHANGELOG.md`
  - `docs/NEXT_STEPS.md`
  - `docs/REVIEW_CHECKLIST.md`
  - `docs/HANDOFF.md`
  - `logs/latest-review-summary.md`

### Cleanup/refactor changes

- Not applicable yet.

### Test/build status

- No implementation tests run yet.
- Next Codex iteration must install/configure the local app and run available checks.
