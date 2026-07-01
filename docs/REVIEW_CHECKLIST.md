# Review Checklist — Geography App

Use this checklist at every iteration before approving changes.

## 1. Workflow compliance

- Did the session read `docs/PROJECT_CONTEXT.md` first?
- Did the session read the relevant architecture and handoff documents?
- Is the authority state correct: local-first before transition,
  `TRANSITION_PENDING` during GitHub/Vercel activation, or
  `ACTIVE — GITHUB MAIN AUTHORITATIVE` after activation?
- If GitHub/Vercel is active, are changes made through branches, pull
  requests, CI, and GitHub-connected Vercel deployments rather than routine
  ZIP handoffs or direct local deploys?
- Were GitHub operations avoided unless explicitly requested and scoped to the
  verified owner/repository?
- Before GitHub activation, was a handoff ZIP created when crossing
  ChatGPT/Codex? After activation, was ZIP avoided except emergency fallback?
- Is the ZIP stored under the prompt-specified local folder (`log/` for current
  validation handoffs, otherwise `logs/handoff-packets/`)?
- Does the ZIP exclude `node_modules`, build outputs, caches and unrelated generated files?
- Does the ZIP include `logs/test-output-latest.txt` with raw commands, output,
  and exit statuses?
- When local Git metadata is absent, were all changed/new paths supplied with
  `--file` and removed paths supplied with `--deleted`?
- For deployment work, did planning cause no external action?
- Are preview creation and production deployment separate explicit approval
  gates with verification between them?
- Is GitHub still optional unless the user explicitly selected that route?
- After GitHub activation, are routine ZIP handoffs disabled except emergency
  fallback?
- Does CI validate without adding a GitHub Actions Vercel deployment workflow?
- Does Vercel deploy from the connected GitHub repository rather than ZIP or
  routine local CLI upload?
- Is `vercel.json` aligned with the actual router: no SPA rewrite for a
  root-only app, rewrite only for reviewed history-routing deep links?
- For local gameplay iterations, was deployment avoided unless separately
  authorized?

## 2. Documentation quality

- Was at least one persistent document updated?
- Is `docs/PROJECT_CONTEXT.md` current?
- Is `docs/ARCHITECTURE.md` consistent with implementation?
- Are important decisions recorded in `docs/DECISIONS.md`?
- Is `docs/CHANGELOG.md` specific and factual?
- Is `docs/NEXT_STEPS.md` actionable?
- Is `docs/HANDOFF.md` clear for the next tool?
- Is `logs/latest-review-summary.md` updated?
- Is the documented Node version compatible with `package.json` and `.nvmrc`?

## 3. Architecture consistency

- Is map rendering separate from game logic?
- Is data loading separate from UI components?
- Are geospatial utilities pure and testable?
- Is scoring separated from validation?
- Is feedback/animation separated from answer correctness?
- Are future categories possible without rewriting the MVP?
- Are abstractions useful rather than premature?

## 4. Code quality

- Are there duplicate functions?
- Are there useless functions?
- Are there obsolete files?
- Are there unnecessary dependencies?
- Are module names clear?
- Are imports clean?
- Are types precise enough?
- Are edge cases handled explicitly?
- Is the code readable for future sessions?

## 4.1 Shared gameplay engine

- Are all 12 canonical modes defined in one declarative registry with stable
  semantic IDs and preserved numeric ordinals?
- Are only modes 1, 4, and 10 enabled in this rollout?
- Are modes 2–3, 5–9, and 11–12 explicitly gated with reasons instead of
  silently missing?
- Does every question use the shared immutable `Question` model?
- Are there exactly three answer-engine contracts: map selection, text input,
  and visual choice?
- Are prompt renderers represented as contracts rather than component-specific
  branches?
- Does the shared session state machine own scoring, timing, termination,
  answer commitment, and advancement?
- Is `SetupDraft` resolved into an immutable `EffectiveSessionConfig` before
  session start?
- Are hidden legacy controls accepted only at the draft boundary and absent
  from effective config?
- Are mistake limits absent from active `EffectiveSessionConfig` unless a
  future reviewed session policy adds them?
- Does setup validate Fixed and Progressive counts against mode-specific
  eligible questions, not raw pool size?
- Does setup display eligible question count for the selected mode, pool,
  Antarctica preference, and data capability?
- Does Progressive use deterministic ordered easy/medium/hard quotas and block
  insufficient tier capacity without repeats?
- Does Time Attack capture submit timestamps at validation action time and let
  the state machine adjudicate submit-versus-expiry races?
