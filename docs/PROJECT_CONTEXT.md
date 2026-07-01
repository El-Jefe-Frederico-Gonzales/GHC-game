# Project Context — Geography App

Date created: 2026-06-23
Date updated: 2026-07-01
Project folder: `~/Desktop/Geo app`
Active workflow: `ACTIVE — GITHUB MAIN AUTHORITATIVE`. GitHub `main` in
`El-Jefe-Frederico-Gonzales/GHC-game` is now the source of truth. Local VS Code
folders are working copies, and Vercel deploys from the connected GitHub
repository.

## 1. Product vision

The project is a serious, scalable, educational online geography game inspired by the general interaction pattern of geography quiz apps, but designed as an independent product with broader long-term scope.

The core loop is simple: the player configures a session, receives a place
prompt, selects a point or map entity, explicitly validates the selection,
reviews feedback, and moves to the next question. Optional auto-submit and
auto-advance settings can shorten that loop without changing the default.

The product must remain fast, clean, and extensible. It should support future categories such as countries, capitals, flags, administrative regions, rivers, mountains, cities, borders, oceans, territories, historical maps, landmarks, and cultural datasets. It should also support future modes such as timed rounds, revision mode, progression, leaderboards, accounts, statistics, multiplayer, and classroom/education workflows.

## 2. MVP definition

The MVP is a local, browser-based game with one category whose stable ID remains
`countries`. Its v1 prompt pool follows Natural Earth Admin-0 and can include
countries, territories, and disputed entities; that dataset scope is not a
sovereignty judgment.

MVP must include:

- interactive world map;
- smooth zoom and pan;
- displayed country-or-territory name prompt;
- click handling on Admin-0 entity polygons;
- three pool choices: Countries, Countries + dependencies, and All;
- explicit metadata for countries, dependencies, territories, disputed entities,
  special entities, Antarctica, fallback owners/parents, local icons, and pool
  membership;
- explicit select, validate, feedback, and next phases;
- randomized question order per game, with deterministic order preserved during
  the active session;
- versioned localStorage adapters for setup preferences and completed session
  summaries; active-session reload resume is disabled for the shared-mode
  rollout, so a reload abandons the active question without marking it wrong;
- session-owned timing for policies that require it, including a Time Attack
  deadline based on an absolute timestamp;
- positive feedback for correct answers;
- negative feedback for wrong answers;
- a floating top session HUD, separate question cue, and compact bottom action
  dock that preserve the full map viewport;
- coordinate-anchored map feedback that keeps the clicked point visible;
- distance from the clicked WGS84 point to the correct target geometry/point is
  displayed beside the clicked coordinate after a validated wrong map answer;
  the reviewed reveal policy can suppress the correct target and distance
  overlay when set to false;
- optional local relief map underlay derived offline from Natural Earth's
  pre-rendered shaded-relief product; it remains below gameplay layers, is
  never required for answer logic, and has a flat-map fallback;
- local generated representative-point hit targets for every playable entity;
- local icon/fallback SVG assets beside prompts, with no emoji flags and no
  runtime flag API;
- manual progression by default, with separate opt-in auto-submit and
  auto-advance settings;
- six canonical session policies: Training, Fixed, Time Attack, Sudden Death,
  Unlimited, and Progressive;
- no active mistake-limit setting in the shared-mode rollout; termination is
  controlled by the six canonical session policies only;
- minimal scoring state prepared for future expansion;
- local test coverage for pure game and geospatial logic;
- project documentation updated after each iteration.

MVP must not include yet:

- user accounts;
- global leaderboards;
- backend services;
- multiplayer;
- payments;
- mobile apps;
- large-scale analytics;
- all future categories;
- complex adaptive learning;
- production deployment pipeline.

MVP should prepare, without overbuilding:

- category plugin structure;
- data manifest pattern;
- normalized entity records;
- scoring extension points;
- deterministic round generation for tests;
- clean separation between map rendering, data, game engine, UI, scoring and feedback.

## 3. Non-negotiable constraints

- Future sessions must read project documents first.
- Project documents are the source of truth across ChatGPT, Codex, VS Code and terminal work.
- Codex performs file edits and implementation.
- ChatGPT performs architecture, review, prompt design and technical critique.
- GitHub `main` is now the authoritative source of truth. Local folders are
  working copies and must synchronize through Git.
- Every iteration must update at least one persistent document.
- Routine ZIP handoffs are retired. ZIP packets are emergency fallback only;
  GitHub commits and pull requests are the normal review trail.
