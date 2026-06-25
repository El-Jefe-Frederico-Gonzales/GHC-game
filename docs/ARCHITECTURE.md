# Architecture — Geography App

Date created: 2026-06-23

## 1. Technical recommendation

The MVP should use React + TypeScript + Vite + MapLibre GL JS.

React is appropriate because the game requires a component-based UI with explicit prompt, feedback, score and control components. TypeScript is required because geographic and game-state data models must remain strict over time. Vite is the preferred local build tool because it gives fast local development and simple scaffolding for React TypeScript projects. MapLibre GL JS is the preferred map-rendering engine because it is WebGL-based, handles smooth pan/zoom, and supports GeoJSON/vector layers and layer styling without forcing the entire map to be rebuilt through React.

## 2. Trade-off analysis

| Option | Strengths | Weaknesses | Recommendation |
|---|---|---|---|
| MapLibre GL JS | Smooth WebGL rendering, GeoJSON/vector source support, scalable layer styling, good for interactive maps | More complex than Leaflet, requires map style/source discipline | Use for MVP |
| Leaflet | Simple, mature, easy for raster tiles and simple overlays | Less suitable for high-performance vector/WebGL-heavy interactions | Do not use for the main map |
| D3 | Excellent for custom projections and SVG control | More custom work for pan/zoom, hit-testing and future large datasets | Keep for possible future charts, not map engine |
| SVG | Easy DOM inspection and simple styling | Poorer performance for complex global polygons and frequent interactions | Avoid for main world map |
| Canvas | Better than SVG for many shapes | Manual hit-testing and interaction complexity | Avoid unless building custom renderer later |
| WebGL custom | Maximum control and performance | High implementation cost and maintenance burden | Avoid unless MapLibre becomes limiting |
| GeoJSON | Human-readable, easy to validate, supported by MapLibre/Turf | Larger than TopoJSON; duplicate shared boundaries | Use initially |
| TopoJSON | Compact; shared topology reduces duplication | Conversion step; less direct browser ergonomics | Prepare for later optimization |
| Vector tiles | Best long-term map payload strategy | Requires tile generation pipeline and deployment complexity | Future phase only |

## 3. Folder structure

```text
~/Desktop/Geo app/
  README.md
  LICENSE
  .gitignore
  package.json
  docs/
    PROJECT_CONTEXT.md
    ARCHITECTURE.md
    DECISIONS.md
    PROMPT_LIBRARY.md
    CHANGELOG.md
    NEXT_STEPS.md
    REVIEW_CHECKLIST.md
    HANDOFF.md
  logs/
    latest-review-summary.md
    handoff-packets/
  public/
  scripts/
    validate-data.ts
    create-handoff-packet.ts
  src/
    app/
    components/
    config/
    data/
      raw/
      processed/
      categories/
    features/
      game/
      map/
      scoring/
      feedback/
    lib/
      geo/
      random/
    styles/
  tests/
    unit/
    integration/
    e2e/
```

## 4. Module responsibilities

`features/game/` owns the round lifecycle. It should not import React components or MapLibre classes directly.

`features/map/` owns the MapLibre adapter, layer setup, feature highlighting, click event extraction and visual map state. It should send normalized events to the game engine.

`lib/geo/` owns pure geospatial functions: point-in-polygon, representative point lookup, distance calculation, bounding boxes, polygon normalization and edge-case handling. These functions must be unit tested.

`data/` stores raw and processed datasets. Raw files are source snapshots; processed files are app-ready. Processing and validation scripts must be deterministic.

`features/scoring/` owns score calculation. For MVP, scoring can be minimal, but must be separated so timed/streak modes do not rewrite validation logic.

`features/feedback/` owns correct/wrong animation state and display metadata. Feedback should not determine whether an answer is correct.

`components/` owns reusable UI elements. UI components receive state and callbacks; they should not perform geospatial validation.

`config/` owns game constants, supported categories, thresholds, animation timing and feature flags.

## 4.1 Shared game-engine architecture

The gameplay runtime now uses a shared-mode architecture rather than separate
mode-specific engines.

- `features/game/modeRegistry.ts` defines all 12 canonical modes with stable
  semantic mode IDs, preserved numeric ordinals, prompt-renderer kind,
  answer-engine kind, answer target, required capabilities, candidate policy,
  distance policy, text policy, distractor policy, prompt icon policy, and
  rollout availability.
- Only modes 1, 4, and 10 are enabled in the product:
  - `entity_name_to_map`;
  - `entity_name_to_capital_text`;
  - `entity_name_to_flag_choice`.
- Modes 2–3, 5–9, and 11–12 remain unavailable through explicit capability
  gates.
- `features/game/questions.ts` owns immutable question planning. It uses seeded
  deterministic streams for entity order, pool cycling, distractor selection,
  option ordering, and Progressive tier ordering. Fixed and Progressive
  sessions validate against mode-specific eligible question counts, not raw
  playable pool counts.