- Does explicit exit discard active/partially answered sessions without
  counting unanswered active questions wrong or writing completed-session
  summaries?
- Does returning to setup after explicit exit, restart, configure, or completed
  session settings preserve the latest setup draft rather than the startup-time
  draft?
- Are scored summaries appended only for real terminal completions in scored
  sessions with committed answers?
- Do zero-answer, pending-validation, feedback-state, and already-answered
  explicit exits write no completed summary?
- Does domain planning avoid `Math.random` and use deterministic seeded streams
  for entity order, prompt/capital variants, distractors, option order, and
  pool cycles?
- Does mode 4 use audited capital aliases and reject invalid/ambiguous answers
  without committing score, advancement, or Sudden Death?
- Does mode 10 use four local SVG options with unique flag equivalence keys?
- Are visual-choice submissions evaluated by current-question option ID, with
  stale/fabricated options invalid and noncommitted?
- Do visual-choice buttons avoid leaking entity names through accessible names,
  image alt text, title attributes, or sr-only labels before validation?
- Are shared/identical flag groups excluded or represented once per visual
  option set?
- Does map distance use the clicked WGS84 point and correct target
  geometry/point, not the wrong entity centroid or viewport center?
- Do wrong-answer reveal overlays use `AnswerResult.nearestPoint` for geometry
  targets rather than representative points?
- Are correct-target geometry, distance, and labels hidden unless the active
  reveal policy allows them?
- Are prompt icons controlled by prompt renderer/question data rather than a
  generic map-selection branch?
- Does `correct-count-v1` scoring apply consistently?
- Are setup preferences and completed summaries stored in versioned envelopes,
  while active-session resume remains disabled?

## 4.2 Cartography and map-layer pilots

- Does the active map renderer remain MapLibre GL JS unless a reviewed
  architecture decision says otherwise?
- Are optional cartography assets local static assets with documented source,
  generation, license, size, and fallback behavior?
- Does the relief/terrain layer, if present, sit below country fills and all
  gameplay highlights?
- Is the relief/terrain layer excluded from click-hit/query layers so it cannot
  intercept pointer events or resolve answers?
- Do relief docs clarify that the browser displays a static raster derived
  offline from Natural Earth's pre-rendered cartographic product, rather than
  computing hillshade from DEM data at runtime?
- Does the relief preprocessing record show an offline Web Mercator/EPSG:3857
  resampling step, square runtime dimensions, output SHA-256, and a check that
  would catch a future crop-only/equirectangular output?
- Do ocean/depth docs clarify that Natural Earth ocean-bottom visual relief is
  cartographic context, not high-resolution scientific bathymetry?
- Is a flat-map fallback available and testable?
- Are mobile or reduced-performance conditions handled by disabling or reducing
  underlay opacity?
- Do country fills, borders, hover/selected states, wrong/correct highlights,
  clicked markers, distance labels, connectors, and HUD remain readable above
  the underlay?
- Are representative points and labels still hidden unless the current
  gameplay/disclosure policy allows them?
- Does `npm run check:assets` report the pilot asset size and enforce budgets?
- Are large raw raster files, remote map APIs, hosted tile services, and tile
  pyramids avoided unless separately reviewed?

## 5. Data quality

- Do canonical entities use app-owned stable IDs rather than Natural Earth
  fields, ISO codes, names, capital names, flag filenames, or array indexes?
- Are source identifiers stored as optional metadata/provenance rather than
  identity?
- Are canonical entities, source geometry references, geometry bindings,
  representative points, regions, capital places, flag assets, capabilities,
  mode eligibility, difficulty, progression, and persistence migration kept as
  separate concepts?
- Does every geometry binding have explicit purposes and a single-answer policy?
- Are one-entity-to-many-geometry cases supported by schema even if current
  data remains one-to-one?
- Are shared/disputed/display-only geometry cases explicit rather than silently
  making multiple valid answers?
- Are geographic regions separated from political affiliation, and are
  territories/dependencies not automatically inheriting an administrator's
  continent?
- Is Antarctica represented as a continent region and, where current app
  behavior needs it, a special entity excluded from default country, capital,
  and flag modes?
- Are capital places separate from entity-capital assignments?
- Is the local capital source documented with version, retrieval identity,
  license, local path, and transformation rules?
- Do capital places use frozen opaque app-owned IDs from
  `src/data/canonical/capital-id-registry.json`, not generated IDs derived from
  Natural Earth row order, `ADM0_A3`, source/display names, English/French
  labels, ISO codes, filenames, or array indexes?
