# Canonical Data Foundation — Geography App

Date updated: 2026-06-24

## Purpose

This document records the local canonical-data foundation used by the shared
game-engine rollout. The foundation now supports the first representative
runtime modes while keeping the remaining canonical modes gated.

## Generated files

`npm run prepare:data` writes:

- `src/data/processed/countries.json`
- `src/data/processed/countries.geojson`
- `src/data/processed/country-manifest.json`
- `src/data/canonical/canonical-data.json`

`npm run validate:data` writes:

- `logs/canonical-foundation/coverage-report.json`
- `logs/canonical-foundation/coverage-report.md`

## Canonical ID policy

Canonical IDs are owned by the application and must be stable across source
label, source-code, and asset changes:

- entities: `geo-ent-*`
- source geometry references: `geo-geom-*`
- regions: `geo-region-*`
- flag assets: `geo-flag-*`
- capital places: frozen opaque `geo-cap-place-[12 hex]`
- capital assignments: frozen opaque `geo-cap-assignment-[12 hex]`

Natural Earth fields, ISO codes, M49-compatible numeric codes, Wikidata IDs,
display names, French names, capital names, SVG filenames, and source array
indexes are metadata or legacy redirect inputs only. They are not persistent
canonical IDs.

Capital-place and capital-assignment IDs are owned by
`src/data/canonical/capital-id-registry.json`. The generator reads the reviewed
registry and fails if a selected capital source feature is unmapped. Registry
source feature keys are source-binding metadata only; they are not persistent
gameplay/history IDs.

## Source bindings

The canonical dataset is generated from these local sources:

- processed entity metadata: `src/data/processed/countries.json`
- processed display/hit GeoJSON: `src/data/processed/countries.geojson`
- processed source manifest: `src/data/processed/country-manifest.json`
- raw Natural Earth source:
  `src/data/raw/natural-earth-5.1.1-10m/ne_10m_admin_0_countries.geojson`
- raw Natural Earth capital-place source:
  `src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson`
- local flag source manifest:
  `src/data/flags/flag-source-manifest.json`
- local flag overrides:
  `src/data/flags/flag-overrides.json`
- local entity overrides:
  `src/data/overrides/geography-entity-overrides.json`

Natural Earth Admin 0 – Countries 1:10m version 5.1.1 remains the active
geometry/entity source for this layer. It is public domain and follows Natural
Earth's de facto boundary perspective. The canonical layer records this as a
source policy; it does not make sovereignty claims.

Natural Earth Populated Places 1:10m version 5.1.1 is the local capital source.
The canonical generator imports point features where `ADM0CAP = 1` or
`CAPALT = 1`. Coordinates come from source `LONGITUDE`/`LATITUDE` and point
geometry. Preferred English/French capital labels come from `NAME_EN`, `NAME`,
and `NAME_FR`; `NAMEASCII`, `NAMEPAR`, and `NAMEALT` become input aliases when
present. Roles come from `CAPIN`, `ADM0CAP`, and `CAPALT`.
Detailed capital source policy is recorded in
`docs/data/CAPITAL_SOURCES.md`.

## Mode foundations

The current canonical foundation covers these planned mode IDs:

- `place_this_country`
- `place_this_capital`
- `country_to_capital`
- `capital_to_country`
- `flag_to_country`

Eligibility is per mode and every exclusion must have deterministic reason
codes. There is no global canonical `isPlayable` flag.

Runtime rollout status:

- enabled mode 1 — `entity_name_to_map`, backed by canonical
  `place_this_country` capability and the local Admin-0 geometry bindings;
- enabled mode 4 — `entity_name_to_capital_text`, backed by canonical
  `country_to_capital` eligibility and audited current capital aliases;
- enabled mode 10 — `entity_name_to_flag_choice`, backed by local flag
  bindings/equivalence keys and deterministic option generation;
- gated modes 2–3, 5–9, and 11–12 remain unavailable until their prompt
  renderers, ambiguity policies, data capabilities, and E2E tests are complete.

Current canonical eligibility counts remain:

- `place_this_country`: 257 eligible / 258 candidates;
- `place_this_capital`: 211 eligible / 214 candidates;
- `country_to_capital`: 183 eligible / 258 candidates;
- `capital_to_country`: 211 eligible / 214 candidates;
- `flag_to_country`: 238 eligible / 258 candidates.

## Capital policy

The canonical dataset now contains a local capital foundation:

- `capitalPlaces`: 214
- `capitalAssignments`: 214
- frozen-reviewed capital-place IDs: 214
- frozen-reviewed capital-assignment IDs: 214
- shared capital-place cases in current data: 0
- `place_this_capital`: 211 eligible / 214 candidates
- `country_to_capital`: 183 eligible / 258 candidates
- `capital_to_country`: 211 eligible / 214 candidates

Multiple-current-capital entities are explicit warning records and are excluded
from single-answer `country_to_capital` until the future mode engine can ask a
role-qualified or multi-answer prompt. Historical and claimed capital records
remain in the data model with `promptPolicies: ["excluded"]`; they must not leak
into current modes.

Capital data must not be inferred from row order, display strings, English-only
names, source-derived IDs, or unprovenanced sources. Shared capital places are
allowed only with explicit `shared-capital-place` policy. Single-answer
`capital_to_country` excludes shared places until a reviewed multi-answer or
disambiguated prompt policy exists.

## Storage migration policy

The canonical data version and storage schema version are independent.

Current constants live in `src/data/canonical/storageMigration.ts`:

- root storage key: `geography-app:root-state:v1`
- storage schema version: `1`
- canonical data version: `canonical-2026-06-24-foundation-v1`

Stale IDs must redirect, merge, retire, split-review, or quarantine. Valid
history must not be silently deleted merely because the canonical data version
changes. Migration tests cover renamed capital places, merged duplicate capital
places, split capital places requiring review, retired capital assignments,
changed capital-assignment targets, unknown capital records, and ambiguous
legacy records.

## Coverage reports

The machine-readable and human-readable reports come from the same validation
result and include:

- entities by political kind;
- active/retired/split-review counts;
- geometry and binding coverage;
- representative-point and region coverage;
- English/French label coverage;
- capital counts, ID stability status, shared-place cases, migration coverage,
  warnings, and blockers if any;
- flag asset/binding coverage;
- per-mode eligibility, exclusions, difficulty, and progression counts;
- storage migration fixture count;
- acceptance gates and record-level issues.

As of the shared game-engine batch, structural canonical validation passes and
G2, G6, and G13 remain passing. Modes 1, 4, and 10 are implemented as the
representative runtime rollout. The remaining nine modes still need ChatGPT
review before product enablement.
