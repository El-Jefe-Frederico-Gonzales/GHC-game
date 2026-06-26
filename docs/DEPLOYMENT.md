# Deployment — Geography App

Date created: 2026-06-25
Status: `TRANSITION_PENDING`

## Current authority state

GitHub is not authoritative yet. Vercel Git integration is connected for
preview verification, but authority does not move to GitHub `main` until the
preview, production, and final activation-documentation deployments are
verified.

Verified repository and project identities:

- GitHub repository: `El-Jefe-Frederico-Gonzales/GHC-game`
- GitHub repository URL:
  `https://github.com/El-Jefe-Frederico-Gonzales/GHC-game`
- Vercel account/team: `el-jefe-frederico-gonzales-projects`
- Vercel project name: `ghc-game`
- Vercel project ID: `prj_pNJrOnZ55DYYnSxLkSBHNg30PaTx`
- Vercel Git connection:
  `https://github.com/El-Jefe-Frederico-Gonzales/GHC-game.git`
- Preview verification status: pending for branch
  `chore/verify-vercel-preview`
- Preview redeployment requested after confirming production branch is `main`.

The transition is complete only after:

1. local cleanup and validation pass;
2. local Git repository is initialized and committed;
3. the user identifies and verifies the exact GitHub owner/repository;
4. `main` is pushed without force;
5. local `main`, `origin/main`, and `ls-remote` SHAs match;
6. a fresh sibling clone passes install, data validation, asset checks, tests,
   and build;
7. branch protection/ruleset is configured after CI succeeds;
8. the exact GitHub repository is imported into Vercel;
9. a GitHub-connected preview deploys and passes smoke tests;
10. the protected branch is merged to `main`;
11. a GitHub-connected production deployment passes smoke tests;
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

The remote repository must be explicitly approved before it is created or
connected. Do not initialize the remote with a conflicting README, license, or
`.gitignore`.

Recommended branch policy after the first successful CI run:

- protect `main` using a ruleset or branch protection;
- require pull requests;
- require CI `Validate` check;
- require conversations resolved;
- block force pushes;
- restrict branch deletion;
- require linear history;
- enable squash merge;
- require zero approvals for a true single-maintainer repository, or one
  approval when an independent reviewer exists;
- do not add broad bypasses;
- do not require signed commits until every contributor and automation path
  supports them.

## Vercel Git integration settings

Use Vercel's GitHub import, not ZIP upload and not routine local CLI deploy.

- Source: connected GitHub repository
  `El-Jefe-Frederico-Gonzales/GHC-game`.
- Framework: Vite via repository `vercel.json`; Vercel project inspection
  before the first Git deployment reports the preset as `Other`, so the
  preview deployment must verify that the repository config applies
  `npm run build` and `dist` correctly.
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
