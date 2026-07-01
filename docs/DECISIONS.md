# Decisions — Architecture Decision Records

## ADR-001 — Local-first workflow before GitHub

Date: 2026-06-23
Status: superseded by ADR-029 after 2026-07-01 activation

Decision: Build and test the project locally in `~/Desktop/Geo app`. GitHub is not part of the active workflow yet.

Reason: The current priority is product architecture, local implementation, review discipline and clean documentation. Adding GitHub too early may create workflow complexity before the MVP is stable.

Alternatives considered:

- Use GitHub from the beginning.
- Use no repository structure and only loose files.

Consequences: Handoff packets and documentation become more important because Git history is not yet the main trace. GitHub integration should be revisited once the MVP runs locally.

## ADR-029 — GitHub/Vercel transition as source-of-truth workflow

Date: 2026-06-25
Status: active after 2026-07-01 activation

Decision: Geography App 3.0 now uses GitHub `main` as source of truth with
GitHub-connected Vercel deployments. Local folders are working copies.
Routine ZIP handoffs have ceased and remain emergency fallback only.

Activation record:

- GitHub repository: `El-Jefe-Frederico-Gonzales/GHC-game` (public).
- Vercel scope/project: `el-jefe-frederico-gonzales-projects/ghc-game`.
- Vercel project ID: `prj_pNJrOnZ55DYYnSxLkSBHNg30PaTx`.
- Preview PR #1 deployment: `dpl_6VSa5z1JmjfUZhHBJinGo5x6TnzF`, SHA
  `9324cbeb0698b2586c74d48edc066df2954c0407`, target preview, Ready.
- Production deployment after PR #1 merge:
  `dpl_4LNyvxG15jeaFFUDqJeuqC15tyxm`, SHA
  `39dd7cb8ab22f80976ad94aa927847fa9f7f8426`, target production, Ready.
- GitHub Actions CI passed and clean GitHub clone validation passed.
- Branch protection/ruleset is active.

Repository and history decisions:

- The transition entry folder had no `.git` directory, no remote, no branch,
  no tags, and no Git history. A pre-transition source snapshot was created
  outside the repository before cleanup.
- Because there is no prior local Git history, the initial Git commit should
  import the stabilized baseline on `main`.
- No history rewrite is required unless a later secret or prohibited large blob
  is discovered before activation.
- Do not push with `--force` to `main`.
- Do not create or connect a repository under an unverified owner or
  organization.

Repository visibility and license:

- `LICENSE` is already a valid MIT license for the application code and is
  preserved.
- The repository is public after the user-approved GitHub transition.
- Third-party data/assets retain their own license/provenance records in
  `docs/DATA_ASSET_PROVENANCE.md` and `THIRD_PARTY_NOTICES.md`.

Package manager and Node:

- npm and `package-lock.json` are the canonical package manager/lockfile.
- `.nvmrc` pins Node.js `24.15.0`; `package.json` accepts Node.js
  `^20.19.0 || >=22.12.0`.

Deployment decisions:

- Vercel must deploy from the connected GitHub repository, not from ZIP upload
  or routine local CLI deployment.
- Vercel settings: Vite framework, repository root, `npm ci`, `npm run build`,
  `dist`, no environment variables, no functions, no SSR, no external map/data
  services, Git LFS off unless a future asset audit selects it.
- The app currently has no history router, so `vercel.json` does not include a
  catch-all SPA rewrite. Add one only after a reviewed router change requires
  deep-path reload support.
- GitHub Actions CI validates the repository but does not deploy to Vercel.
- Branch protection/ruleset is active: pull request required, CI required,
  conversations resolved, force pushes blocked, branch deletion blocked,
  linear history required, squash merge enabled, merge commits/rebase disabled,
  zero approvals for the single-maintainer repository, and no broad bypass.

Emergency ZIP policy:

- Routine ZIP creation has ceased. ZIP packets are emergency fallback only
  when GitHub access is unavailable or a reviewer explicitly requests a local
  packet.

Consequences:

- `docs/PROJECT_CONTEXT.md` records
  `ACTIVE — GITHUB MAIN AUTHORITATIVE`.
- Vercel production transition is complete only when production smoke tests
  pass and the deployed SHA matches GitHub `main`; that gate passed for the
  activation deployment recorded above.

## ADR-024 — Shared mode engine with gated representative rollout

Date: 2026-06-24
Status: active for the shared-mode rollout

Decision: Define all 12 canonical gameplay modes declaratively, but enable only
three representative modes until the rest have data/capability/integration
coverage:

- mode 1: `entity_name_to_map`;
- mode 4: `entity_name_to_capital_text`;
- mode 10: `entity_name_to_flag_choice`.