- The runtime has exactly three answer-engine contracts:
  - map selection;
  - text input;
  - visual choice.
  Visual-choice options are evaluated by current-question option ID. Before
  validation, option buttons expose neutral accessible names such as “Flag
  option 1 of 4”; flag images are decorative and option country/entity names
  are not exposed through alt text, `aria-label`, titles, or sr-only labels.
- Prompt-renderer contracts are:
  - entity/country name;
  - capital;
  - local SVG flag;
  - highlighted map geometry.
- `features/game/gameState.ts` owns scoring, timing, termination, answer
  commitment, and question advancement in one session state machine. Time
  Attack submission timestamps are captured before UI validation delay; answers
  submitted on or before the deadline can commit even if feedback appears after
  the deadline, while answers submitted after the deadline expire instead.
- `features/game/sessionPolicies.ts` resolves editable setup drafts into an
  immutable `EffectiveSessionConfig` before session start. Hidden legacy
  controls may be accepted at the draft boundary, but do not exist in the
  effective config.
- `features/game/textValidation.ts` owns strict/tolerant audited text matching.
- `features/game/gamePersistence.ts` owns versioned localStorage adapters.

The state machine stores and compares stable IDs. It does not store translated
display strings, geometry, raw SVG content, or raw text answers by default.
Active-session resume is disabled for this rollout; reload abandons the active
question without marking it wrong. Setup preferences and completed summaries
are persisted separately. The React app keeps the latest setup draft in state
after startup, updating it whenever a session starts, so returning to setup
after explicit exit, restart, configure, or completed-session settings uses the
latest selected values instead of a stale startup snapshot.

Explicit-exit handling is deterministic and intentionally does not persist a
completed-session summary. Confirmed exit computes the semantic
`explicit-exit` state only to discard the incomplete run safely, clears the
active session, and returns to setup. Zero-answer exits, exits after committed
answers, and exits with unvalidated/pending selections all write no completed
summary. Completed summaries remain reserved for real terminal outcomes such
as finishing the selected series, Time Attack expiry, Sudden Death, or full
pool completion.

Confirmed exit calls `clearInteractionTimers()`, which cancels pending
validation timeouts, pending next-question/auto-advance timeouts, clears the
captured validation timestamp, resets validation/advance flags, clears the
legacy active-session key, clears transient text/validation UI state, and then
returns to setup. Cancelling the dialog resumes any paused validation or
next-question action from the same game state instead of committing an extra
answer.

Exit confirmation uses the documented `shouldConfirmExit` policy. An untimed
pristine session with no selection, submitted answer, committed answer, or
pending delayed action exits directly to setup. A selected answer, submitted or
committed answer, feedback/next-question state, validation delay,
next-question delay, auto-advance delay, or active Time Attack timer counts as
meaningful progress and opens the confirmation dialog. The dialog initially
focuses “Keep playing”, traps Tab/Shift+Tab within its buttons, closes on
Escape or “Keep playing”, restores focus to Exit on cancel, and returns focus
to the setup start control after confirmed exit.

Scoring policy `correct-count-v1` is intentionally simple: committed correct
answers add 1 point; committed wrong answers add 0; invalid or ambiguous text
submissions are not committed and do not score, advance, or trigger Sudden
Death. Score visibility is display-only and does not affect scoring.

The six session policies are the only active termination policies in the
representative rollout. The previous mistake-limit control is not part of
`EffectiveSessionConfig`; Sudden Death remains the reviewed first-mistake
ending policy, and Fixed/Progressive end by completed rounds.

Progressive sessions split the selected fixed count into deterministic balanced
easy, medium, and hard quotas, assign remainders to easier tiers first, shuffle
each tier with seeded randomness, then concatenate tiers in order. Session
start is blocked when any tier lacks enough eligible questions without repeats.

Map distance for geometry questions is measured from the clicked WGS84 point to
the correct polygon/MultiPolygon boundary. Point-target questions use an
explicit question-level acceptance radius. Distances are stored in raw metres
and displayed only when the active reveal policy permits disclosure. Wrong
answer reveal overlays use `AnswerResult.nearestPoint` as the connector and
correct-marker endpoint for geometry targets; representative points are not
used as silent feedback fallbacks.

Visual-choice answers are evaluated by current-question option ID. Stale or
fabricated option IDs are invalid and noncommitted. Entity IDs and flag
equivalence keys remain result metadata, not standalone submit authority.

Prompt icons are renderer-driven through question data and mode prompt-icon
policy. They must not be inferred from `answerEngine === "map-selection"`; this
prevents future capital-to-map or flag-to-map modes from leaking entity flags.

This section supersedes older MVP notes below that describe always-on elapsed
timers, active-session reload resume, representative-point-only distance, or
only number/time/sudden-death game types. Those notes remain as historical
iteration context, but the active runtime direction is the shared-mode
architecture above.

## 4.2 Repository and deployment architecture

Transition status is `TRANSITION_PENDING`. The pre-transition folder had no
`.git` directory, so no existing local Git history or remote was available to
preserve. The transition path initializes Git locally, commits the stabilized
static app, pushes to one explicitly approved GitHub repository without force,
verifies matching SHAs, validates a clean sibling clone, and only then imports
that GitHub repository into Vercel.

The deployable app is a static React + TypeScript + Vite frontend:

