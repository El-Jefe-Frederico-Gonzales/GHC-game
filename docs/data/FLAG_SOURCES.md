# Flag Sources — Geography App

Date updated: 2026-06-24

## Active source

- Source name: `flag-icons`
- Source repository: `https://github.com/lipis/flag-icons`
- npm package: `https://www.npmjs.com/package/flag-icons`
- Imported version: `flag-icons@7.5.0`
- Imported asset style: 4x3 SVG
- Imported asset directory: `public/assets/flags/4x3/`
- Source manifest: `src/data/flags/flag-source-manifest.json`
- License: MIT
- License notice retained at: `docs/data/FLAG_ICONS_LICENSE.txt`

The SVG assets are local static files. The app does not use a runtime flag API,
flag CDN, emoji flags, Unicode regional indicator symbols, runtime Wikipedia
fetching, runtime Wikipedia scraping, or external map service for flag display.
The canonical-data foundation records these imported SVGs as explicit
`geo-flag-*` flag assets with checksum, media type, license, provenance, and
entity bindings. The SVG filename remains source metadata only.

## Import method

The Prompt 005B-B import used:

```bash
npm view flag-icons version license homepage repository.url dist.tarball
npm pack flag-icons@7.5.0 --pack-destination /private/tmp
tar -xzf /private/tmp/flag-icons-7.5.0.tgz -C /private/tmp/flag-icons-7.5.0
npm run import:flags -- /private/tmp/flag-icons-7.5.0/package
```

`npm run import:flags` copies only the mapped 4x3 SVG files into
`public/assets/flags/4x3/`, writes `src/data/flags/flag-source-manifest.json`,
and copies the MIT license notice into `docs/data/FLAG_ICONS_LICENSE.txt`.
The package is not added to `package.json`; imported SVGs are static local
source assets, not a runtime dependency.

`npm run validate:data` treats the manifest as an integrity record. Every
imported SVG must still match the SHA-256 hash recorded in
`flag-source-manifest.json`. Validation also blocks active or externally
dependent SVG constructs, including scripts, `foreignObject`, event-handler
attributes, `javascript:` or `data:` references, external `href`/`xlink:href`
or `url(...)` references, remote image/source references, and CSS `@import`.
SVG namespace declarations and internal fragment references such as
`href="#id"`, `xlink:href="#id"`, and `url(#id)` are allowed.

## Imported asset summary

- Imported SVG count: 239.
- Entities mapped to real local flags: 239.
- Entities using documented category fallbacks: 19.
- Total imported flag SVG size: 1,637,155 bytes.
- Largest imported SVG: `public/assets/flags/4x3/rs.svg` at 181,634 bytes.

The total imported flag size and the largest single SVG exceed the initial
Prompt 005B-B asset budgets. This is documented in
`src/data/flags/flag-source-manifest.json` because some source SVGs preserve
complex emblem detail. The files are served as static public assets by path and
are not imported into the JavaScript bundle.

## Attribution and license handling

The `flag-icons` package is MIT licensed. The license notice must travel with
distributed source/assets. No runtime user-facing attribution is required by the
package, but this project keeps the license text in `docs/data/`.

## Neutrality note

Flags and symbols for disputed or special entities are gameplay display symbols
for Natural Earth Admin-0 entities. They are not sovereignty statements, do not
settle political status, and do not change the project’s documented dataset
scope.