- The current MVP must describe its Natural Earth Admin-0 prompt pool as an
  entity/dataset scope, not imply that every prompt is a sovereign country.
- A sovereign-only mode requires a separate, explicit product and data-policy
  decision.
- Geography data changes must run locally through deterministic preparation,
  `npm run validate:data`, and the test suite before handoff.
- Canonical IDs must be application-owned, stable, and immutable. Natural
  Earth `ADM0_A3`, ISO, numeric/M49-compatible, flag filenames, display names,
  capital names, array indexes, and other source identifiers are metadata or
  legacy redirects only, not canonical identity.
- The approved 3.0 transition route is GitHub as source of truth with
  GitHub-connected Vercel deployments. Vercel must deploy from the connected
  GitHub repository, not from ZIP upload or routine local CLI deployment.
- Direct Vercel CLI deployment remains historical/emergency context only after
  GitHub/Vercel activation.

### Minor-correction review routing

When ChatGPT explicitly classifies a correction as minor, Codex may apply it,
validate it, update the persistent context and handoff documents, and continue
directly to the next planned prompt without a separate ChatGPT review cycle.
This shortcut applies only when validation passes and the correction does not
materially affect product behavior.

A new ChatGPT review remains required for critical or blocking issues,
architectural changes, dependency or security uncertainty, failed validation,
ambiguous instructions, material product-behavior changes, or corrections that
Codex cannot complete cleanly.

## 4. Recommended tool usage

- ChatGPT, GPT-5.5 Thinking: planning, architecture, reviews, prompt creation, risk analysis, decision-making.
- Codex: local file creation, implementation, refactoring, tests, packaging, review-packet generation.
- VS Code: manual inspection, terminal, local server, test execution, code review.
- Browser: local app testing.
- GitHub: authoritative source-of-truth workflow.

## 5. Current project state

Status: `ACTIVE — GITHUB MAIN AUTHORITATIVE`.

The repository had no existing `.git` directory at transition entry, so there
was no prior local Git history or remote to preserve. A pre-transition source
snapshot was created outside the repository at
`/private/tmp/geo-app-pre-github-transition-20260625-1950.tar.gz` before
cleanup.

The approved GitHub repository is public:
`El-Jefe-Frederico-Gonzales/GHC-game`. GitHub Actions CI passed, clean GitHub
clone validation passed, and the branch protection/ruleset is active with pull
requests, required validation status, conversation resolution, linear history,
force-push blocking, deletion blocking, squash-only merging, and zero required
approvals for the single-maintainer repository.

Vercel Git integration is active for project `ghc-game` in scope
`el-jefe-frederico-gonzales-projects` (project ID
`prj_pNJrOnZ55DYYnSxLkSBHNg30PaTx`). Vercel deploys from GitHub, not from ZIP
upload or routine local CLI deployment. Environment variables are none, Git
LFS is disabled, the framework is Vite, root is `.`, build command is
`npm run build`, output directory is `dist`, and production branch is `main`.

Preview PR #1 was preview-verified and squash-merged. Verified preview
deployment `dpl_6VSa5z1JmjfUZhHBJinGo5x6TnzF` was Ready, target `preview`, at
branch SHA `9324cbeb0698b2586c74d48edc066df2954c0407`.

The first GitHub-connected production deployment from `main` was verified
Ready as deployment `dpl_4LNyvxG15jeaFFUDqJeuqC15tyxm` at
`https://ghc-game-cngtpagp4-el-jefe-frederico-gonzales-projects.vercel.app`
with SHA `39dd7cb8ab22f80976ad94aa927847fa9f7f8426`. Smoke testing confirmed
the root page, built JavaScript/CSS, local GeoJSON, local SVG flags, and local
relief raster load, with no prohibited remote map/tile/data/flag/auth/
analytics/backend requests and no Git LFS pointer served for checked assets.