The remaining modes stay unavailable through explicit rollout gates. The
runtime uses one immutable question model, exactly three answer-engine
contracts (map selection, text input, visual choice), prompt-renderer contracts,
one committed answer result, and one shared session state machine for scoring,
timing, termination, and advancement.

Reason: The full app needs many prompt/answer combinations, but enabling every
mode at once would blur data ambiguity and test coverage. A representative
rollout proves the architecture across map, text, and visual answers without
pretending the remaining nine modes are production-ready.

Consequences:

- New mode work must extend registry capability gates instead of adding
  mode-specific engines.
- Domain planning uses deterministic seeded randomness, not `Math.random`.
- Text submissions can be invalid or ambiguous without committing a result.
- Visual-choice distractors must use unique local flag equivalence keys.
- `correct-count-v1` scoring is shared: +1 for committed correct, 0 for
  committed incorrect.

## ADR-025 — Active-session resume disabled for shared-mode rollout

Date: 2026-06-24
Status: active for the shared-mode rollout

Decision: Do not resume active questions from localStorage in the shared-mode
rollout. Store setup preferences and completed session summaries in separate
versioned envelopes. A reload abandons the active question without recording it
as wrong.

Reason: The previous map-only active-session snapshot does not safely represent
text and visual-choice question state, countdown races, or uncommitted answers
across all policies. Keeping active resume disabled avoids silent scoring or
mode-migration errors while the shared engine stabilizes.

Consequences:

- Legacy active-session storage keys are cleared on read/write.
- Future active resume requires a separately reviewed schema and migration
  strategy.
- Setup preferences and completed summaries remain safe to persist because
  they store stable IDs and policy values rather than transient question state.

## ADR-026 — BLOCK review corrections for representative shared modes

Date: 2026-06-25
Status: active for the shared-mode rollout

Decision: Keep only modes 1, 4, and 10 enabled, but harden the shared contracts
before any further rollout:

- Fixed and Progressive validate against mode-specific eligible question
  counts, not raw pool size.
- Progressive uses deterministic easy → medium → hard quotas and blocks if any
  quota cannot be satisfied without repeats.
- Time Attack deadline adjudication belongs to the session state machine and
  uses the submit timestamp captured at validation action time.
- Explicit exit completes the active session with `explicit-exit` and does not
  count unanswered questions wrong.
- The previous mistake-limit control is removed from active
  `EffectiveSessionConfig`; the six canonical policies are the only active
  termination policies.
- Visual choices submit current-question option IDs; stale/fabricated options
  are invalid and noncommitted. Pre-validation option accessible names remain
  neutral (“Flag option N of 4”) and flag images are decorative so the answer
  does not leak through assistive technology.
- Text validation accepts canonical/preferred labels and treats all
  in-threshold fuzzy candidates as ambiguity evidence.
- Prompt icons are controlled by prompt-renderer/mode policy, not by generic
  map-selection answer-engine branches.

Reason: ChatGPT review blocked the first shared-mode packet because several
edge cases could have produced invalid sessions, incorrect Time Attack races,
answer leakage, or mode rollout drift.

Consequences:

- Setup and docs must describe eligible questions for the selected mode, pool,
  Antarctica preference, and data capability.
- Modes 2–3, 5–9, and 11–12 remain gated until their capability and
  integration tests are complete.
- Future session policies must be added as explicit policy IDs rather than
  hidden booleans or extra termination knobs.

## ADR-027 — Explicit-exit setup draft and incomplete-run discard

Date: 2026-06-25
Status: active for the shared-mode rollout

Decision: Keep the latest setup draft in React app state in addition to the
versioned setup-preferences localStorage envelope. Initialize the in-memory
draft from `restoreSetupPreferences()` at startup, update it whenever
`startGame()` receives a draft, and pass it back to `GameSetup` whenever the
app returns to setup after explicit exit, restart, configure, or completed
session settings.

Confirmed explicit exit intentionally discards the active run as incomplete.
The app computes the semantic `exitGame(current)` state only to apply the
stable `explicit-exit` reason and clear transient state, then returns to setup
without writing a completed-session summary. Completed summaries are reserved
for true terminal outcomes such as selected-series completion, Time Attack
expiry, Sudden Death, or full-pool completion.

Reason: ChatGPT Prompt E v2 re-review clarified that explicit exit is an
incomplete-run discard, not a scored completion. The startup-only setup draft
also made returning to setup show stale values after a user changed settings.

Consequences:

- Zero-answer explicit exits write no scored summary.
- Exiting during validation or with only an unvalidated selection does not
  commit an extra answer.
- Exiting after committed scored answers also writes no completed summary.
- The representative rollout remains limited to modes 1, 4, and 10; this ADR
  changes persistence/control flow only, not mode availability.