- Do capital assignments use frozen opaque app-owned IDs from the same reviewed
  registry, and do they remain stable if a label/source spelling/source row or
  role mapping changes?
- Does the canonical generator fail rather than mint a new ID when a selected
  capital source feature is missing from the reviewed registry?
- Do capital places include valid coordinates plus preferred English and French
  labels?
- Are capital places decoupled from entity assignments, with explicit
  `shared-capital-place` policy for any place assigned to multiple entities?
- Are capital aliases separate from display labels and checked for normalized
  collisions by locale and prompt context?
- Do capital assignments preserve multiple roles instead of flattening them
  into one string?
- Are current, historical, and claimed capital assignments explicit?
- Are historical or claimed capital assignments excluded from current modes?
- Are duplicate capital prompts, country-to-capital ambiguity,
  capital-to-country ambiguity, and multiple-current-capital cases excluded,
  disambiguated, or marked multi-answer without row-order selection?
- Do migration tests cover renamed capital places, merged duplicate places,
  split places requiring review, retired assignments, changed assignment
  targets, unknown records, and ambiguous legacy records?
- If a local capital source is ever missing again, do validators report
  `capital-source-missing` as a blocker rather than guessing capitals?
- Are preferred English and French labels present for every eligible entity and
  every promptable capital subject?
- Are alias collisions checked by locale and prompt context?
- Are mode capabilities and eligibility derived per mode with deterministic
  exclusion reasons, instead of one global `isPlayable` flag?
- Are mode-specific difficulty and progression plans complete, deterministic,
  versioned, and independent from localized alphabetical/source-array order?
- Do storage migrations keep storage schema version and canonical data version
  independent?
- Do stale IDs redirect, merge, retire, split-review, or quarantine without
  silent deletion?
- Do machine and human coverage reports come from the same validation result,
  and do they list acceptance gates, blockers, warnings, and approved
  exceptions?
- For current runtime compatibility records, do lower-case runtime IDs still
  match pinned source `ADM0_A3` values while canonical IDs remain app-owned?
- Are the three playable pools present with stable IDs `countries`,
  `countries_dependencies`, and `all`?
- Does Countries include only country-category entities?
- Does Countries + dependencies include countries, dependencies, and
  territories while excluding disputed and special entities?
- Does All include countries, dependencies, territories, disputed entities,
  special entities, and Antarctica?
- Is Antarctica visible/clickable, category `special`, and excluded from the two
  narrower pools?
- Are disputed entities excluded from Countries and Countries + dependencies?
- Does clicked disabled-entity resolution use metadata fallbacks rather than
  hard-coded click-handler cases?
- Are ISO alpha-2/alpha-3 and three-digit numeric/M49-compatible values treated
  as optional metadata rather than identity, with valid formats and no
  duplicates?
- Are playable aliases non-empty and unique after documented normalization, or
  covered by an explicit exception?
- Does every metadata `geometryRef` resolve to exactly one feature, with no
  orphan geometry and matching feature/property IDs?
- Are only valid Polygon/MultiPolygon geometries present?
- Are all coordinates finite `[longitude, latitude]` values in range?
- Does every polygon ring have at least four positions and close exactly?
- Does every playable entity have a valid representative point with an honest
  provenance method?
- Were off-geometry representative-point warnings reviewed and recorded?
- Do disputed/indeterminate/claimed source entities have explicit `disputed`
  status and source notes?
- Do dependencies/overseas territories have explicit `territory` status or a
  future reviewed sovereign reference?
- Does every included microstate have a representative point/click aid, and are
  omitted/simplified microstates documented in the manifest?
- Does every playable entity have a local `flagPath`/`iconPath`, valid
  `flagStatus`, mapping rationale, and an existing local asset?
- Do real flags live under `public/assets/flags/4x3/` as `.svg` files?
- Do imported flag SVG files match the SHA-256 hashes recorded in
  `src/data/flags/flag-source-manifest.json`?
- Does validation reject unsafe or externally dependent SVG constructs such as
  scripts, foreignObject, event handlers, javascript/data references, external
  href/url references, remote image references, and CSS imports while allowing
  namespaces and internal `#...` references?
- Do category fallbacks live under `public/assets/icons/` and include explicit
  `flagFallbackReason` metadata?
- Are `docs/data/FLAG_SOURCES.md`, `docs/data/FLAG_MAPPING_POLICY.md`, the
  flag source manifest, and the retained MIT license present and consistent?
- Do disputed and special entity flag mappings include neutral rationale notes
  where appropriate?
- Are emoji flags, Unicode regional indicator symbols, external flag URLs,
  flag CDNs/APIs, bulk SVG imports into JavaScript, and runtime Wikipedia
  dependencies absent?