The runtime now defines all 12 canonical modes declaratively. Only mode 1
(`entity_name_to_map`), mode 4 (`entity_name_to_capital_text`), and mode 10
(`entity_name_to_flag_choice`) are enabled. Modes 2–3, 5–9, and 11–12 remain
unavailable through explicit capability gates until their data, ambiguity,
prompt-rendering, integration, and E2E requirements are complete. The shared
engine uses one immutable question model, exactly three answer-engine
contracts, one shared committed answer result, one session state machine for
scoring/timing/termination/advancement, seeded deterministic planning, and
versioned storage adapters. The BLOCK corrections added mode contract metadata,
mode-specific eligible counts for Fixed/Progressive, ordered Progressive
quotas, session-owned Time Attack submit-versus-expiry adjudication,
explicit-exit discard semantics, option-ID visual-choice validation, renderer-driven
prompt icons, and nearest-point wrong-answer reveal endpoints.
The explicit-exit follow-up now keeps the latest setup draft in React state,
updates it whenever a session starts, and passes it back to setup after
explicit exit, restart, configure, or completed-session settings. Confirmed
explicit exit discards the incomplete active run, writes no completed-session
summary even after committed answers, and avoids extra answer commits during
validation.

Prompt 005B-B added real local flag support and asset validation on top of the
Prompt 005B-A 1:10m data model.
The React + TypeScript + Vite app loads a local Natural Earth dataset, renders
an infinitely wrapping MapLibre world, and supports canonical Training, Fixed,
Time Attack, Sudden Death, Unlimited, and Progressive session policies across
countries, territories, and disputed entities. The local data now uses Natural
Earth Admin 0 – Countries
1:10m version 5.1.1 with 258 rendered entities. Setup exposes exactly three
pool choices: Countries (194), Countries + dependencies (237), and All (258).
Antarctica is category `special`, visible and clickable, and playable only in
All. Disputed entities are playable only in All. Dependencies and territories
are excluded from Countries and included in Countries + dependencies and All.
Each new game shuffles the selected pool order. Active-session resume is
intentionally disabled in the shared-mode rollout: reloading abandons the active
question without recording it as wrong. Setup preferences and completed session
summaries are stored in versioned localStorage envelopes.
Map clicks select without submitting. The active play surface now uses a
floating top session HUD with Exit, session badge, progress, score, and timer;
a separate top question cue; and a compact floating bottom action dock. The map
retains the full viewport because overlays do not reserve permanent header or
footer layout space. Before committed validation, the active question surface
does not render or announce selected entity names or answer-derived names.
Correct feedback has no visible success sentence in the bottom action dock;
the map highlight/animation remains visible and a visually hidden aria-live
announcement remains for assistive technology. Wrong feedback keeps the
clicked point visible.
By default, wrong map feedback reveals the correct-target marker/label, dashed
connector line, and rounded distance beside the clicked coordinate. A
non-persistent feedback policy seam can suppress that reveal for tests or
future reviewed settings.
Enter validates a pending selection or advances after feedback.
This scope reflects the selected dataset and must not be presented as a settled
sovereignty list.
The locked Vite 7 toolchain requires Node.js `^20.19.0 || >=22.12.0`; `.nvmrc`
pins the locally verified Node.js `24.15.0`.
The typed validator now gates IDs, ISO/numeric metadata, aliases, geometry
references and structures, ring closure/ranges, representative points,
source-derived territory/dispute status, manifest parity, and source checksum.
Eight source-label points outside their entity geometry remain visible warnings.
Local gameplay checks cover the state transitions, all game modes, keyboard
flow, automation, one-time GeoJSON loading, zoom/pan, a dateline crossing, and
country hit-testing after wrapping. The pinned 1:10m processed geometry is
approximately 11.35 MB uncompressed. The larger local asset materially improves
Pacific, Caribbean, island, dependency, and microstate coverage compared with
the previous 1:110m dataset; build and local E2E still pass. Every playable
entity has a local generated representative-point hit target linked to its
entity ID. Prompt flags now use selected local 4x3 SVG assets from
`flag-icons@7.5.0` under `public/assets/flags/4x3/` for 239 entities. Nineteen
entities without reliable per-entity flag assets use documented local category
fallback icons. The current prompt image is decorative and the entity name
remains visible/accessibly readable. No emoji flags, Unicode regional indicator
symbols, external icon URL, external flag API, flag CDN, runtime Wikipedia
fetch, or runtime Wikipedia scrape is used.
In visual-choice mode, flag option buttons use neutral accessible names and
decorative images so entity names do not leak before validation; a future
accessible nonvisual alternative mode remains a separate design task.