## ADR-028 — Optional local relief underlay pilot

Date: 2026-06-25
Status: active pilot

Decision: Add a feature-gated local relief underlay as a small static MapLibre
image source below all gameplay layers. The pilot asset is a runtime raster
derived offline from Natural Earth's pre-rendered shaded-relief product
(`NE1_LR_LC_SR_W`, source sidecar version 2.0.0), itself based on real elevation-derived
cartographic data. It includes land relief plus Natural Earth's cartographic
ocean-bottom visual relief, not high-resolution scientific bathymetry.
`scripts/generate-relief-pilot.ts` preprocesses the source GeoTIFF outside the
repository and stores only the optimized runtime PNG at
`public/assets/cartography/relief-pilot.png`.

The underlay is optional and may be disabled with the cartography runtime
override. It is not required for gameplay, not included in click-hit layers,
and not allowed to reveal answers. Country fills, borders, gameplay
highlights, clicked markers, distance labels, connectors, and HUD controls
remain above it. Mobile and reduced-data contexts use lower opacity.

Reason: The procedural texture pilot proved the architecture but did not meet
the cartographic objective. The land-only Natural Earth shaded-relief source
also left ocean areas too flat. Natural Earth I with Shaded Relief and Water is
the preferred public-domain source for this pass because it provides land and
cartographic ocean-bottom visual relief in one pre-rendered raster without the
app computing hillshade, committing raw DEMs/source GeoTIFFs, or adding a
raster tile pyramid.

Consequences:

- The committed runtime asset is a 1,800 × 1,800 PNG, 4,919,478 bytes, with
  SHA-256
  `e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094`.
  It is generated offline by checking the source WGS84 `.prj`/`.tfw`, then
  resampling the source through the nonlinear Web Mercator Y transform to a
  square EPSG:3857 world grid covering latitude `±85.051129`.
- No runtime elevation/bathymetry calculation, runtime reprojection,
  source-data fetch, raw DEM, raw GeoTIFF, or source ZIP is shipped; the browser
  displays only the static optimized PNG.
- `npm run check:assets` must report relief size and enforce the pilot raster
  budgets.
- NOAA ETOPO 2022, GEBCO, labels, graticules, or raster tile pyramids require a
  future reviewed cartography iteration.

## ADR-002 — Documentation as project memory

Date: 2026-06-23
Status: final unless workflow changes materially

Decision: Maintain persistent documents in `docs/` as the source of truth across ChatGPT, Codex and manual work.

Reason: ChatGPT and Codex do not automatically share complete state across sessions. Documents prevent context loss.

Alternatives considered:

- Rely on chat history.
- Create a new document at every iteration.

Consequences: Every iteration must update at least one core document. New documents should be avoided unless there is a durable reason.

## ADR-003 — React + TypeScript + Vite for MVP frontend

Date: 2026-06-23
Status: provisional, review after MVP implementation

Decision: Use React with TypeScript and Vite.

Reason: React provides a component model suitable for the UI, TypeScript protects game/data contracts, and Vite provides a fast local development server and build setup.

Alternatives considered:

- Vanilla TypeScript.
- SvelteKit.
- Next.js.

Consequences: The MVP remains frontend-only and easy to run locally. Next.js should be considered later only if routing, SSR or backend-adjacent deployment becomes useful.

## ADR-004 — MapLibre GL JS as the main map renderer

Date: 2026-06-23
Status: provisional, review after map performance testing

Decision: Use MapLibre GL JS for interactive map rendering.

Reason: The game needs smooth zoom/pan, vector polygon rendering, feature picking and scalable map styling. MapLibre is better aligned with these requirements than Leaflet/SVG/D3 for the main map.

Alternatives considered:

- Leaflet.
- D3/SVG.
- Canvas renderer.
- Custom WebGL renderer.

Consequences: Map code must be isolated behind a map adapter to avoid MapLibre-specific logic leaking into the game engine.

## ADR-005 — GeoJSON first, TopoJSON/vector tiles later

Date: 2026-06-23
Status: provisional, review after country dataset size and performance are measured

Decision: Use GeoJSON for the initial country geometry; prepare for TopoJSON or vector tiles later.

Reason: GeoJSON is readable, easy to validate, compatible with MapLibre and Turf, and adequate for a first country-only MVP.

Alternatives considered:

- TopoJSON from the beginning.
- Vector tiles from the beginning.
- Hardcoded simplified polygons.

Consequences: The first implementation stays simple. If payload or performance becomes problematic, a deterministic data processing pipeline should convert source data into optimized web assets.

## ADR-006 — Separate game engine from map rendering

Date: 2026-06-23
Status: final unless architecture is redesigned

