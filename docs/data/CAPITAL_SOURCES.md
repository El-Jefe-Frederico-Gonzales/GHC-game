# Capital Sources — Geography App

Date updated: 2026-06-24

## Active local source

- Source name: Natural Earth Populated Places
- Scale: 1:10m
- Version: 5.1.1
- Local file:
  `src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson`
- Snapshot URL:
  `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_populated_places.geojson`
- Local SHA-256:
  `ec29ca1f6f1c1b69417035e59853abfed93b656c6c2f9e316db8683d526bcb02`
- Source page:
  `https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/`
- License/usage: Natural Earth public domain.
- Import date: 2026-06-24.

## Transformation rules

`scripts/prepare-canonical-data.ts` reads the local Populated Places file
through `scripts/lib/canonical-foundation.ts`.

Capital source features are selected when:

- `ADM0CAP = 1`, or
- `CAPALT = 1`.

Each selected point that maps to a current canonical entity by frozen legacy
runtime ID becomes:

- one canonical capital place, with frozen opaque ID
  `geo-cap-place-[12 hex]`;
- one canonical capital assignment, with frozen opaque ID
  `geo-cap-assignment-[12 hex]`.

Frozen IDs are stored in the reviewed local registry
`src/data/canonical/capital-id-registry.json`. The source feature key in that
registry is binding metadata only; it is not the persistent gameplay/history
ID. The generator must fail if a selected source row is missing from the
registry. It must not mint persistent capital IDs from Natural Earth row order,
`ADM0_A3`, ISO codes, source/display capital names, English/French labels,
filenames, or array indexes. Legacy generated IDs are retained in the registry
only for migration and review evidence.

Capital place fields:

- coordinates: source `LONGITUDE`/`LATITUDE`, with point geometry as the same
  coordinate source;
- preferred English label: `NAME_EN`, falling back to `NAME` or `NAMEASCII`;
- preferred French label: `NAME_FR`, falling back only when the source lacks a
  French value;
- aliases: `NAME`, `NAMEASCII`, `NAMEPAR`, and `NAMEALT` when distinct.

Capital assignment fields:

- entity reference: canonical `geo-ent-*` ID;
- roles: derived from `CAPIN`, `ADM0CAP`, and `CAPALT`;
- temporal status: `current`, `historical`, or `claimed`;
- prompt policy: `primary`, `accepted-alternative`, `role-qualified`,
  `multi-answer`, `disambiguated`, or `excluded` as applicable.

## Ambiguity policy

The generator and validator must never choose an answer by row order.

Multiple-current-capital entities remain explicit assignment records. They are
excluded from single-answer `country_to_capital` with
`multiple-current-capitals-requires-qualified-prompt` until a future reviewed
mode can ask role-qualified or multi-answer prompts.

Historical and claimed capital records are retained for provenance and review,
but they use `promptPolicies: ["excluded"]` and must not enter current modes.

Duplicate normalized capital prompts are excluded or disambiguated before they
can become eligible single-answer subjects.

Capital places are decoupled from entity assignments. A single capital place
may be assigned to multiple entities only when its registry/generated canonical
record carries explicit `shared-capital-place` policy. Such a place is excluded
from single-answer `capital_to_country` with
`shared-capital-place-requires-multi-answer` until a future reviewed
multi-answer or disambiguated prompt exists.

## Current coverage

As of this correction:

- capital places: 214;
- capital assignments: 214;
- frozen-reviewed capital-place IDs: 214;
- frozen-reviewed capital-assignment IDs: 214;
- shared capital-place cases in current source data: 0;
- capital ID migration fixture cases: 14;
- `place_this_capital`: 211 eligible / 214 candidates;
- `country_to_capital`: 183 eligible / 258 candidates;
- `capital_to_country`: 211 eligible / 214 candidates.

Thirteen entities have multiple current capital assignments and are documented
warnings rather than blockers.