- no backend services;
- no serverless functions;
- no authentication;
- no analytics;
- no remote map API;
- no externally hosted map, geography-data, tile, or flag dependency;
- no environment variables.

Vercel must deploy from the connected GitHub repository after activation. The
GitHub Actions workflow validates data, assets, lint, typecheck, tests, and the
production build, but it does not deploy to Vercel. Vercel's Git integration
owns preview and production deployments after the repository is imported.

The app currently has no history router or deep route classes; it mounts one
root React app. `vercel.json` therefore configures Vite build/output and static
headers only. A catch-all SPA rewrite should be added later only if a reviewed
history-based router is introduced.

Normal Git is acceptable for the current required assets. The largest
publishable files are local Natural Earth GeoJSON sources/outputs between 10
and 20 MiB. No file approaches the 50 MiB Git LFS review threshold, and no file
is near GitHub's 100 MiB normal-Git limit. Git LFS is therefore not selected
for this transition.

## 5. Data architecture

The first category keeps the stable internal ID `countries`, but its v1 data
boundary is the selected Natural Earth Admin-0 feature set rather than a curated
list of sovereign states. It therefore includes countries, territories, and
disputed entities. Product copy must describe that entity scope neutrally; the
dataset is not an assertion about sovereignty.

Implementation source: Natural Earth Admin 0 – Countries, 1:10m, version
5.1.1. The source snapshot is public domain and retained under
`src/data/raw/natural-earth-5.1.1-10m/`. A deterministic preparation script
rounds coordinate precision to five decimals, assigns stable lower-case
`ADM0_A3` IDs, preserves Polygon and MultiPolygon geometry, applies local
metadata overrides, and writes normalized metadata plus a source manifest under
`src/data/processed/`.

The dataset follows Natural Earth's de facto boundary perspective. Prompt
005B-A contains 258 rendered Admin-0 features. Pool membership is explicit
metadata:

- Countries: 194 `country` entities.
- Countries + dependencies: 237 `country`, `dependency`, and `territory`
  entities.
- All: all 258 entities, including `disputed` and `special` entities.

Antarctica is category `special`, visible on the map, clickable, and playable
only in All. Disputed entities are playable only in All. Dependencies and
territories are excluded from Countries and included in Countries + dependencies
and All.

The previous 1:110m processed geometry was approximately 264 KB. The 1:10m
processed geometry is approximately 11.35 MB uncompressed. The larger local
asset materially improves Pacific, Caribbean, microstate, small-island,
dependency, and territory coverage while preserving the static no-tile-service
model. Build and E2E validation remain green, but the payload size is now a
known performance watch item. Future optimization candidates include TopoJSON,
separate pool/category geometry bundles, or vector tiles only after measured
need.

## 5.1 Cartography underlay pilot

The active renderer remains MapLibre GL JS with a local style and local
Natural Earth assets. The map projection is MapLibre's Web Mercator projection.
The optional relief underlay pilot uses a single static MapLibre image source
with Web Mercator latitude corner bounds (`±85.051129`). No runtime reprojection
or remote tile service is introduced.

`scripts/generate-relief-pilot.ts` generates
`public/assets/cartography/relief-pilot.png` from the Natural Earth 1:10m
Natural Earth I with Shaded Relief and Water medium raster
(`NE1_LR_LC_SR_W`, source sidecar version 2.0.0). This is a runtime raster derived offline
from Natural Earth's pre-rendered shaded-relief product, itself based on real
elevation-derived cartographic data. The app does not compute hillshade from
DEM data. The selected Natural Earth source includes cartographic
ocean-bottom visual relief so ocean areas do not render as flat color; this is
not high-resolution scientific bathymetry. The raw source ZIP and GeoTIFF stay
outside the repository; the app commits only the optimized runtime PNG.

The preprocessing step verifies the source `.prj` as WGS84 geographic and the
source `.tfw` world file, converts the local source TIFF to a temporary PNG
outside the repository, then resamples each output pixel through the nonlinear
Web Mercator Y transform. The output covers longitude `[-180, 180]` and
latitude `±85.051129` as a square EPSG:3857 visual world grid. The generated
runtime asset is 1,800 × 1,800 pixels, 4,919,478 bytes, with SHA-256
`e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094`.
The browser only displays this static raster through MapLibre; it performs no
runtime elevation/bathymetry calculation, runtime reprojection, or remote
source fetch.

`src/config/cartography.ts` owns the feature gate, asset path, opacity and
budget values. Runtime code may disable the underlay with
`window.__GEOGRAPHY_APP_CARTOGRAPHY__ = { reliefEnabled: false }`; this is the
flat-map fallback path. On mobile-width and reduced-data contexts the opacity
is reduced.

Layer order is:

1. ocean background;
2. optional Natural Earth pre-rendered land/ocean visual relief raster underlay;
3. country/land fill;
4. borders and representative-point hit targets;
5. selected, wrong, correct, connector and marker feedback;
6. HUD and controls.

