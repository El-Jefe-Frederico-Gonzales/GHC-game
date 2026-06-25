# Next Steps — Geography App

Date updated: 2026-06-25

## Current transition action

Geography App 3.0 is now in GitHub/Vercel transition preparation with status
`TRANSITION_PENDING`.

Codex has inspected the local repository and found no existing `.git`
directory, remote, branch, tag, or Git history in the project folder. A
pre-transition source snapshot was created outside the repository before
cleanup. Local cleanup, documentation, CI file creation, production-preview
smoke, registry audit, validation, and local Git initialization have been
completed or are being completed as part of this transition checkpoint.

The next external gate requires explicit user direction: the exact GitHub
owner and repository name must be identified and verified before Codex creates
or connects a remote. Do not create a remote under an inferred account or
organization.

After the local baseline commit, continue with:

1. choose/verify GitHub owner and empty repository;
2. push `main` without force;
3. verify local/remote SHAs;
4. clone into a clean sibling directory and rerun validation;
5. configure branch protection after CI succeeds;
6. import the GitHub repository into Vercel;
7. verify preview from the exact GitHub commit;
8. merge through protected `main`;
9. verify production from GitHub `main`;
10. update activation docs and declare GitHub authoritative only then.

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
the GitHub/Vercel transition preparation.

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

Finish the local GitHub/Vercel transition gates that do not require external
account authority:

- clean generated local artifacts;
- update repository workflow, deployment, provenance and notice docs;
- add GitHub Actions CI validation without Vercel deployment automation;
- run clean install, validation, tests, build, preview smoke, and post-build
  security/personal-path audits;
- initialize local Git and commit the publishable baseline.

Then stop until the user identifies the exact GitHub owner/repository and
authorizes external GitHub/Vercel actions.

## Do not start yet

- creating or connecting a GitHub remote under an inferred owner;
- pushing before local validation passes;
- production deployment;
- Vercel import/preview update before a verified GitHub repository exists;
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