Decision: The game engine owns round state and validation. The map renderer owns rendering, click capture and highlighting.

Reason: This prevents a quick prototype from becoming tightly coupled and hard to extend.

Alternatives considered:

- Put all logic inside map click handlers.
- Let React components validate answers directly.

Consequences: More files exist early, but each module remains testable and replaceable.

## ADR-007 — ZIP handoff packets for ChatGPT/Codex transitions

Date: 2026-06-23
Status: superseded after GitHub/Vercel activation; active only before
transition completion

Decision: During the local-first phase, every ChatGPT/Codex crossover required
a ZIP packet in `logs/handoff-packets/`. During the GitHub/Vercel transition,
ZIPs remain local fallback until activation. After activation, GitHub commits
and pull requests become the normal review trail and ZIP packets are emergency
fallback only.

Reason: The tools do not share full memory. The packet gives each tool enough context without uploading the entire project every time.

Alternatives considered:

- Upload full project every time.
- Paste only summaries.

Consequences: Codex must maintain packet generation scripts and review summaries. Later packets should include only modified/new files plus required context files.

## ADR-008 — Natural Earth 1:110m countries for the first playable dataset

Date: 2026-06-23
Status: provisional, review after microstate usability testing

Decision: Use Natural Earth Admin 0 – Countries version 5.1.1 at 1:110m for the
first playable dataset. Retain the raw snapshot and deterministic processing
script locally.

Reason: The dataset is public domain, globally consistent, small enough for a
local browser MVP, and supplies country labels and representative label points.

Consequences: The app explicitly follows Natural Earth's de facto boundaries.
Some microstates and small islands are absent or simplified. Dependencies and
disputed entities remain explicit metadata records. A higher-resolution source
requires a deliberate data and click-usability review.

## ADR-009 — Local MapLibre style without a tile service

Date: 2026-06-23
Status: final for the local-first MVP

Decision: Render a local background plus local country fill, border, clicked,
and target layers instead of loading an external basemap style or tile service.

Reason: The country-recognition loop does not need roads or labels. Removing
runtime tile/API dependencies keeps local play deterministic, private, and
available offline after installation.

Consequences: The map is intentionally minimal. Future visual context layers
must justify their performance, privacy, attribution, and availability costs.

## ADR-010 — Minor review corrections may continue after validation

Date: 2026-06-23
Status: final for the local-first review workflow

Decision: When ChatGPT explicitly classifies all corrections as minor and Codex
validates them successfully, Codex may update the persistent record and continue
to the next planned prompt without a correction-only review packet.

Consequences: Another ChatGPT review remains mandatory for critical/blocking
issues, architecture changes, dependency/security uncertainty, failed
validation, ambiguous instructions, material product changes, or incomplete
corrections.

## ADR-011 — MVP v1 follows the Natural Earth Admin-0 entity scope

Date: 2026-06-23
Status: final for MVP v1; review before introducing a sovereign-only mode

Decision: Keep the current Natural Earth Admin-0 prompt pool, which may include
countries, territories, and disputed entities. User-facing copy must describe
prompts neutrally as countries or territories/places, and documentation must
present the selection as a dataset scope rather than a sovereignty judgment.
The stable internal category ID remains `countries` for this correction.

Reason: Natural Earth Admin-0 provides the consistent geometry and metadata
boundary already selected for the MVP, but its entity set is not equivalent to
a settled list of sovereign states. Product wording should accurately match the
data without embedding a political claim.

Alternatives considered:

- Remove every non-sovereign or disputed entity during this correction.
- Continue calling every prompt a country.
- Create separate sovereign-state and territory modes immediately.

Consequences: MVP v1 retained its then-current 177 rendered and 175
round-eligible entities. A future sovereign-only mode requires an explicit,
separately reviewed inclusion policy and data decision; it must not be derived
implicitly from labels, ISO fields, or source status values.

Supersession note: Prompt 005B-A superseded the 1:110m/175-entity dataset with
Natural Earth Admin-0 1:10m version 5.1.1, 258 rendered/playable entities
across three explicit pools. The neutral entity-scope rule in this ADR remains
active.

## ADR-012 — Stable geography identity and local validation policy

Date: 2026-06-24
Status: final for the current Natural Earth dataset

Decision:

- Use lower-case Natural Earth `ADM0_A3` as the stable internal entity ID.
- Treat ISO alpha-2, alpha-3, and three-digit numeric/UN M49-compatible values
  as optional metadata, never identity. Omit source values that do not match
  those formats.
- Normalize playable aliases before checking uniqueness. Cross-entity
  collisions fail unless a deliberate local allow-list entry is added.
