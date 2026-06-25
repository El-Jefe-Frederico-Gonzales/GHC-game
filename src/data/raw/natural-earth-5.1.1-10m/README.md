# Natural Earth 1:10m sources

Sources:

- Natural Earth Admin 0 – Countries, version 5.1.1, 1:10m.
- Natural Earth Populated Places, version 5.1.1, 1:10m.

Local files:

- `ne_10m_admin_0_countries.geojson`
- `ne_10m_populated_places.geojson`

Snapshot URLs used for this project:

- `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_admin_0_countries.geojson`
- `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/geojson/ne_10m_populated_places.geojson`

Local SHA-256:

- `ne_10m_populated_places.geojson`:
  `ec29ca1f6f1c1b69417035e59853abfed93b656c6c2f9e316db8683d526bcb02`

Project/source pages:

- `https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/`
- `https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/`

License/usage note:

- Natural Earth states that all raster and vector map data on its website are
  public domain. This project keeps the data local and displays the existing
  “Made with Natural Earth” attribution in the map UI.

Generation notes:

- `npm run prepare:data` converts this source into app-ready metadata and
  GeoJSON under `src/data/processed/`.
- `npm run generate:relief -- --source /tmp/.../NE1_LR_LC_SR_W.tif` creates
  the optional local relief underlay at
  `public/assets/cartography/relief-pilot.png` from Natural Earth 1:10m
  Natural Earth I with Shaded Relief and Water (`NE1_LR_LC_SR_W`, version
  3.2.0). This source is a pre-rendered cartographic product with land relief
  and Natural Earth ocean-bottom visual relief; it is not high-resolution
  scientific bathymetry.
  The raw source ZIP/GeoTIFF stays outside the repository; only the optimized
  runtime PNG is committed. See `docs/data/CARTOGRAPHY_ASSETS.md`.
- `scripts/prepare-canonical-data.ts` uses Admin-0 countries plus Populated
  Places `ADM0CAP`/`CAPALT` point features to build canonical capital places
  and capital assignments.
- Capital point coordinates come from Populated Places `LONGITUDE`/`LATITUDE`
  and point geometry. English/French capital labels come from `NAME_EN`,
  `NAME`, and `NAME_FR`.
- Capital roles are derived from the Populated Places `CAPIN`, `ADM0CAP`, and
  `CAPALT` fields. Historical/claimed capital records are retained but excluded
  from current single-answer modes.
- Capital-place and capital-assignment IDs are not generated from Natural Earth
  labels or row order. `scripts/prepare-canonical-data.ts` binds selected
  Populated Places rows through the reviewed frozen ID registry at
  `src/data/canonical/capital-id-registry.json`.
- The app uses the Natural Earth de facto boundary perspective neutrally as a
  dataset source, not as a sovereignty judgment.
- Prompt 005B uses this 1:10m source to improve small-island, dependency,
  Pacific, and Caribbean coverage compared with the previous 1:110m snapshot.