The relief layer is not part of the map click query layers. It cannot intercept
pointer events or resolve answers. The click handler still queries only the
small-place hit-target layer and country fill layer. Country fills, borders,
hover/selected states, wrong/correct highlights, the clicked marker, distance
label, connector, and HUD stay above the relief underlay.

`npm run check:assets` reports the relief pilot raster size and enforces the
pilot budgets: preferred under 2–5 MB, warn above 8 MB, fail above 10 MB unless
reviewed and justified, and fail total added pilot assets above 15 MB. Natural
Earth bathymetry, NOAA ETOPO 2022, GEBCO, labels, graticules, or tile pyramid
work remains deferred to a separate reviewed cartography iteration.

The `category`/`status` metadata records the local product classification:
`country`, `dependency`, `territory`, `disputed`, or `special`. This is derived
from Natural Earth properties plus small local overrides where source type alone
is not a complete product policy. ISO and numeric/M49-compatible codes remain
optional metadata, not identity. A future sovereign-only policy beyond the
Countries pool must remain a separate, reviewable product/data decision.

Each country entity should be represented by a normalized metadata record and a geometry feature. The minimum country metadata schema:

```ts
export type CountryId = string;

export interface CountryRecord {
  id: CountryId;
  isoA2?: string;
  isoA3?: string;
  numericCode?: string;
  name: string;
  displayName: string;
  aliases: string[];
  continent?: string;
  region?: string;
  subregion?: string;
  category: 'country' | 'dependency' | 'territory' | 'disputed' | 'special';
  status: 'country' | 'dependency' | 'territory' | 'disputed' | 'special';
  includeInMvp: boolean;
  playablePools: Array<'countries' | 'countries_dependencies' | 'all'>;
  parentId?: string;
  sovereignId?: string;
  fallbackOwnerId?: string;
  fallbackParentId?: string;
  naturalEarth: {
    adm0A3: string;
    sovA3?: string;
    brkA3?: string;
    type?: string;
  };
  representativePoint: {
    lon: number;
    lat: number;
    method: 'source-label' | 'manual' | 'pointOnFeature' | 'centroid-adjusted';
  };
  geometryRef: string;
  flagPath: string;
  iconPath: string;
  flagStatus: 'local' | 'fallback';
  flagKey?: string;
  flagSource?: string;
  flagFallbackReason?: string;
  flagMappingRationale: string;
  flagNeutralityNote?: string;
  notes?: string;
}
```

The geometry file should use GeoJSON FeatureCollection initially. Each feature must include a stable `id` matching `CountryRecord.id`. For MultiPolygon countries, geometry must remain MultiPolygon. Do not flatten countries into separate islands unless a future mode needs it.

Representative points should not rely blindly on geometric centroids, because centroids can fall outside the visible landmass or in the sea for countries with complex geometries. Use a point-on-feature method or manually curated representative points for edge cases.

Aliases and translations should be metadata, not separate questions. Future localization should add language-specific display fields without changing the stable country ID.

### Data identity and validation boundary

- The canonical foundation uses application-owned IDs as durable identity:
  `geo-ent-*` for entities, `geo-geom-*` for source geometry references,
  `geo-region-*` for regions, and `geo-flag-*` for flag assets. Natural Earth
  `ADM0_A3`, ISO codes, numeric/M49-compatible codes, display labels, capital
  labels, flag filenames, and source row order are optional metadata or legacy
  redirect inputs, not canonical identity.
- The current runtime `CountryRecord.id` still mirrors the pinned lower-case
  Natural Earth `ADM0_A3` value for compatibility. It is preserved in the
  canonical dataset as `legacyRuntimeCountryId` and must not be used for new
  persistent cross-mode identity.
- `isoA2` and `isoA3` accept only two- and three-letter upper-case values.
  `numericCode` is sourced from `ISO_N3` and represents three-digit ISO 3166-1
  numeric / UN M49-compatible metadata. Invalid source-specific shapes are
  omitted rather than stored in an ISO field.
- Playable display names and aliases are normalized with Unicode decomposition,
  case folding, punctuation removal, and whitespace collapse. A normalized
  alias may not resolve to multiple playable entities unless an explicit local
  policy exception is added.
- Natural Earth `Dependency` entities normalize to `dependency`; non-sovereign
  `Country` records with owner notes normalize to `territory`; disputed,
  indeterminate, self-administered, and claimed entities normalize to
  `disputed`; Antarctica and lease-like entities normalize to `special`.
  Overrides are stored in `src/data/overrides/`, not in click handlers.
- Representative points use the typed `{ lon, lat }` form and are converted to
  GeoJSON `[longitude, latitude]` order at geometry boundaries. The current
  values use `method: 'source-label'` because they come from Natural Earth
  `LABEL_X`/`LABEL_Y`, not manual curation.
- Prompt flags use local static SVG paths. Prompt 005B-B maps 239 entities to
  selected 4x3 SVGs from `flag-icons@7.5.0` under
  `public/assets/flags/4x3/`. Nineteen entities without a reliable local
  entity-specific flag use documented category fallback icons under
  `public/assets/icons/`.
- `flagPath` is the prompt-display asset, `iconPath` is the category fallback
  used if a prompt flag fails to load, and `flagMappingRationale` documents the
  mapping decision. `flagFallbackReason` is required for fallback use.
