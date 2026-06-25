# Public assets

Static assets for the local Vite app live here. Do not place large raw
geographic datasets here unless they are app-ready and intentionally served to
the browser.

These static assets are expected to be committed to Git during the
GitHub/Vercel transition because the deployed app has no external map, tile,
geography-data, or flag service dependency.

`assets/cartography/relief-pilot.png` is a generated, optimized runtime raster
derived offline from Natural Earth's pre-rendered Natural Earth I with Shaded
Relief and Water cartographic product. It is a square Web Mercator runtime
image source aligned to MapLibre's world bounds. Keep raw DEM files, GeoTIFFs,
terrain/elevation grids, and source ZIPs out of `public/`; only the static
browser asset belongs here.