- Derive `territory` from Natural Earth dependencies and `disputed` from its
  disputed/indeterminate types or explicit dispute/claim notes. Retain source
  notes for those records. This is a source classification, not a sovereignty
  judgment.
- Use explicit status metadata for current overseas territories. Do not add a
  sovereign-reference field until a product mode needs that relationship.
- Require representative points for every playable entity and record their
  provenance. Natural Earth label coordinates use `method: 'source-label'`.
  Invalid/range failures block validation; off-geometry label points warn until
  curated or explicitly resolved.
- Gate geography data changes locally with `npm run prepare:data`,
  `npm run validate:data`, and the test suite.

Reason: Stable internal identity must survive missing or politically variable
ISO metadata, while geometry, aliases, status, and representative-point drift
need deterministic, actionable failures before app code consumes the data.

Alternatives considered:

- Use ISO alpha-3 as the primary key.
- Add a large runtime schema library.
- Model every sovereignty relationship during the MVP.
- Accept source coordinates and aliases without structural validation.

Consequences: The existing record/geometry model remains small and typed. The
validator is implemented as local TypeScript with existing GeoJSON/Turf
dependencies. Three Natural Earth label points currently produce non-fatal,
entity-specific containment warnings; they remain review items rather than
being silently moved.

## ADR-013 — Direct Vercel CLI with separate preview and production gates

Date: 2026-06-24
Status: approved for the first static deployment

Decision: Use pinned Vercel CLI `54.15.1` directly from the VS Code terminal.
Declare the static Vite build, SPA fallback, caching, and baseline response
headers in root `vercel.json`. Keep `.vercel/` ignored. Project linking may occur
after local validation, but preview creation and production each require their
own explicit user authorization.

Reason: The current app is a static client with local GeoJSON and no backend or
secrets. A direct CLI flow provides preview inspection and rollback controls
without introducing GitHub, CI, environment syncing, or floating CLI behavior.

Consequences: This ADR is historical and superseded by ADR-029 for the active
GitHub-connected Vercel workflow. Hosted SPA routing, MIME, caching, headers,
logs, and gameplay still must pass preview verification before production can
be considered. No token, environment file, analytics product, external map
service, or GitHub workflow was introduced by the historical direct-CLI path.

Implementation correction: Vercel CLI `54.15.1` created a production-target
deployment when the authorized command used bare `deploy --logs` without
`--prod`. All future preview commands must therefore include
`--target=preview` explicitly. Default target selection is not a valid approval
boundary for this no-Git CLI workflow.

Verification update: the Iteration 004.1 deployment used
`deploy --target=preview --yes`. Inspection confirmed a Ready preview rather
than production. Deployment protection stays enabled; protected CLI requests,
build logs, response headers, and byte-for-byte asset comparisons form the
hosted preview evidence. Production remains a separate explicit approval gate.

## ADR-014 — Explicit answer phases and configurable local sessions

Date: 2026-06-24
Status: final for the current MVP interaction model

Decision: A map click selects an exact point and optional rendered entity but
does not score by default. The state machine moves from `question-active` to
`answer-pending`, then `ready-for-next` after validation, and finally the next
question or `complete`. Validate/Next and Enter drive the default flow;
auto-submit and auto-advance are separate opt-in settings. Sessions support a
fixed series, a timer, sudden death, and an optional mistake limit.

Supersession note, 2026-06-25: ADR-026 removes the active mistake-limit control
from the shared representative-mode rollout. Future mistake limits require a
separate reviewed session policy rather than a hidden effective-config field.

Decision: Enable MapLibre world copies and normalize longitudes only for pure
geometry/distance fallback. Retain the pinned Natural Earth 1:110m dataset for
this iteration, adding a derived representative-point interaction layer for
small existing geometries. Do not adopt 1:50m or 1:10m without a pinned-source,
payload, validation, and performance review.

Reason: Explicit phases make player intent, keyboard behavior, game-over rules,
and future modes testable without coupling them to map clicks or timers. World
copies are a small MapLibre configuration change; longitude normalization keeps
fallback logic correct. The click-aid layer improves current usability without
silently changing geographic coverage or political/entity policy.

Consequences: The bottom game bar becomes the single gameplay surface. The
default fixed-series pool was all 175 playable entities for that iteration. The
current dataset still omitted or simplified some microstates and islands, and
higher-resolution data remained a reviewed follow-up rather than a hidden asset
expansion.

Supersession note: Prompt 005B-A replaced the fixed 175-entity dataset
assumption with explicit Countries, Countries + dependencies, and All pools
derived from the Natural Earth 1:10m source.

## ADR-015 — Randomized local sessions, reload persistence, and global timer

Date: 2026-06-24
Status: accepted for Prompt 5A

