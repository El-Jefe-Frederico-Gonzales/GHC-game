# Data and Asset Provenance — Geography App

Date created: 2026-06-25

This document is the GitHub/Vercel transition provenance index. It complements
the more detailed records in `docs/data/`.

## Approval summary

All listed runtime data/assets are local repository files. No runtime external
map service, tile service, geography-data service, flag API, CDN flag source,
Wikipedia fetch, backend, authentication, analytics, or environment variable is
required.

Unresolved deployment-rights blocker: none identified for the current private
transition candidate. Keep the repository private unless the user explicitly
approves public visibility and reviews redistribution expectations again.

## Source and runtime assets

| Path | Provider/source | Version/date | License/rights | Modifications | SHA-256 / integrity | Runtime use | Approval |
|---|---|---:|---|---|---|---|---|
| `src/data/raw/natural-earth-5.1.1-10m/ne_10m_admin_0_countries.geojson` | Natural Earth Admin 0 – Countries 1:10m | 5.1.1 | Public domain | Local source snapshot | `239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255` | Source for generated map/entity data | Approved |
| `src/data/raw/natural-earth-5.1.1-10m/ne_10m_populated_places.geojson` | Natural Earth Populated Places 1:10m | 5.1.1 | Public domain | Local source snapshot for capital places | `ec29ca1f6f1c1b69417035e59853abfed93b656c6c2f9e316db8683d526bcb02` | Source for canonical capital data | Approved |
| `src/data/raw/natural-earth-5.1.1/ne_110m_admin_0_countries.geojson` | Natural Earth Admin 0 – Countries 1:110m | 5.1.1 | Public domain | Legacy local source snapshot retained for provenance | `6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f` | Not active runtime geometry | Approved legacy reference |
| `src/data/processed/countries.geojson` | Generated from Natural Earth 1:10m | Generated locally | Derived from public-domain source | Precision reduction and metadata normalization | `97485c4b7da442a385adae3d0fe5b8e66f9ba898eb15fb7db6b8657e6f56651d` | Runtime MapLibre GeoJSON | Approved |
| `src/data/processed/countries.json` | Generated from Natural Earth 1:10m and overrides | Generated locally | Derived from public-domain source and local metadata | Normalized app metadata | `08e7a49294c587ed0fb5d85466da4e0af825207336b99f4e97da6c6b55361e18` | Runtime game/entity metadata | Approved |
| `src/data/canonical/canonical-data.json` | Generated from processed geography, Natural Earth populated places, flag manifest, local registries | Generated locally | Mixed local metadata and public-domain/MIT source metadata | Canonical identity/capability model | `b16eb61771d0c686bd0dd81615f132b482c10672f3c309278e822e9193f5d8b7` | Runtime/future-mode canonical support | Approved |
| `public/assets/flags/4x3/*.svg` | `flag-icons@7.5.0` | Imported 2026-06-24 | MIT | Selected mapped 4x3 SVGs copied locally | Manifest per-file SHA in `src/data/flags/flag-source-manifest.json`; aggregate list SHA `2edb6484f26624e113b98b182a8f1b5e9b34ac9c1cb4021123c7bd644b4e2fe5` | Runtime local flag images | Approved with MIT notice |
| `docs/data/FLAG_ICONS_LICENSE.txt` | `flag-icons@7.5.0` | 7.5.0 | MIT | License notice copy | `8f1195d55a2fd315a07d812328470ca9ba2abb78c8d317ff19619d5125e00cea` | Source license notice | Required |
| `public/assets/icons/*.svg` | Local project fallback icons | 2026 local | Project MIT code/assets unless superseded by future art decision | Category fallback symbols | Validated by asset checks | Runtime local fallback icons | Approved |
| `public/assets/cartography/relief-pilot.png` | Natural Earth I with Shaded Relief and Water (`NE1_LR_LC_SR_W`) | Source sidecar version 2.0.0, source ZIP observed 2021-09-08 | Public domain | Offline Web Mercator resampling to optimized PNG | `e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094` | Optional local static relief underlay | Approved |

## Generated-data commands

```bash
npm run prepare:data
npm run validate:data
npm run check:assets
```

`npm run prepare:data` regenerates app-ready geography and canonical data.
`npm run validate:data` validates data/model gates and writes ignored local
coverage reports under `logs/`. `npm run check:assets` validates local asset
budgets, hashes, and relief projection metadata.

## Redistribution notes

- Natural Earth vector/raster data is public domain and attribution is retained
  in docs/UI wording as “Made with Natural Earth”.
- `flag-icons` is MIT licensed; the license notice is retained.
- The application code license is the repository `LICENSE` file.
- Do not publish raw downloaded Natural Earth ZIP/GeoTIFF/DEM source rasters.
  The repo includes only the optimized runtime relief PNG and documented
  preprocessing script.