- Prompt UI resolves public asset URLs through the lightweight
  `src/lib/assets/publicAssetUrl.ts` helper. It must not import
  `src/data/flags/resolveFlag.ts` or flag override JSON merely to render an
  image URL; `resolveFlag.ts` remains data-mapping and preparation support.
- No emoji flags, Unicode regional indicator flags, external flag URLs, flag
  CDN, runtime flag API, or runtime Wikipedia fetch/scrape are allowed.

`npm run validate:data` is the local data gate. The typed validator verifies
metadata completeness, stable/source identity, optional code formats, alias
collisions, metadata/geometry/property parity, Polygon and MultiPolygon
coordinate structure, coordinate ranges, minimum ring length, ring closure,
representative points, category/pool rules, fallback references, local
flag/icon paths, flag source/license manifest, flag mapping rationale, fallback
reasons, imported flag SVG SHA-256 parity, unsafe/external SVG content, no
emoji flags, no external flag URLs/APIs, no bulk SVG imports into JavaScript,
Antarctica policy, manifest counts, detail/source limitations, and the pinned
raw-source checksum.
Errors identify the entity or geometry and fail the command. A representative
point outside its geometry is currently a warning because a source label for a
multi-part entity may intentionally sit between land parts; warnings remain
visible until reviewed or curated.

### Canonical-data foundation

`scripts/prepare-canonical-data.ts` builds
`src/data/canonical/canonical-data.json` from the processed geography records,
processed GeoJSON, source manifest, raw Natural Earth snapshot, and explicit
flag source manifest. The canonical dataset is currently a foundation layer for
the upcoming mode/settings system; it does not replace the runtime game state
or UI in this batch.

The canonical dataset separates concerns that the runtime data previously kept
close together:

- canonical entities and political taxonomy;
- source geometry feature references;
- entity-to-geometry bindings with display, hit-target, and label-support
  purposes;
- representative points for label, focus, feedback, and fallback hit-target
  use;
- geographic region assignments separate from political relationships;
- explicit flag asset records and entity flag bindings;
- per-mode capability requirements, eligibility/exclusion reason records,
  difficulty profiles, and deterministic progression plans;
- storage and stale-ID migration policy.

`src/data/canonical/storageMigration.ts` defines the independent storage schema
and canonical data versions, plus migration helpers for one-to-one redirects,
merges, retirements, split-review cases, stale modes, stale subjects,
unambiguous legacy display-name keys, ambiguous display-name keys, and invalid
records. Previous-error identity is modeled as
`modeId + subjectKind + canonicalSubjectId + optional promptVariant`, not as a
display label or source ID.

Capital places are generated from the pinned local Natural Earth Populated
Places 1:10m v5.1.1 snapshot at
`src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson`.
`ADM0CAP` and `CAPALT` point features become canonical capital places and
assignments. Coordinates come from `LONGITUDE`/`LATITUDE` and point geometry;
English/French labels come from `NAME_EN`, `NAME`, and `NAME_FR`; aliases come
from `NAMEASCII`, `NAMEPAR`, and `NAMEALT`; roles and temporal/prompt policy
come from `CAPIN`, `ADM0CAP`, and `CAPALT`.

Capital identity is frozen by the reviewed local registry
`src/data/canonical/capital-id-registry.json`. The generator reads this registry
and fails if a selected capital source feature lacks a reviewed mapping. It does
not mint persistent capital IDs from row order, `ADM0_A3`, source/display names,
English/French labels, ISO codes, filenames, or array indexes. Registry source
feature keys are binding metadata only; the persistent IDs are opaque
`geo-cap-place-[12 hex]` and `geo-cap-assignment-[12 hex]` values. Legacy
generated IDs are retained only as migration/review evidence.

The current canonical dataset includes 214 capital places and 214 capital
assignments. Historical and claimed capital records remain in the model but are
excluded from current modes. Multiple-current-capital entities are warning
records and are excluded from single-answer country-to-capital mode unless a
future role-qualified or multi-answer prompt explicitly supports them. The
canonical generator must never choose a capital by source row order.

Capital places are independent from entity-capital assignments. The model and
validator allow a reviewed shared capital place to have multiple current entity
assignments, but `capital_to_country` must exclude that subject with
`shared-capital-place-requires-multi-answer` until a future reviewed
multi-answer or disambiguated prompt policy exists. This prevents row-order
resolution for shared capitals.

Canonical validation is integrated into `npm run validate:data`. It rewrites:

- `logs/canonical-foundation/coverage-report.json`;
- `logs/canonical-foundation/coverage-report.md`.

Both reports come from the same validation result and include acceptance gates,
coverage totals, mode eligibility, difficulty/progression counts, storage
migration fixture coverage, and record-level issues.

## 6. Geographic edge cases

Disputed territories must be modeled explicitly. The default MVP should use one consistent boundary source, disclose that boundaries follow the selected dataset, and use neutral country-or-territory/entity wording. Do not mix conflicting political views silently or present the source classification as a sovereignty judgment.

