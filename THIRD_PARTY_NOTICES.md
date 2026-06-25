# Third-Party Notices

Date created: 2026-06-25

This project is a static React + TypeScript + Vite app using local geography,
flag, and cartography assets.

## Natural Earth

Natural Earth vector and raster data is public domain.

Used locally:

- Admin 0 – Countries 1:10m, version 5.1.1.
- Populated Places 1:10m, version 5.1.1.
- Natural Earth I with Shaded Relief and Water 1:10m, source sidecar version
  2.0.0.

Runtime use:

- local GeoJSON map/entity data;
- local canonical capital/entity data;
- optional static local relief PNG underlay.

The app does not call a remote Natural Earth service at runtime.

## flag-icons

Selected 4x3 SVG flag assets were imported from `flag-icons@7.5.0`.

- Source: https://github.com/lipis/flag-icons
- License: MIT
- Local license copy: `docs/data/FLAG_ICONS_LICENSE.txt`
- Runtime use: local SVG images under `public/assets/flags/4x3/`

The app does not use emoji flags, external flag image URLs, a flag CDN, or a
runtime flag API.

## Runtime npm dependencies

The app uses open-source npm packages listed in `package.json` and locked in
`package-lock.json`, including React, MapLibre GL JS, and modular Turf
utilities. Dependency license review should be repeated before public
repository visibility if the project changes from private to public.