Decision: Each new game receives a fresh random seed so the question order is
not the same every session. The resulting order remains stable during the game
and is stored in a versioned localStorage payload so compatible in-progress
games resume after reload. Every mode tracks elapsed time from a stored start
timestamp; completed games store a completion timestamp so the final summary can
show total time before the player starts a new game.

Reason: The MVP should feel replayable without requiring a backend or account
system. Local persistence protects an in-progress game from accidental reloads
while preserving the local-first/static-client model. Timer state belongs to the
game engine, not the HUD, because time-limit expiry, elapsed display, reload
restore, and game-over summaries all depend on the same source of truth.

Consequences: Saved state must be treated as untrusted local data. The restore
path validates payload version, age, category, settings, status, round IDs,
selection, answer, and timer fields before resuming. Invalid, stale, or
incompatible saved states are discarded safely. Starting a new game or returning
to setup clears the saved state intentionally. No backend, account, analytics,
or remote sync is introduced.

## ADR-016 — Prompt 005B-A entity pools, local icons, and 1:10m source

Date: 2026-06-24
Status: review-required after implementation

Decision: Move the active Admin-0 source from Natural Earth 1:110m to Natural
Earth Admin 0 – Countries 1:10m version 5.1.1. Keep the data local, public
domain, and deterministic. Generate three user-facing pools from metadata:

- `countries`: country-category entities only.
- `countries_dependencies`: countries plus dependencies and territories.
- `all`: every generated Admin-0 entity, including disputed and special
  entities.

Antarctica is category `special`, visible/clickable, and playable only in All.
Disputed entities are playable only in All. Dependencies and territories are
excluded from Countries and included in Countries + dependencies and All.

Decision: Model fallback behavior in metadata. When a clicked entity is disabled
in the selected pool, the generic resolver may use `fallbackOwnerId` or
`fallbackParentId` if that fallback entity is enabled in the selected pool.
Click handlers must not contain entity-specific political cases.

Decision: Use local SVG fallback icons by category for Prompt 005B-A. Do not use
emoji flags, Unicode regional-indicator flags, runtime Wikipedia fetching,
runtime Wikipedia scraping, external flag image URLs, or an external flag API.
Real per-entity flag assets require a separately reviewed local source and
license decision.

Reason: The 1:10m source materially improves Pacific, Caribbean, island,
dependency, territory, and microstate coverage while preserving the static,
local-first map model. Explicit pool metadata makes the educational scope clear
without implying that every prompt is a sovereign country or hard-coding
controversial cases into game logic.

Consequences: The processed GeoJSON increases from approximately 264 KB to
approximately 11.35 MB uncompressed. Local build and E2E validation pass, but
payload size becomes a known performance watch item. Persistence schema moves to
v2 and only compatible in-progress games restore; completed games are cleared
instead of silently resumed. Prompt 005B-A requires ChatGPT review before
deployment or further cartography work.

## ADR-017 — Local real flags and documented fallback policy

Date: 2026-06-24
Status: review-required after implementation

Decision: Use selected local 4x3 SVG assets from `flag-icons@7.5.0` for the
current prompt flag display. Store imported runtime assets under
`public/assets/flags/4x3/`. Do not import SVG files into JavaScript and do not
add `flag-icons` as a package dependency. Keep category fallback SVGs under
`public/assets/icons/` only for entities without reliable local real-flag
assets.

Decision: Keep stable geography `entityId` authoritative. Map reliable ISO
alpha-2 metadata to lower-case flag keys when the asset exists. Use explicit
entity overrides for non-ISO, disputed, special, or ambiguous mappings.
Dependencies and territories may use their own local flags when available; the
app does not automatically substitute sovereign/parent flags. Antarctica uses
the local `aq.svg` symbol and remains category `special`, playable only in All.

Decision: Treat disputed and special entity flags as neutral gameplay display
symbols for Natural Earth entities, not sovereignty statements. Require mapping
rationale and validate source/license documentation, local SVG paths, fallback
reasons, and absence of emoji flags, flag CDNs/APIs, and runtime Wikipedia
fetching/scraping.

Reason: Prompt 005B-B needs real local flags beside searched entity names while
preserving the static, local-first, reviewable data model. A hybrid ISO-plus-
override policy keeps common cases automatic and controversial/ambiguous cases
auditable.

Consequences: 239 entities map to real local SVG flags and 19 use documented
category fallbacks. The imported flag set totals 1,637,155 bytes and includes
some large source SVGs; this is documented as an asset-budget exception because
the flags are static public files and not bundled into initial JavaScript.
Prompt 005B-B requires ChatGPT review before deployment or preview updates.
Minor review corrections now also treat the flag source manifest as an
integrity and safety gate: imported SVG files must match recorded SHA-256
hashes and must not contain active or externally dependent SVG constructs.