Small islands and microstates require minimum-click usability. The map now adds
a locally derived representative-point circle for every playable entity and
includes that layer in rendered-feature picking. If rendered-feature picking
misses by a few pixels, the map adapter uses a bounded nearest
representative-point fallback before returning no entity. Polygon geometry
remains authoritative for validation and rendering; the point layer is an
explicit local click aid linked to entity IDs.

Overseas territories must not be merged into sovereign states unless the
selected pool says so. In Countries + dependencies and All, dependencies and
territories resolve to themselves. In Countries, a disabled dependency,
territory, disputed, or special entity may resolve to its configured local
fallback owner/parent only when that fallback is enabled in the selected pool.
France, Denmark, Netherlands, United Kingdom, United States, Australia, New
Zealand, China, and other owner relationships are metadata/config concerns, not
click-handler branches.

Countries with multiple polygons must preserve all polygons and compute validation across the entire MultiPolygon.

## 7. Click validation

The map click produces a longitude/latitude and, where possible, a rendered feature ID from the country layer. The fast path should use MapLibre feature picking from the rendered layer. The safe path should validate using `booleanPointInPolygon` against the target country's geometry.

Correctness and interaction rule:

1. Player clicks on map.
2. Map adapter returns the exact `{ lon, lat, clickedFeatureId? }`; the point
   marker and selected entity appear without scoring.
3. Check answer or Enter submits only when a selection is pending. Auto-submit
   is a separate opt-in setting.
4. The app resolves the clicked rendered entity through the selected pool. If
   the clicked entity is disabled in that pool, the generic resolver may use
   configured `fallbackOwnerId` or `fallbackParentId`. If no valid fallback
   exists, the click remains unresolved.
5. Game engine checks the resolved `clickedFeatureId === targetCountryId` when
   available. If it is missing, wrapped longitude is normalized before
   point-in-polygon.
6. Committed validation is the answer-disclosure boundary. Before validation,
   the active surface does not render or announce answer-derived names or the
   selected entity name. Correct feedback does not render a visible success
   sentence in the bottom action dock; map highlight/animation and visually
   hidden accessible status remain. Wrong feedback retains the exact point.
   Correct-target geometry, distance, and labels are revealed only after a
   committed wrong answer when the active reveal policy permits disclosure.
7. Next or Enter advances. Auto-advance is a separate opt-in setting.

MapLibre renders world copies so drag panning can cross the antimeridian
repeatedly. Rendered-feature picking works on the copies, while pure geometry
fallback and distance normalize longitude to `-180..180`. The E2E suite crosses
a world boundary and selects the target afterward.

The selected point is represented by a small neutral crosshair DOM marker. It
remains editable until validation starts, then the coordinate is locked and a
result may commit only once. Wrong feedback shows the existing formatted
distance beside the clicked coordinate and keeps that label geographically
anchored during pan, zoom, resize, and rotation.

The anchor is the clicked geographic coordinate stored in game state as
`selection.coordinate` and then in `AnswerResult.clickedPoint`; it is not a
fixed projected screen pixel. `CountryMap` renders a MapLibre DOM marker with
`Marker#setLngLat([lon, lat])` and places the distance label inside that
marker. MapLibre reprojects the marker continuously as the map pans or zooms.
The dashed connector is a GeoJSON `LineString` source from the clicked
coordinate to `AnswerResult.nearestPoint`, and the correct-target label is a
separate MapLibre marker anchored to that same nearest/correct point. The
`data-*` screen-position attributes used in tests are diagnostics only and are
not the source of truth for feedback positioning.

The current default reveal policy also shows one correct-target outline/marker,
one dashed connector, and one coordinate-anchored correct-name label after
validation. A single feedback policy seam, `showCorrectAfterMistake`, can be
set to `false` by tests or a future reviewed setting to suppress the correct
target and distance overlay without another map refactor.

## 8. Distance calculation

For map geometry targets, distance is calculated from the clicked WGS84 point
to the nearest point on the target Polygon/MultiPolygon boundary. A click
inside the geometry is correct and stores zero distance. When the click is
outside the target, `distanceToCountryGeometry()` checks every polygon ring
segment, adjusts longitudes to the nearest wrapped world copy, projects the
nearest lon/lat point on each segment in longitude/latitude space, and uses
Turf's geodesic distance helper to pick the nearest candidate. The raw result
is stored in metres and kilometres on `AnswerResult`; displayed text is rounded
through `formatDistanceKm()` only when reveal policy permits disclosure.

For point-target questions, the question must provide an explicit point target
and acceptance radius, and the geodesic distance is calculated directly to that
point. Representative points are audited data for focus/labels/fallback hit
targets; they are not silent distance fallbacks for geometry questions.

The current geometry distance is exact for the app's chosen discrete polygon
vertices/ring segments and Turf's spherical/geodesic distance model. It is not
a legal or survey-grade boundary measurement: Natural Earth simplification,
ring vertex density, source boundary policy, and the nearest-point projection
in longitude/latitude space can make the displayed rounded distance approximate
for highly detailed coastlines, very small islands, polar areas, or disputed
boundaries.

## 9. Game state