The cartography pilot adds an optional static local relief underlay at
`public/assets/cartography/relief-pilot.png`. It is generated from Natural
Earth 1:10m Natural Earth I with Shaded Relief and Water
(`NE1_LR_LC_SR_W`, source sidecar version 2.0.0). The runtime PNG is derived offline from
Natural Earth's pre-rendered shaded-relief product, itself based on real
elevation-derived cartographic data. Its ocean/depth variation is Natural
Earth cartographic ocean-bottom visual relief, not high-resolution scientific
bathymetry. The raw source ZIP/GeoTIFF stays outside the repository; only the
optimized 1,800 × 1,800 Web Mercator PNG is committed. The runtime asset is
4,919,478 bytes with SHA-256
`e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094`, sits
below country fills and all gameplay highlight layers, is not included in
click query layers, performs no runtime elevation/bathymetry calculation or
runtime reprojection, and can be disabled through the flat-map runtime
fallback.

The validator now also gates flag source/license documentation, entity-to-flag
mapping rationale, local SVG path policy, documented fallback reasons, disputed
entity neutrality notes, imported flag SVG checksum parity, unsafe/external SVG
content, and absence of bulk flag SVG imports into JavaScript.
`npm run check:assets` reports GeoJSON size, imported flag SVG size, largest
flag SVG, mapped/fallback counts, and build JavaScript asset summaries. The
imported flag set totals 1,637,155 bytes and the largest source SVG is Serbia
at 181,634 bytes; both are documented over-budget items because the assets are
static public SVG files and not bundled into initial JavaScript.

Canonical-data foundation work has now been added locally without changing the
runtime gameplay UI. `npm run prepare:data` generates
`src/data/canonical/canonical-data.json` from the existing processed geography,
Natural Earth Populated Places capital points, and flag data. `npm run
validate:data` writes paired coverage reports to
`logs/canonical-foundation/coverage-report.json` and
`logs/canonical-foundation/coverage-report.md`. The canonical layer introduces
app-owned IDs (`geo-ent-*`, `geo-geom-*`, `geo-region-*`, `geo-flag-*`,
`geo-cap-place-*`, and `geo-cap-assignment-*`), entity/geometry separation,
explicit geometry bindings, region assignments, capital places/assignments,
flag asset bindings, per-mode eligibility and exclusion reasons,
mode-specific difficulty/progression records, and a storage migration
foundation whose storage schema version is independent from the canonical data
version. Existing runtime country IDs remain available only as frozen legacy
runtime IDs and redirect inputs.

The capital-source blocker has been corrected with a local Natural Earth
Populated Places 1:10m v5.1.1 source snapshot. The canonical data now includes
214 capital places and 214 capital assignments, with coordinates,
English/French labels, roles, temporal status, and prompt policies. Multiple
current-capital entities are not resolved by row order: they are warnings and
excluded from single-answer country-to-capital mode until a future
role-qualified or multi-answer prompt is implemented.

The remaining capital identity blocker has also been corrected. Frozen
capital-place and capital-assignment IDs are now stored in the explicit reviewed
registry `src/data/canonical/capital-id-registry.json`. Generated capital IDs
are opaque app-owned IDs and no longer depend on Natural Earth row order,
`ADM0_A3`, ISO codes, source/display capital names, English/French labels,
filenames, or array indexes. The registry records legacy generated IDs only for
migration/review evidence. Shared capital places are modeled independently from
entity assignments; a shared capital place can be assigned to multiple entities,
but single-answer `capital_to_country` must exclude it unless a future reviewed
multi-answer/disambiguated prompt policy exists. Current validation makes G2,
G6, and G13 pass. The first shared-mode implementation now uses that
foundation for representative capital-text and flag-choice gameplay, but the
remaining nine canonical modes are still gated pending review.

## 6. Current technical direction

Recommended MVP stack:

- React + TypeScript for UI.
- Vite for local development and build tooling.
- MapLibre GL JS for interactive map rendering.
- GeoJSON for the first country dataset.
- Optional TopoJSON conversion later for smaller boundary payloads.
- Modular Turf packages for point-in-polygon and distance calculations.
- Zustand or a small custom store for game state; keep state minimal.
- Vitest for pure logic tests.
- Playwright for browser-level click-flow tests once the MVP is visible.

## 7. Key architecture principle

Map rendering must not own game rules. The map layer should expose user interactions and visual state. The game engine should own round state, validation, feedback decisions and progression. Geographic utility functions must be pure and testable.

## 8. Immediate next step

Review the canonical capital identity correction with the generated reports
before starting the full mode/settings system. Do not continue to full
modes/settings, oceans, lakes, rivers, relief, an advanced label system, Vercel
preview updates, or production deployment until ChatGPT reviews the canonical
foundation and any remaining warnings/limitations are accepted.
