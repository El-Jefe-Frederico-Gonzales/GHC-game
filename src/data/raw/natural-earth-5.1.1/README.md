# Natural Earth country source

Source: Natural Earth, Admin 0 – Countries, 1:110m, version 5.1.1.

- Dataset page: https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/
- Snapshot: `ne_110m_admin_0_countries.geojson`
- License: public domain
- Boundary perspective: Natural Earth de facto boundaries

The source snapshot is retained so processing is deterministic and auditable.
Run `npm run prepare:data` to rebuild the app-ready metadata, manifest, and
stripped GeoJSON under `src/data/processed/`.

The 1:110m scale is suitable for a lightweight world overview but omits or
heavily simplifies some microstates and small islands. This limitation is
explicit for the MVP and should be revisited with 1:50m or 1:10m geometry plus
tiny-country interaction support.