- Do metadata, geometry, manifest counts, exclusions, and the raw-source
  checksum agree?
- Is raw data separated from processed app-ready data?
- Did `npm run prepare:data` and `npm run validate:data` run locally before
  review?

## 6. Performance

- Does the map pan smoothly?
- Does the map zoom smoothly?
- Is GeoJSON loaded once rather than repeatedly?
- Is the 1:10m GeoJSON payload size measured and documented?
- Are imported flag SVG counts, total size, largest SVG, and over-budget
  justifications measured by `npm run check:assets`?
- Are flags served as static public assets rather than bundled SVG contents in
  initial JavaScript?
- Does the prompt HUD import only a lightweight public-asset URL helper rather
  than flag mapping/override data?
- Are layer filters/feature states used instead of mutating whole datasets?
- Is point-in-polygon used narrowly, not against every polygon unnecessarily?
- Are React re-renders limited during map interaction?
- Are animations lightweight?
- Are data files reasonably sized for local development?

## 7. Tests

- Are pure game functions tested?
- Are pool membership and fallback resolver rules tested?
- Are geospatial utilities tested?
- Are data validators tested or planned?
- Is at least one integration path tested?
- Is an E2E smoke test present once UI exists?
- Do tests run locally?
- Are failures documented rather than ignored?
- Does the local dev server start with a recorded command and URL?
- Does the production build pass and serve its root/data assets locally?
- Does the browser smoke test cover zoom, pan, correct/wrong answers,
  highlighting, progression, one canvas, and one app-level GeoJSON request?
- Does browser coverage distinguish selection from validation, exercise Enter,
  both automation settings, every game mode, mistake exhaustion, and a world
  wrap with hit-testing afterward?
- Does browser or unit coverage verify shuffled question order, stable
  in-game order, active-session reload abandonment, invalid legacy saved-state
  discard, versioned setup/summary storage, and Time Attack timing?
- Does browser coverage verify the six dock states, double-validation
  protection, selected/correct name leakage, clicked-point distance anchoring,
  reveal policy off/on, guarded Exit behavior, and responsive overlay layout?
- Are browser console errors, page errors, and failed HTTP responses asserted
  empty during the smoke flow?

## 8. Product behavior

- Does a prompt appear?
- Does setup expose the three enabled representative modes plus the six
  canonical session policies?
- Does setup expose exactly Countries, Countries + dependencies, and All?
- Does every new game shuffle question order while preserving active order
  during the session?
- Does active-session reload abandon the active question without recording it
  wrong, and do legacy saved states get discarded safely?
- Does Time Attack show countdown timing and end correctly?
- Can the player zoom and pan?
- Can the player click a country or open water without submitting immediately?
- Does the exact clicked point remain visible through feedback?
- Before validation, are selected entity names and answer-derived names absent
  from the visible UI and accessibility tree except for the authored question
  clue?
- Do Check answer/Next and Enter follow the pending/feedback state correctly?
- Does a correct answer show positive feedback?
- Does a wrong answer show negative feedback?
- Does correct feedback stay generic rather than repeating the answer?
- Does wrong feedback show one anchored clicked-coordinate distance label, one
  correct-target outline/marker, one anchored correct-name label, and one
  dashed connector after validation when reveal policy is enabled?
- Is the distance label anchored to the clicked geographic coordinate rather
  than a stored projected screen coordinate?
- Does the distance marker follow the clicked coordinate during pan/zoom
  because MapLibre reprojects the marker?
- Is the current distance method documented as gameplay-grade geodesic
  distance to the nearest simplified target geometry segment, with known
  approximation limits?
- When the reveal policy is disabled, are the correct target, connector, and
  distance overlay all suppressed?
- Does the game progress to the next round?
- Does Exit return immediately only from a pristine session and otherwise use
  the confirmation dialog without committing unvalidated or pending answers?
- Does the exit dialog move focus to Keep playing when opened, restore focus to
  Exit when cancelled, support Escape to cancel, and cancel pending
  validation/advance callbacks on confirmed exit?
- Do auto-submit and auto-advance remain off by default and work independently?
- Can the map cross the dateline and still identify rendered features?
- Is the experience understandable without instructions?

## 9. Maintainability risks

- Did the change add complexity without current need?
- Did the change lock the project into one dataset or one renderer unnecessarily?
- Did the change bypass documented architecture?
- Are TODOs specific and actionable?
- Is technical debt recorded in `NEXT_STEPS.md` or `HANDOFF.md`?
