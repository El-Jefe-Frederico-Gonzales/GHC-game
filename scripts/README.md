# Scripts

- `prepare-country-data.ts` deterministically converts the pinned Natural Earth
  source snapshot into normalized metadata, a source manifest, and stripped
  app-ready GeoJSON.
- `validate-data.ts` runs the typed geography validator in `scripts/lib/`. It
  validates source/stable identity, optional ISO and numeric/M49-compatible
  formats, normalized alias uniqueness, metadata/geometry/property parity,
  Polygon/MultiPolygon positions and rings, representative points,
  entity category and pool rules, fallback owner/parent references, Antarctica
  policy, local flag/icon paths, flag source/license manifest, flag mapping
  rationale, documented fallback reasons, imported flag SVG checksum parity,
  unsafe/external SVG content, absence of emoji flags and external flag
  URLs/APIs, absence of bulk SVG imports into JavaScript, absence of runtime
  Wikipedia dependencies, manifest parity, microstate/detail limitation
  documentation, generated-file metadata, and the raw-source SHA-256. Failures
  identify the affected entity or geometry or flag asset. Off-geometry
  source-label points are reported as reviewable warnings.
- `import-flag-assets.ts` copies selected local 4x3 SVG assets from an
  extracted `flag-icons@7.5.0` package into `public/assets/flags/4x3/`, writes
  `src/data/flags/flag-source-manifest.json`, and copies the MIT license into
  `docs/data/FLAG_ICONS_LICENSE.txt`. It does not install `flag-icons` as a
  dependency.
- `check-assets.ts` reports processed GeoJSON size, imported flag SVG totals,
  largest SVG, mapped/fallback counts, the optional relief pilot raster size,
  relief SHA-256/projection/dimension checks, total relief pilot asset size,
  and build JavaScript asset sizes. It fails only when a configured budget is
  exceeded without a documented justification or when the relief asset no
  longer matches the configured square Web Mercator output.
- `generate-relief-pilot.ts` creates
  `public/assets/cartography/relief-pilot.png` from an extracted Natural Earth
  1:10m Natural Earth I with Shaded Relief and Water medium raster
  (`NE1_LR_LC_SR_W.tif`). The source ZIP/TIFF must stay outside the
  repository. The script verifies the WGS84 `.prj` and `.tfw` sidecars,
  converts the local TIFF to a temporary PNG outside the repository, resamples
  through the nonlinear Web Mercator Y transform, and exports a single
  optimized square PNG. The browser only displays the static result; it does
  not perform runtime reprojection or elevation/bathymetry calculations.
- `create-handoff-packet.ts` creates ZIP review packets for the historical
  local-first workflow. During the GitHub/Vercel transition, routine ZIPs are
  deprecated after activation; use Git commits and pull requests as the normal
  review trail. ZIP packets remain emergency fallback only when GitHub is
  unavailable or a reviewer explicitly requests a local packet. Generated ZIPs,
  `logs/`, `log/`, local Vercel metadata under `.vercel/`, and `.env`/`.env.*`
  files are excluded from Git and packet contents.
- `logs/test-output-latest.txt` was the durable raw check-output convention for
  local handoffs. After GitHub activation, CI logs and Git commits become the
  normal validation evidence; local logs remain ignored generated artifacts.

Historical local-first packet examples:

```bash
npm run create:handoff -- \
  --all \
  --output logs/handoff-packets/2026-06-23_iteration-002_codex-to-chatgpt_initial-repo-review.zip
```

Create a later changed-files packet only when the folder is a local Git working
tree:

```bash
npm run create:handoff -- \
  --output logs/handoff-packets/YYYY-MM-DD_iteration-NNN_codex-to-chatgpt_description.zip
```

Without local Git metadata, explicitly name every modified/new file. Record any
removed path with repeated `--deleted` options:

```bash
npm run create:handoff -- \
  --file src/example.ts \
  --file docs/CHANGELOG.md \
  --deleted src/obsolete.ts \
  --output logs/handoff-packets/YYYY-MM-DD_iteration-NNN_codex-to-chatgpt_description.zip
```

With Git metadata, porcelain `-z` reports the destination of a rename/copy
before its source. The script includes that new destination and writes the
`source -> destination` mapping to
`review-metadata/renamed-or-copied-files.txt`. Actual deletions remain in
`review-metadata/deleted-files.txt`.

Rebuild and validate country data:

```bash
npm run import:flags -- /path/to/extracted/flag-icons/package
npm run prepare:data
npm run generate:relief -- --source /tmp/geo-relief-source-ne1/extracted/NE1_LR_LC_SR_W.tif
npm run validate:data
npm run check:assets
```

Run these commands after changing the raw source, processing rules, metadata,
geometry, local flag/icon assets, pool policy, fallback policy, or validation
policy.
The active Prompt 005B-A source is Natural Earth Admin 0 – Countries 1:10m,
version 5.1.1, under `src/data/raw/natural-earth-5.1.1-10m/`. `npm test`
includes focused fixtures that prove invalid codes, aliases, references, rings,
coordinates, categories, pools, flags/icons, and Antarctica policy fail. Prompt
005B-B uses `flag-icons@7.5.0` as the reviewed local SVG flag source and keeps
category icons as documented fallbacks only.