## ADR-018 — Frozen batch-1 gameplay overlays and answer-disclosure boundary

Date: 2026-06-24
Status: accepted locally

Decision: Replace the fixed bottom game bar with floating overlays that do not
reserve permanent layout space: a top session HUD, a separate top question cue,
and a compact bottom action dock. The HUD contains Exit, session badge,
progress, score, and timer in that order. The dock renders only the passive
status or primary action for the authoritative UI phase:
pre-selection, selected-but-unvalidated, validating, correct, wrong, or
next-question.

Decision: Treat committed validation as the answer-disclosure boundary. Before
validation, the active question surface must not render or announce answer-
derived names or the selected entity name. Correct feedback uses map
highlight/animation plus visually hidden status rather than a visible success
sentence in the action dock. Wrong feedback shows the formatted distance as a
coordinate-anchored label beside the exact clicked coordinate after validation.

Decision: Keep reveal behavior behind one non-persistent feedback policy seam,
`showCorrectAfterMistake`. The current default is `true`, so wrong feedback
shows one correct-target outline/marker, one anchored correct-name label, one
dashed connector, and the clicked-coordinate distance. Tests or a future
reviewed setting can set the policy to `false` to suppress the correct target
and distance overlay. No settings UI, persistence field, geography data change,
or deployment change is introduced for this policy.

Implementation note: the distance label is anchored to the clicked WGS84
coordinate stored in `AnswerResult.clickedPoint`, not to a stored screen
coordinate. MapLibre reprojects the marker during pan/zoom. The connector and
correct marker use `AnswerResult.nearestPoint`. The distance value is a
geodesic distance from the clicked point to the nearest target ring segment
candidate; it is appropriate for gameplay feedback but remains approximate for
survey/legal uses because it inherits Natural Earth simplification and the
local nearest-segment method.

Decision: Exit is immediate only for a pristine session. Once the run has any
selection, answer, or progress, Exit opens a confirmation dialog. Cancel restores
focus to Exit and the exact state continues; confirm returns to setup without
committing unvalidated or pending results. Timers continue while the dialog is
open.

Implementation note: opening the dialog moves focus to “Keep playing.” Escape
or Keep playing cancels the dialog and restores focus to Exit. Confirmed exit
cancels pending validation/advance callbacks, clears transient validation/map
state, discards the incomplete run without writing a completed-session
summary, and returns to setup with the latest setup draft.

Reason: The MVP needs more map space and a clearer interaction contract. The
player should be able to select, reconsider, validate, and advance without the
UI leaking selected or correct entity names before the answer is committed.

Consequences: Existing scoring, timers, persistence, local data, pools, flags,
map wrapping, and static deployment model are preserved. Tests now cover the
six UI phases, double-validation protection, visible/accessibility leakage,
distance anchoring, reveal policy off/on, guarded exit, and responsive overlay
layout. GitHub and deployment remain outside this local UX iteration.

## ADR-019 — Canonical-data foundation before full mode/settings system

Date: 2026-06-24
Status: implemented locally; review required before full mode/settings work

Decision: Add a canonical foundation layer generated from the current processed
geography and flag data before implementing the full mode/settings system. The
canonical layer uses application-owned stable IDs (`geo-ent-*`, `geo-geom-*`,
`geo-region-*`, and `geo-flag-*`). Natural Earth fields, ISO codes,
M49-compatible numeric codes, labels, capital names, flag filenames, and source
array order are treated as metadata or legacy redirect inputs only.

Decision: Keep canonical entities separate from source geometry features,
geometry bindings, representative points, region assignments, capital places,
capital assignments, flag assets, mode eligibility, difficulty, progression,
and persisted user-history identity. A canonical entity may bind to multiple
geometry features, and future shared/disputed geometry must carry an explicit
single-answer policy rather than creating multiple valid answers implicitly.

Decision: Generate per-mode capability, eligibility, exclusion-reason,
difficulty, and deterministic progression records. Do not add one global
`isPlayable` flag. Previous-error and stale saved-state migration must use
stable mode IDs and canonical subject IDs, and unresolved stale records must be
quarantined rather than silently deleted.

Decision: Do not invent a capital model. The current repository has no local
capital source, so canonical capital places and assignments are intentionally
empty. Capital modes are generated as excluded with `capital-source-missing`,
and the acceptance gates mark full mode/settings readiness as blocked until a
local capital source is selected, documented, imported, validated, and reviewed.

Reason: The existing MVP data is good enough for the current place-this-entity
game, but the planned mode/settings system needs durable identity, provenance,
mode-specific eligibility, capital ambiguity handling, migration behavior, and
coverage reports before new modes are safe to build.