Game state is explicit about setup, selection, validation, progression, and
termination:

```ts
interface GameState {
  status:
    | 'setup'
    | 'question-active'
    | 'answer-pending'
    | 'ready-for-next'
    | 'complete';
  categoryId: 'countries';
  config: GameConfig;
  currentRound: Round | null;
  roundIndex: number;
  answeredCountryIds: string[];
  score: number;
  streak: number;
  bestStreak: number;
  errors: number;
  selection: MapAnswerInput | null;
  lastAnswer: AnswerResult | null;
  startedAtMs: number | null;
  completedAtMs: number | null;
  deadlineMs: number | null;
  endReason: GameEndReason | null;
}
```

Historical note: the earlier number/time/sudden-death UI has been superseded by
the six canonical session policies. Fixed and Progressive use selected
question counts bounded by mode-specific eligible questions; Time Attack uses a
deadline; Sudden Death ends on the first committed mistake; Unlimited cycles
pools; Training is unscored/untimed. Optional mistake limits are not active in
the current `EffectiveSessionConfig`. Active-session reload resume is disabled
for the shared-mode rollout; setup preferences and completed summaries are
persisted separately.
(schema v2 after Prompt 005B),
category compatibility checks, record-ID validation, timer timestamps, selected
pool/order, current index, score, streak, best streak, errors, selection and
last-answer state. Completed games are not persisted as resumable active games.
Invalid JSON, stale saves, incompatible versions, missing records, completed
saves, and structurally invalid game states are discarded safely so setup can
restart without crashing.

Every game mode tracks elapsed time from `startedAtMs`. Number and sudden-death
games display elapsed time only. Time-limit games additionally preserve the
deadline behavior and show remaining time. Completed games retain
`completedAtMs` so the end summary can show total time before the player starts
a new session.

The current gameplay surface separates status, prompt, and action controls
without reserving permanent header/footer layout space. A floating top session
HUD contains, in order, Exit, the session badge, progress, score, and timer. A
separate top map overlay renders the question cue and local flag/fallback icon.
A compact floating bottom action dock renders only the passive status or
primary action for the current phase: pre-selection, selected-but-unvalidated,
validating, correct, wrong, or next-question. Exit is immediate only for a
pristine session; otherwise it opens a guarded confirmation dialog and does not
commit unvalidated or pending results. When the dialog opens, focus moves to
the “Keep playing” button. Escape or Keep playing cancels and restores focus to
the Exit button while resuming the paused transient action if one was in
flight. Confirming Exit cancels timers/delayed callbacks, clears transient map
and validation state, discards the incomplete active run without writing a
completed-session summary, and returns to the setup screen with the latest
setup draft. Map rendering still owns no game rules.

## 10. Performance strategy

The map should render country polygons as MapLibre sources and layers, not as React DOM nodes. React should manage UI state around the map, not polygon rendering.

Initial GeoJSON can be loaded once for countries. For future categories, use lazy category loading. Keep raw datasets separate from processed app-ready datasets. Processed geometry should be simplified appropriately for web display while preserving topology and recognition.

`data/categories/countries.ts` caches the in-flight/resolved dataset promise by
fetch function and removes failed requests so retry remains possible. This
prevents React development Strict Mode from downloading the 11.35 MB GeoJSON
twice while preserving the application retry path. The pre-deployment browser
test asserts one app-level GeoJSON request across multiple answers.

Click detection should prefer rendered feature picking. Turf point-in-polygon should be used as a correctness fallback or testable validation path, not as a heavy operation against every polygon on every click.

Highlighting should update feature state or a dedicated highlight layer filtered by stable feature ID. Do not mutate the entire GeoJSON object for each answer.

Animations should be lightweight CSS transitions or map layer paint changes. Avoid expensive layout changes during map movement.

Implemented Prompt 005B-B measurements: processed 1:10m geometry is
approximately 11.35 MB uncompressed and is emitted as a separate Vite asset.
The imported local flag SVG set is 1,637,155 bytes across 239 files; the largest
source SVG is `rs.svg` at 181,634 bytes. These exceed the initial flag-asset
budget but are documented in `src/data/flags/flag-source-manifest.json` because
the assets are static public SVGs requested by path and are not bundled into
initial JavaScript. `npm run check:assets` reports these values and verifies no
inline flag SVG content appears in the build JavaScript. The initial
application JavaScript remains separate from the flag files. MapLibre and the
map adapter are lazy-loaded in a separate chunk. The MVP uses a local blank
style with country layers and no third-party tile requests.

Pre-deployment interaction evidence confirms a single canvas/source lifecycle,
responsive zoom and pan, filter-based target/clicked highlights, no GeoJSON
reload between answers, and no console, page, or failed-response errors during
the tested correct/wrong/progression flow. The MapLibre chunk remains above
Vite's 500 KB uncompressed warning threshold, but is isolated behind the lazy
map boundary; no heavier optimization is justified before deployment metrics.

The representative-point hit layer is derived once with `useMemo`, shares the
existing local records, and does not reload or mutate the country GeoJSON.
Selection and optional reveal visuals continue to update through layer filters;
only the clicked-point DOM marker and optional correct-target reveal marker are
recreated per relevant state change.

