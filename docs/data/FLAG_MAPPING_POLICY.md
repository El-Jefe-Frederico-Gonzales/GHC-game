# Flag Mapping Policy — Geography App

Date updated: 2026-06-24

## Scope

Prompt 005B-B adds real local SVG flag support for the current Natural Earth
Admin-0 1:10m entity model. The policy applies to the three current playable
pools:

- Countries
- Countries + dependencies
- All

The policy does not add runtime flag APIs, emoji flags, Unicode regional
indicator symbols, Wikipedia runtime fetching, or external map services.

## Mapping rules

1. The stable geography `entityId` remains authoritative.
2. ISO alpha-2 metadata maps to a lower-case `flagKey` only when the metadata is
   reliable and the matching local 4x3 SVG exists.
3. Non-ISO, disputed, special, or ambiguous entities use explicit overrides in
   `src/data/flags/flag-overrides.json`.
4. Dependencies and territories use their own local flags when a reliable local
   asset exists.
5. The app does not automatically use a sovereign, parent, or owner flag. Any
   such choice would require an explicit data override and rationale.
6. Antarctica uses the local `aq.svg` symbol from `flag-icons` and remains
   category `special`, playable only in All.
7. If no reliable entity-specific flag asset exists, the entity uses a
   documented local category fallback icon with `flagFallbackReason`.

## Generated metadata

`npm run prepare:data` writes flag metadata into
`src/data/processed/countries.json`:

- `flagPath`: static public path used by the prompt UI.
- `iconPath`: category fallback icon path used if a flag fails to load.
- `flagStatus`: `local` for real local SVG flags or `fallback` for documented
  category fallbacks.
- `flagKey`: lower-case flag key when `flagStatus` is `local`.
- `flagSource`: currently `flag-icons@7.5.0` when `flagStatus` is `local`.
- `flagFallbackReason`: required when `flagStatus` is `fallback`.
- `flagMappingRationale`: required for every playable entity.
- `flagNeutralityNote`: required/recommended for disputed and special entities.

The canonical foundation also writes explicit flag asset and entity-binding
records into `src/data/canonical/canonical-data.json`. Canonical flag asset IDs
use the app-owned `geo-flag-*` prefix. SVG filenames and ISO-derived flag keys
remain source metadata; they are not persistent identity.

## Disputed and special entities

Disputed and special entity symbols are neutral gameplay display symbols tied to
the current Natural Earth Admin-0 dataset. They are not sovereignty judgments.
Explicit overrides document the rationale for Kosovo (`xk`), Palestine (`ps`),
Western Sahara (`eh`), Taiwan (`tw`), Antarctica (`aq`), and other disputed or
special entities with reliable local assets.

When no reliable local flag asset exists, disputed and special entities use the
documented local fallback icon for their category. The fallback icon indicates
dataset/category handling only.

## Validation

`npm run validate:data` fails if:

- a playable entity has no flag asset and no documented fallback;
- a real flag path is outside `/assets/flags/4x3/`;
- a real flag path is not `.svg`;
- an imported real flag SVG does not match the SHA-256 checksum recorded in
  `src/data/flags/flag-source-manifest.json`;
- an imported real flag SVG contains unsafe active or externally dependent
  constructs such as scripts, `foreignObject`, event-handler attributes,
  `javascript:` or `data:` references, external `href`/`xlink:href` or
  `url(...)` references, remote image/source references, or CSS `@import`;
- a flag path uses `http://`, `https://`, a data URI, CDN path, or emoji flag;
- a fallback lacks `flagFallbackReason`;
- source/license manifest or flag source docs are missing;
- source code imports flag SVGs into the JavaScript bundle.

Validation allows SVG namespace declarations such as
`http://www.w3.org/2000/svg` and `http://www.w3.org/1999/xlink`, plus internal
fragment references such as `href="#id"`, `xlink:href="#id"`, and `url(#id)`.

`npm run check:assets` reports processed GeoJSON size, imported SVG size,
largest SVG, mapped flag count, fallback count, and build JavaScript asset size.
