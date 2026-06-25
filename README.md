# Geography App

Static React + TypeScript + Vite repository for a scalable online geography
game.

Transition status: `TRANSITION_PENDING`. The project is being moved from the
old local-first handoff workflow to GitHub as source of truth with
GitHub-connected Vercel deployments. GitHub is not authoritative until the
repository is pushed, the local and remote SHAs match, a clean clone validates,
and GitHub-connected Vercel preview and production smoke tests pass.

The current MVP has a shared game engine with three enabled representative
modes:

- country/entity name → map selection;
- country/entity name → capital text answer;
- country/entity name → local SVG flag choice.

The remaining nine canonical modes are defined but gated until their data,
ambiguity, prompt-rendering, and E2E requirements are complete. A map click
selects a point or entity; Check answer/Enter commits it, feedback retains the
exact clicked point, and Next/Enter continues. The game uses floating overlays
so the map keeps the full gameplay viewport: a top session HUD, a separate
question cue, and a compact bottom action dock. Sessions use canonical policies
for Training, Fixed, Time Attack, Sudden Death, Unlimited, and Progressive.
Fixed and Progressive series sizes are limited by the eligible question count
for the selected question mode and pool, not by raw map entity count.
Progressive orders deterministic easy, medium, and hard quotas. There is no
separate active “mistakes allowed” setting in this rollout; Sudden Death is the
reviewed first-mistake-ending policy.
Returning to setup after explicit exit, restart, configure, or completed
session settings preserves the latest selected setup draft. Explicit exit
discards the incomplete active run and does not write a completed-session
summary, even if the run already has committed answers.
Prompts may be countries, territories, or disputed entities depending on the
selected pool.

This repository is intentionally documentation-first. Before implementation work, read:

1. `docs/PROJECT_CONTEXT.md`
2. `docs/ARCHITECTURE.md`
3. `docs/DECISIONS.md`
4. `docs/NEXT_STEPS.md`
5. `docs/HANDOFF.md`

## Repository workflow

- Active project folder: `~/Desktop/Geo app`
- Active package manager: npm with `package-lock.json`.
- GitHub transition status: `TRANSITION_PENDING`.
- Before activation, local VS Code development remains supported and the local
  folder is the working source.
- After activation, GitHub `main` becomes authoritative and routine ZIP
  handoffs stop; ZIP packets become emergency fallback only.
- Do not commit generated local artifacts such as `node_modules/`, `dist/`,
  `.vercel/`, local logs, Playwright reports, caches, or handoff ZIPs.
- Required data, generated app-ready geography files, local SVG flags, local
  relief PNG, licenses, and deterministic preparation scripts are source files
  and should remain in Git.

## Deployment model

Deployment target: GitHub-connected Vercel static deployment.

- Framework: Vite.
- Install command: `npm ci`.
- Build command: `npm run build`.
- Output directory: `dist`.
- Production branch: `main`.
- Environment variables: none.
- Backend/serverless functions/authentication/analytics: none.
- Remote map, tile, geography-data, or flag services: none.
- Routing: root-only React app. No history router is active, so no SPA rewrite
  is required in `vercel.json`.

Vercel must deploy from the connected GitHub repository after transition
activation. Routine local Vercel CLI/ZIP deployments are not part of the
post-activation workflow.

## Stack

- React + TypeScript + Vite
- MapLibre GL JS for interactive map rendering
- GeoJSON initially, TopoJSON/vector tiles later if needed
- Turf modular utilities for point-in-polygon and distance calculation
- Vitest for unit/integration tests
- Playwright for end-to-end tests

## Requirements

The locked Vite 7 toolchain requires Node.js `^20.19.0 || >=22.12.0`.
This repository's `.nvmrc` pins the locally verified version, Node.js
`24.15.0`. If you use nvm, select it before installing dependencies:

```bash
nvm use
node --version
npm ci
```

Using another supported Node release is valid, but it must satisfy the range in
`package.json`.

## Run locally

```bash
npm run dev
```

The development server prints its local URL. The map uses a local MapLibre style
and local country geometry; playing does not require a map-tile service or API
key.

The map also includes an optional local relief underlay generated during
offline preprocessing from Natural Earth 1:10m Natural Earth I with Shaded
Relief and Water. The runtime PNG is a 1,800 × 1,800 square Web Mercator raster
derived from Natural Earth's pre-rendered
shaded-relief product, itself based on real elevation-derived cartographic
data. Ocean/depth variation is Natural Earth's cartographic ocean-bottom visual
relief, not high-resolution scientific bathymetry. The app serves only the
optimized static PNG in the browser; it does not ship raw DEM/GeoTIFF files,
compute hillshade, perform runtime elevation/bathymetry calculations, perform
runtime reprojection, or use a remote tile service. The flat-map fallback
remains available for tests and future settings work.

## Geography data

The MVP uses Natural Earth Admin 0 – Countries, 1:10m, version 5.1.1. Natural
Earth data is public domain and uses de facto boundaries. Its Admin-0 entity set
includes countries, dependencies, territories, disputed entities, special
entities, and Antarctica; using that set is a dataset choice, not a sovereignty
judgment.

Before play, choose one of three local playable pools:

- Countries: 194 country-category entities.
- Countries + dependencies: 237 countries, dependencies, and territories.
- All: 258 local Admin-0 entities, including disputed entities, special
  entities, and Antarctica.

Antarctica is visible on the map and playable only in All. Disputed entities are
also playable only in All. In narrower pools, a clicked disabled entity may
resolve to a configured local fallback owner or parent when that metadata exists.

Map clicks select without submitting by default. Use Check answer/Enter to
score and Next/Enter to continue; auto-submit and auto-next are separate opt-in
settings.
The map wraps horizontally and uses local generated representative-point hit
targets to improve clickability for islands, microstates, territories, and other
small or complex geometries.

Committed validation is the answer-disclosure boundary. Before validation, the
active question surface does not show or announce the selected entity name.
Correct feedback uses the map highlight/animation and a visually hidden
accessible status, not a visible success sentence in the bottom action dock.
Wrong map feedback keeps the clicked point visible and, by default, shows the
correct marker, dashed connector, and rounded distance beside the clicked
geographic coordinate as the map pans or zooms. The distance is gameplay
feedback calculated against the simplified local Natural Earth geometry, not a
survey/legal boundary measurement. A reviewed/test policy seam can suppress
that reveal for future settings without changing the map component again.

The active game screen includes an Exit control in the floating session HUD.
When confirmation is needed, focus moves into the dialog; Escape or Keep
playing cancels and returns focus to Exit.

The current prompt shows a local SVG flag or documented local fallback icon next
to the searched entity name. Real per-entity flags use selected 4x3 SVG assets
from `flag-icons@7.5.0` copied into `public/assets/flags/4x3/`; category
fallback icons remain under `public/assets/icons/` for entities without a
reliable local flag. The app does not use emoji flags, Unicode regional
indicator symbols, external flag image URLs, a flag CDN, or a runtime flag API.
Source and mapping policy notes live in `docs/data/FLAG_SOURCES.md` and
`docs/data/FLAG_MAPPING_POLICY.md`.
In visual flag-choice mode, option buttons use neutral accessible names such
as “Flag option 1 of 4” before validation. This avoids revealing the answer
through assistive technology; a future accessible nonvisual alternative mode
will need a separate reviewed design.

The repository now also generates a canonical-data foundation for future modes
and settings. Canonical identity is app-owned (`geo-ent-*`, `geo-geom-*`,
`geo-region-*`, `geo-flag-*`, `geo-cap-place-*`, and
`geo-cap-assignment-*`); Natural Earth IDs, ISO/M49-compatible codes, labels,
capital names, and flag filenames are metadata or legacy redirect inputs only.
Capital-place and capital-assignment IDs are frozen opaque IDs from
`src/data/canonical/capital-id-registry.json`; they are not generated from
source/display names, source row order, ISO codes, labels, filenames, or array
indexes.
The current runtime records still keep lower-case Natural Earth `ADM0_A3` IDs
for compatibility, but new persistent cross-mode state should use canonical
IDs.

The source snapshot lives under `src/data/raw/`. Rebuild and validate the
app-ready files with:

```bash
npm run prepare:data
npm run generate:relief -- --source /tmp/geo-relief-source-ne1/extracted/NE1_LR_LC_SR_W.tif
npm run validate:data
npm run check:assets
```

`npm run prepare:data` also writes
`src/data/canonical/canonical-data.json`. `npm run validate:data` writes paired
canonical coverage reports:

- `logs/canonical-foundation/coverage-report.json`
- `logs/canonical-foundation/coverage-report.md`

The canonical foundation includes capital places and assignments from the local
Natural Earth Populated Places 1:10m v5.1.1 snapshot. Mode 4 uses the audited
current capital aliases for country/entity → capital text answers. Ambiguous
multiple-capital cases are preserved explicitly and excluded from
single-answer prompts until a reviewed role-qualified or multi-answer UI
exists. Shared capital places are supported only with explicit reviewed
shared-place policy, and single-answer `capital_to_country` excludes shared
places until a multi-answer or disambiguated prompt exists. Capital source and
identity policy lives in `docs/data/CAPITAL_SOURCES.md`.

## Quality checks

```bash
npm run prepare:data
npm run validate:data
npm run check:assets
npm run typecheck
npm test
npm run lint
npm run build
npm run test:e2e
```

## Documentation index

- `docs/PROJECT_CONTEXT.md` — current authority state and non-negotiable
  constraints.
- `docs/ARCHITECTURE.md` — static frontend, map, game, data, and deployment
  architecture.
- `docs/DECISIONS.md` — ADRs, including the GitHub/Vercel transition decision.
- `docs/DEPLOYMENT.md` — GitHub-connected Vercel activation checklist.
- `docs/DATA_ASSET_PROVENANCE.md` — source, license, checksum, and runtime-use
  table for geography, flag, and cartography assets.
- `docs/REVIEW_CHECKLIST.md` — review gates.
- `docs/HANDOFF.md` and `docs/NEXT_STEPS.md` — current transition status.
- `docs/CHANGELOG.md` — project changelog.

## Next step

Complete the remaining GitHub/Vercel transition gates: local validation, local
Git commits, explicit GitHub owner/repository selection, push and SHA
verification, clean clone validation, GitHub-connected Vercel preview, then
production verification.