## 11. Scalability strategy

One million monthly players mostly creates operational scale, not heavy computational scale, if the MVP is static-client-first. The early product should avoid backend dependency. Static hosting plus CDN-cached assets can serve the MVP efficiently.

Backend should be introduced only when features require it: accounts, leaderboards, progression sync, classroom analytics, user-generated sets or multiplayer.

Future deployment strategy:

- static frontend behind CDN;
- versioned data assets with cache headers;
- backend only for authenticated/progression features;
- analytics with privacy discipline;
- server-side validation only for competitive/leaderboard modes.

### First-deployment boundary

The approved first-release path is direct, preview-first Vercel CLI `54.15.1`
from the VS Code terminal. It does not require GitHub or CI. Root `vercel.json`
declares Vite's `npm ci` install, `npm run build`, and `dist` output; rewrites
client-side paths to `index.html`; caches hashed `/assets/` immutably; revalidates
root HTML; and applies baseline nosniff, referrer, framing, and permissions
headers. Vercel local link metadata stays under ignored `.vercel/`.

The local folder is linked to `geography-app`, but linking is not a deployment.
Preview creation must use `--target=preview` explicitly. In the actual no-Git,
agent-driven CLI flow, bare `deploy --logs` unexpectedly selected production
despite no `--prod` flag, so default target inference is no longer accepted.
Hosted route/MIME/cache/header/log verification, production acceptance, and
recovery remain explicit gates. GitHub/Vercel Git integration remains an
optional later automation path, not part of the active workflow.

The Iteration 004.1 preview was created successfully with explicit
`--target=preview`. Vercel inspection reports `target: preview` and `Ready`.
Protected `vercel curl` checks confirm root and `/play/countries` return the SPA
HTML with revalidation and security headers; hashed JavaScript/CSS and local
GeoJSON return 200 with immutable caching and correct MIME types. SHA-256
comparisons prove the hosted app bundle, lazy map chunk, and GeoJSON are
byte-identical to the locally validated `dist` assets. Deployment protection
remains enabled, so unauthenticated Chromium correctly reaches Vercel login;
runtime gameplay evidence remains the passing local Playwright suite until
production or an approved protected-browser access path is available.

## 12. Testing architecture

Unit tests:

- round generation;
- pool membership and fallback resolution;
- answer validation;
- scoring;
- point-in-polygon wrappers;
- distance formatting;
- data schema validation, including local icons and Antarctica policy.

Integration tests:

- loading country category;
- mapping entity metadata to geometry;
- verifying pool counts, Antarctica metadata/geometry, and local icon paths;
- answer flow from click event to feedback state.

E2E tests:

- app loads locally;
- setup exposes Countries, Countries + dependencies, and All pools;
- setup defaults to all playable entities and starts configured modes;
- new games shuffle question order and preserve a compatible saved order after
  reload;
- click selection remains pending until Check answer/Enter;
- selected entity names and answer-derived names stay out of the visible and
  accessibility trees before committed validation;
- correct feedback stays generic without a standalone correct-answer panel;
- wrong feedback preserves the clicked point, exposes coordinate-anchored
  distance, and covers the correct-target reveal policy both on and off;
- Next/Enter, auto-submit, and auto-advance follow the explicit state phases;
- fixed, Time Attack, sudden-death, unlimited, training, and progressive
  policies work through the shared session state machine;
- active mistake-limit termination is not part of the current
  `EffectiveSessionConfig`;
- elapsed time starts with an interactive question and appears in summaries;
- zoom, pan, horizontal world crossing, and post-wrap feature picking work;
- the map keeps one canvas and the app performs one GeoJSON data request.

## 13. Future category plugin pattern

Each category should provide:

```ts
interface GameCategory<TPrompt, TEntity> {
  id: string;
  label: string;
  loadData(): Promise<CategoryDataset<TEntity>>;
  createPrompt(entity: TEntity): TPrompt;
  validateAnswer(input: PlayerInput, target: TEntity): AnswerResult;
  getHighlightTarget(entity: TEntity): HighlightInstruction;
}
```

Countries should be the first implementation. Do not generalize beyond this interface until the country MVP is stable.

## 14. Implemented MVP flow

1. `data/categories/countries.ts` loads the emitted GeoJSON once and pairs it
   with normalized metadata using stable IDs.
2. `features/game/` creates deterministic unique rounds and owns state
   transitions.
3. `features/map/CountryMap.tsx` renders GeoJSON layers, captures clicks, and
   emits normalized longitude/latitude plus a rendered feature ID when present.
4. `features/game/answer.ts` uses the feature-ID fast path and Turf
   point-in-polygon fallback, then calculates nearest-geometry distance for
   geometry wrong answers or explicit point-target distance for point targets.
5. `features/scoring/` calculates points/streaks; `features/feedback/` produces
   display metadata; React coordinates them without moving rules into UI code.
6. Feedback waits for Next/Enter by default. Optional auto-advance uses a short
   tone-specific delay; selected/correct layers and the exact point remain
   visible until progression.