Consequences: `npm run prepare:data` now also writes
`src/data/canonical/canonical-data.json`. `npm run validate:data` now also
writes machine and human canonical coverage reports under
`logs/canonical-foundation/`. Structural canonical validation passes, but the
capital-source blocker means full mode/settings implementation is not ready.
GitHub, deployment, runtime UI, dataset resolution, flag source, and Vercel
settings remain unchanged.

Supersession note: ADR-020 corrects the capital-source blocker by adding a
local Natural Earth Populated Places source and canonical capital
places/assignments. ADR-019 remains the foundation decision, but the “missing
capital source” consequence is no longer current after ADR-020.

## ADR-020 — Local Natural Earth capital source and ambiguity policy

Date: 2026-06-24
Status: implemented locally; review required before full mode/settings work

Decision: Use Natural Earth Populated Places 1:10m version 5.1.1 as the local
capital-place source. Store the pinned GeoJSON snapshot under
`src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson`. Natural
Earth is public domain and already matches the project's local Natural Earth
source family.

Decision: Transform Populated Places records where `ADM0CAP = 1` or
`CAPALT = 1` into canonical capital places (`geo-cap-place-*`) and capital
assignments (`geo-cap-assignment-*`). Coordinates come from source
`LONGITUDE`/`LATITUDE` and point geometry. English/French labels come from
`NAME_EN`, `NAME`, and `NAME_FR`. `NAMEASCII`, `NAMEPAR`, and `NAMEALT` become
aliases when present. Roles and temporal status are derived from `CAPIN`,
`ADM0CAP`, and `CAPALT`.

Decision: Do not flatten multiple-capital entities to one answer. Current
multiple-capital cases remain explicit assignment records and are excluded from
single-answer `country_to_capital` with
`multiple-current-capitals-requires-qualified-prompt`. Historical or claimed
capital records are retained with `promptPolicies: ["excluded"]` and must not
leak into current modes.

Reason: The ChatGPT review correctly blocked the previous foundation because
capital modes had no local source. Natural Earth Populated Places provides
local, versioned, public-domain capital names, coordinates, role hints, and
French labels without adding runtime network access or a new dependency.

Consequences: Canonical data now contains 214 capital places and 214 capital
assignments. G6, G7, and G13 pass. `place_this_capital` and
`capital_to_country` have 211 eligible capital-place subjects; `country_to_capital`
has 183 eligible entity subjects. Thirteen entities with multiple current
capital assignments remain warnings and require role-qualified or multi-answer
UI before they can enter a single-answer country-to-capital mode. No deployment
or GitHub action occurred.

Supersession note: ADR-021 keeps ADR-020's local Natural Earth capital source,
but replaces generated capital IDs with an explicit frozen app-owned ID
registry and adds shared capital-place identity/migration policy.

## ADR-021 — Frozen capital identity registry and shared-place policy

Date: 2026-06-24
Status: implemented locally; review required before full mode/settings work

Decision: Store frozen capital-place and capital-assignment IDs in
`src/data/canonical/capital-id-registry.json`. The registry is reviewed local
data, not a runtime source lookup. It binds Natural Earth Populated Places
source feature keys to opaque app-owned IDs (`geo-cap-place-[12 hex]` and
`geo-cap-assignment-[12 hex]`) and records the previous generated IDs only as
legacy migration evidence.

Decision: The canonical generator must fail if a selected capital source row is
not present in the registry. It must not generate persistent capital IDs from
Natural Earth row order, `ADM0_A3`, ISO codes, source/display capital names,
English/French labels, filenames, or array indexes.

Decision: Capital places are independent from capital assignments. A single
capital place may intentionally be assigned to multiple entities only when the
place carries `shared-capital-place` policy. Single-answer `capital_to_country`
must exclude shared-place subjects with
`shared-capital-place-requires-multi-answer` until a future reviewed
multi-answer or disambiguation policy exists.

Decision: Previous-error and stale-record migration must cover renamed capital
places, merged duplicate capital places, split capital places requiring review,
retired capital assignments, and changed capital-assignment targets. Unknown or
ambiguous legacy capital records are quarantined instead of silently discarded.

Reason: ChatGPT review found that the previous `legacyRuntimeId + capitalName`
ID helper still made capital identity dependent on mutable source/display data.
Frozen opaque IDs plus explicit migration behavior are required before the full
mode/settings system can safely persist capital-mode history.

Consequences: G2, G6, and G13 pass with report evidence. The machine and human
coverage reports now include capital-place ID stability,
capital-assignment ID stability, shared capital-place cases, capital migration
fixture coverage, and unresolved capital identity warnings/errors. No runtime
gameplay UI, dataset scope, Vercel setting, deployment, or GitHub workflow
changed.
