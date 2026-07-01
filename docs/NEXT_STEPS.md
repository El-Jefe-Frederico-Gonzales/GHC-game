# Next Steps — Geography App

Date updated: 2026-07-01

## Current transition state

Geography App 3.0 is now `ACTIVE — GITHUB MAIN AUTHORITATIVE`.

The normal workflow is now GitHub pull requests into
`El-Jefe-Frederico-Gonzales/GHC-game` with GitHub-connected Vercel preview and
production deployments. Local VS Code development remains supported, but local
folders are working copies rather than the source of truth.

Routine ZIP handoffs are retired. Use ZIP only as an emergency fallback when
GitHub access is unavailable or a reviewer explicitly asks for a local packet.

Verified activation facts:

- Repository: `El-Jefe-Frederico-Gonzales/GHC-game` (public).
- Vercel scope/project: `el-jefe-frederico-gonzales-projects/ghc-game`
  (`prj_pNJrOnZ55DYYnSxLkSBHNg30PaTx`).
- Preview PR #1 passed at deployment `dpl_6VSa5z1JmjfUZhHBJinGo5x6TnzF`, SHA
  `9324cbeb0698b2586c74d48edc066df2954c0407`.
- Production after PR #1 passed at deployment
  `dpl_4LNyvxG15jeaFFUDqJeuqC15tyxm`, SHA
  `39dd7cb8ab22f80976ad94aa927847fa9f7f8426`.

## Stabilized baseline carried into transition

Prompt E1 locally remediates the gameplay/terrain blockers from ChatGPT Prompt
E v2 review. Correct validation no longer renders a visible success sentence
in the bottom dock, while accessible aria-live feedback remains. Explicit exit
now discards incomplete runs and writes no completed-session summary. Visual
flag choices use neutral accessible names. The local/static cartography pilot
now uses a runtime PNG derived offline from Natural Earth's pre-rendered
shaded-relief product, itself based on real elevation-derived cartographic
data, and the output is a square Web Mercator raster rather than a crop-only
geographic image.

Enabled representative modes remain:

- mode 1 — `entity_name_to_map`: country/entity name → map selection;
- mode 4 — `entity_name_to_capital_text`: country/entity name → capital text
  answer;
- mode 10 — `entity_name_to_flag_choice`: country/entity name → visual local
  SVG flag choice.

Modes 2–3, 5–9, and 11–12 remain gated. No gameplay mode, data pool, flag
source, backend, remote map service, or public-mode availability changed during
the GitHub/Vercel transition/activation documentation work.

## Cartography pilot status

- Renderer: MapLibre GL JS.
- Projection: MapLibre Web Mercator.
- Runtime relief asset: `public/assets/cartography/relief-pilot.png`.
- Generator: `scripts/generate-relief-pilot.ts`.
- Source: Natural Earth 1:10m Natural Earth I with Shaded Relief and Water
  medium raster (`NE1_LR_LC_SR_W`), sidecar version 2.0.0, a pre-rendered cartographic
  product with land relief and ocean-bottom visual relief.
- Source ZIP SHA-256:
  `8e30c15d49bc73223a36eaeffc07fd49998e658e373a5498f276f5d26bfd1d0a`.
- Runtime output: 1,800 × 1,800 Web Mercator PNG, 4,919,478 bytes, SHA-256
  `e7f4d4e1110258df80ab454ebebc28ab0d38e4a8bf553547744693d0e33b1094`.
- Runtime gate: `src/config/cartography.ts`.
- Flat-map fallback: `window.__GEOGRAPHY_APP_CARTOGRAPHY__ = { reliefEnabled: false }`.
- Mobile/reduced-data behavior: lower opacity.
- Layer order: ocean background → optional relief → country fill → borders and
  gameplay layers → HUD.
- Click safety: relief is not in `queryRenderedFeatures()` click layers.

Offline preprocessing creates the optimized runtime PNG. The browser only
displays the static raster and performs no runtime elevation/bathymetry
calculation, hillshade generation, or reprojection. Raw source ZIPs, GeoTIFFs,
DEMs, and elevation grids are not committed.

## Next action for Codex

Use a feature branch and pull request for the next implementation or review
task. Keep Vercel deployment automatic through the GitHub integration. Do not
use routine local Vercel CLI deployment or routine ZIP packets.

## Do not start yet

- creating or connecting a GitHub remote under an inferred owner;
- pushing before local validation passes;
- direct production deployment outside the GitHub-connected workflow;
- Vercel import/preview update outside the verified GitHub repository;
- full 12-mode public rollout;
- separate Natural Earth bathymetry-only source;
- NOAA ETOPO 2022 or GEBCO preprocessing;
- raster tile pyramid;
- oceans, lakes, rivers, labels, or graticules;
- map data resolution changes;
- remote map APIs or hosted tile dependencies.

## Known risks and follow-ups

- The relief is Natural Earth's pre-rendered cartographic land/ocean visual
  relief. It remains a small static underlay, not an app-computed hillshade,
  interactive elevation model, or high-resolution scientific bathymetry model.
- The app still has known large build chunks from MapLibre and local data.
- The processed GeoJSON remains approximately 11.35 MB uncompressed.
- Existing documented flag SVG size warnings remain accepted because flags are
  static public assets and not bundled into JavaScript.
