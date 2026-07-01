# Deployment — Geography App

Date created: 2026-06-25
Date updated: 2026-07-01
Status: `ACTIVE — GITHUB MAIN AUTHORITATIVE`

## Current authority state

GitHub `main` in `El-Jefe-Frederico-Gonzales/GHC-game` is authoritative.
Vercel deploys from the connected GitHub repository. Local VS Code checkouts
remain supported working copies.

Verified repository and project identities:

- GitHub repository: `El-Jefe-Frederico-Gonzales/GHC-game`
- GitHub repository visibility: public
- GitHub repository URL:
  `https://github.com/El-Jefe-Frederico-Gonzales/GHC-game`
- Vercel account/team: `el-jefe-frederico-gonzales-projects`
- Vercel project name: `ghc-game`
- Vercel project ID: `prj_pNJrOnZ55DYYnSxLkSBHNg30PaTx`
- Vercel Git connection:
  `https://github.com/El-Jefe-Frederico-Gonzales/GHC-game.git`
- Preview PR: #1, preview-verified and squash-merged.
- Verified preview branch SHA:
  `9324cbeb0698b2586c74d48edc066df2954c0407`.
- Verified preview deployment:
  `dpl_6VSa5z1JmjfUZhHBJinGo5x6TnzF`,
  `https://ghc-game-3rnf5xv8i-el-jefe-frederico-gonzales-projects.vercel.app`,
  target `preview`, status Ready.
- Verified production deployment after PR #1 merge:
  `dpl_4LNyvxG15jeaFFUDqJeuqC15tyxm`,
  `https://ghc-game-cngtpagp4-el-jefe-frederico-gonzales-projects.vercel.app`,
  target `production`, status Ready.
- Verified production SHA:
  `39dd7cb8ab22f80976ad94aa927847fa9f7f8426`.
- Deployment protection is disabled or URLs are publicly smoke-testable.

Completed activation gates:

1. local cleanup and validation pass;
2. local Git repository is initialized and committed;
3. the user identifies and verifies the exact GitHub owner/repository;
4. `main` is pushed without force;
5. local `main`, `origin/main`, and `ls-remote` SHAs match;
6. a fresh sibling clone passes install, data validation, asset checks, tests,
   and build;
7. branch protection/ruleset is active after CI succeeded;
8. the exact GitHub repository is imported into Vercel;
9. a GitHub-connected preview deployed and passed smoke tests;
10. the protected branch was squash-merged to `main`;
11. a GitHub-connected production deployment passed smoke tests;
12. final activation docs record the repository, SHA, Vercel project, and
    verification evidence.

## Application shape

- Framework: React + TypeScript + Vite.
- Runtime shape: static client.
- Backend services: none.
- Serverless functions: none.
- Authentication: none.
- Analytics: none.
- Environment variables: none.
- Remote map/tile/geography/flag services: none.
- Local data/assets: Natural Earth GeoJSON, local SVG flags, local static
  relief PNG.

## GitHub settings

The approved remote repository is
`https://github.com/El-Jefe-Frederico-Gonzales/GHC-game`.

Active branch policy/ruleset for `main`:

- pull requests required;
- CI `Validate` status check required;
- conversations resolved required;
- force pushes blocked;
- branch deletion blocked;
- linear history required;
- squash merge enabled;
- merge commits and rebase merges disabled;
- zero approvals required for the single-maintainer repository;
- Vercel is not a mandatory status check during initial activation.

## Vercel Git integration settings

Use Vercel's GitHub import, not ZIP upload and not routine local CLI deploy.

- Source: connected GitHub repository
  `El-Jefe-Frederico-Gonzales/GHC-game`.
- Framework: Vite.
- Production branch: `main`.
- Root directory: repository root.
- Install command: `npm ci`.
- Build command: `npm run build`.
- Output directory: `dist`.
- Node version: same as `.nvmrc` / CI (`24.15.0` unless the project updates it).
- Environment variables: none.
- Functions: none.
- SSR: none.
- Git LFS: off for the current asset set.
- Vite base: omitted/default `/`.
- Preview deployments: enabled.
- Production deployments from `main`: enabled.

The app currently has no history router or deep route classes, so
`vercel.json` intentionally does not define a catch-all SPA rewrite. If a
future history-based router is added, route reload/deep-link support must be
reviewed before adding a rewrite.

## Smoke checklist

Preview and production must verify:

- root page loads;
- local geography/map data loads;
- representative local SVG flags load;
- local relief asset loads or flat fallback is available;
- no remote map/tile/geography/flag/analytics/auth/backend requests appear;
- browser console has no critical errors;
- correct and wrong answer flows still work;
- Vercel project root/build/output settings match this document;
- deployed SHA matches the expected GitHub commit;
- no Git LFS pointer text appears in `dist`.

## Rollback

Before the first production deployment there may be no previous production
deployment to roll back to. After activation, rollback should use Vercel's
deployment rollback controls for the last verified production deployment, then
follow with a Git revert or fix-forward PR so GitHub `main` remains the source
of truth.
