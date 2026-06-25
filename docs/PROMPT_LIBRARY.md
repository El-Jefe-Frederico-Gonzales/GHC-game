# Prompt Library — Geography App

Date created: 2026-06-23

Use this file as the reusable prompt source. Update it when a prompt or workflow improves.

## Global rule for every project prompt

Before answering or editing files, read the relevant context files:

- `docs/PROJECT_CONTEXT.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/PROMPT_LIBRARY.md`
- `docs/CHANGELOG.md`
- `docs/NEXT_STEPS.md`
- `docs/REVIEW_CHECKLIST.md`
- `docs/HANDOFF.md`
- `logs/latest-review-summary.md` if it exists

Every answer must end with:

1. Document updates
2. Next steps
3. Where to run the next prompt
4. Which model/tool to use

Before GitHub activation, every ChatGPT/Codex crossover must create or request
a ZIP handoff packet under `logs/handoff-packets/`. After GitHub activation,
GitHub commits and pull requests become the normal review trail; ZIP handoffs
are emergency fallback only.

Review routing rule: if ChatGPT explicitly labels all requested corrections as
minor, Codex may apply them, validate successfully, update the persistent docs,
and continue directly to the next planned prompt without a correction-only
review packet. A new ChatGPT review is still required for critical or blocking
issues, architectural changes, dependency/security uncertainty, failed
validation, ambiguous instructions, material product-behavior changes, or a
correction Codex cannot complete cleanly.

---

## Prompt 1 — Kickoff Architecture Prompt

Where to run: ChatGPT
Recommended model/tool: GPT-5.5 Thinking
Files to read first: none for first run; after first run read all core docs.

Task:

```text
Treat this as the kickoff prompt for the Geography App project. Create the product vision, MVP scope, technical architecture, data architecture, gameplay architecture, performance strategy, roadmap, workflow, risk analysis, persistent document contents, and next Codex handoff. Do not write full app code yet. Produce or update the reusable project documents. Generate a ZIP handoff packet for Codex if file creation is available.
```

Expected output:

- architectural answer;
- initial core documentation;
- initial handoff packet if possible.

Documentation updates required:

- create/update all core documents.

ZIP handoff required:

- yes, ChatGPT to Codex.

---

## Prompt 2 — Codex — Generate Initial Repository

Where to run: Codex in VS Code, from `~/Desktop/Geo app`
Recommended model/tool: Codex
Files to read first:

- all files in `docs/`;
- `README.md`;
- `package.json` if present;
- current file tree.

Task:

```text
You are implementing the initial local repository foundation for the Geography App. First read all core project documents in docs/. Do not add GitHub workflow instructions to the active workflow. Create a clean React + TypeScript + Vite project scaffold using the documented architecture. Preserve the local-first workflow.

Requirements:
1. Ensure these files exist: README.md, LICENSE, .gitignore, package.json, docs/PROJECT_CONTEXT.md, docs/ARCHITECTURE.md, docs/DECISIONS.md, docs/PROMPT_LIBRARY.md, docs/CHANGELOG.md, docs/NEXT_STEPS.md, docs/REVIEW_CHECKLIST.md, docs/HANDOFF.md, logs/latest-review-summary.md.
2. Create the planned src/ structure: app, components, config, data, features/game, features/map, features/scoring, features/feedback, lib/geo, lib/random, styles.
3. Create minimal app shell files only; do not overbuild gameplay yet.
4. Add minimal TypeScript/Vite/Vitest/Playwright config if missing.
5. Add placeholder test files for game state and geo utilities.
6. Add scripts/create-handoff-packet.ts capable of creating a later review packet containing only modified/new files plus required context documents.
7. Add scripts/validate-data.ts as a placeholder with clear TODOs, not fake validation.
8. Run npm install only if the environment supports it; otherwise explain that dependencies are declared but not installed.
9. Run available checks: typecheck, tests, build. If checks cannot run, document why.
10. Update docs/CHANGELOG.md, docs/NEXT_STEPS.md, docs/HANDOFF.md, and logs/latest-review-summary.md.
11. Generate a ZIP packet in logs/handoff-packets/ named YYYY-MM-DD_iteration-002_codex-to-chatgpt_initial-repo-review.zip. For this first Codex implementation, include all project files except node_modules, build outputs, caches, and unnecessary generated files.

Return:
- what you changed;
- files created/modified;
- commands run;
- test/build results;
- remaining uncertainties;
- path to the handoff ZIP.
```

Expected output:

- local project scaffold;
- initial tests/config;
- handoff ZIP for ChatGPT review.

Documentation updates required:

- `CHANGELOG.md`, `NEXT_STEPS.md`, `HANDOFF.md`, `latest-review-summary.md`.

ZIP handoff required:

- yes, Codex to ChatGPT.

---

## Prompt 3 — Codex — Implement MVP Countries Game

Where to run: Codex in VS Code
Recommended model/tool: Codex
Files to read first:

- all docs;
- package.json;
- current file tree;
- map/game/data files.

Task:

```text
Implement the first playable MVP for the countries category. Keep map rendering, game engine, data loading, geo utilities, feedback UI and scoring separated. Do not introduce accounts, backend, leaderboards or GitHub workflow.

MVP behavior:
- render an interactive MapLibre world map;
- load country geometries and metadata from app data files;
- show a country prompt;
- allow zoom/pan;
- validate clicks;
- show correct feedback for correct clicks;
- show wrong feedback and highlight correct country for wrong clicks;
- calculate/display distance from clicked point to the target representative point;
- advance to next round;
- maintain minimal score/streak state.

Testing:
- unit tests for game engine;
- unit tests for distance and point-in-polygon wrapper;
- integration test for category loading;
- basic E2E smoke test if local browser tooling is available.

After implementation, update documentation and create a Codex-to-ChatGPT review ZIP containing only modified/new files plus required context docs and test results.
```

Expected output:

- playable local MVP;
- tests;
- review packet.

Documentation updates required:

- `CHANGELOG.md`, `NEXT_STEPS.md`, `HANDOFF.md`, possibly `ARCHITECTURE.md` and `DECISIONS.md` if implementation differs from plan.

ZIP handoff required:

- yes.

---

## Prompt 4 — ChatGPT — Review Changed-File Packet

Where to run: ChatGPT
Recommended model/tool: GPT-5.5 Thinking
Files to read first:

- uploaded ZIP packet;
- all included docs;
- changed files;
- review summary;
- file tree snapshot;
- test output.

Task:

```text
Review the uploaded Geography App handoff packet. First inspect the documentation, file tree, changed files, review summary and test results. Check whether the project follows the local-only workflow and does not incorrectly add GitHub to the active workflow. Check architecture consistency, duplicated functions, useless functions, obsolete files, dependencies, performance risks, test coverage, documentation drift, and whether docs/PROJECT_CONTEXT.md was updated when needed.

Return:
1. verdict: approve / approve with corrections / block;
2. critical issues;
3. important improvements;
4. minor cleanup;
5. exact Codex correction prompt if changes are needed;
6. document updates needed;
7. next steps;
8. where to run the next prompt;
9. which model/tool to use.

Classify whether requested corrections are minor or require a new review cycle.
If every correction is explicitly minor, validation is expected to pass, and
product behavior is unaffected, authorize Codex to fix and continue directly to
the next planned prompt. Require another ChatGPT review for critical, blocking,
architectural, dependency/security, ambiguous, failed-validation, or material
behavior changes.
```

Expected output:

- review verdict;
- precise correction prompt for Codex if needed.

Documentation updates required:

- provide content to update `HANDOFF.md`, `NEXT_STEPS.md`, and `CHANGELOG.md` if ChatGPT cannot edit files directly.

ZIP handoff required:

- yes if moving back to Codex.

---

## Prompt 5 — Codex — Apply Review Corrections

Where to run: Codex in VS Code
Recommended model/tool: Codex
Files to read first:

- all docs;
- latest ChatGPT review;
- files flagged in review;
- tests relevant to the flagged areas.

Task:

```text
Apply the ChatGPT review corrections exactly. Do not broaden the scope beyond the review unless a correction requires it. Preserve architecture boundaries and local-first workflow. Add or update tests for corrected behavior. Remove duplicated/useless/obsolete code if identified. Update docs/CHANGELOG.md, docs/NEXT_STEPS.md, docs/HANDOFF.md and logs/latest-review-summary.md.

If ChatGPT explicitly classified every correction as minor and validation passes, record the correction and continue directly to the next planned prompt without a correction-only review packet. Otherwise, stop and generate a new modified-files-only review ZIP for ChatGPT. A new review is mandatory for critical/blocking issues, architecture changes, dependency or security uncertainty, failed validation, ambiguous instructions, material product-behavior changes, or corrections that cannot be completed cleanly.
```

Expected output:

- corrections applied;
- tests run;
- handoff ZIP.

Documentation updates required:

- required.

ZIP handoff required:

- yes.

---

## Prompt 5B-A — Codex — Data / Territories / Local Icons / Map Detail

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Implement the controlled geography-data iteration after Prompt 5A approval.
Preserve the local-first workflow. Do not use GitHub, deploy, add Vercel
settings, add runtime Wikipedia fetching/scraping, add emoji flags, add an
external flag API, or add backend/accounts/analytics/secrets/paid services.

Implement only the 005B-A scope:
- typed entity model;
- Countries / Countries + dependencies / All pools;
- dependencies, territories, disputed and special entity handling;
- Antarctica visible/clickable and playable only in All;
- metadata-driven fallback owner/parent resolver;
- local icon/fallback assets beside prompts;
- improved local Natural Earth map detail for islands/territories;
- validation, tests, docs, and review handoff.

Do not implement oceans, lakes, rivers, relief/raster terrain, advanced labels,
or a full cartographic styling pass.
```

Expected output:

- updated local data generation and validation;
- generated data and local icon assets;
- tests for pools, fallbacks, Antarctica, icons, persistence compatibility, and
  map/game regressions;
- documentation updates;
- ChatGPT review handoff ZIP.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CHANGELOG.md`,
  `NEXT_STEPS.md`, `HANDOFF.md`, `REVIEW_CHECKLIST.md`, `PROMPT_LIBRARY.md`,
  `README.md`, and review logs.

ZIP handoff required:

- yes, ChatGPT review is mandatory because data model, pool behavior, map data,
  icons, validation, and product behavior change.

---

## Prompt 5B-B — Codex — Local Real Flags, Mapping, Validation, and Asset Checks

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Implement a controlled local-real-flags iteration after Prompt 5B-A. Preserve
the local-first workflow. Do not use GitHub, deploy, change Vercel settings,
add runtime Wikipedia fetching/scraping, add emoji flags, add a runtime flag
API/CDN, or add backend/accounts/analytics/secrets/paid services.

Implement only the 005B-B scope:
- local 4x3 SVG flag assets from a documented source/license;
- entity-to-flag mapping files;
- documented category fallbacks where no reliable real flag asset exists;
- prompt HUD flag display beside the searched entity name;
- accessibility-safe decorative flag images;
- runtime image fallback to category icon;
- validation for local SVG paths, mapping rationale, source docs, fallback
  reasons, no emoji flags, no external URLs/APIs, and no SVG bundling;
- `npm run check:assets` or equivalent asset-size reporting;
- unit/integration/E2E coverage;
- documentation and ChatGPT review handoff.

Do not change the playable geography dataset, pools, map resolution, oceans,
lakes, rivers, relief, labels, graticules, deployment, or active workflow.
```

Expected output:

- imported local flag assets and source/license docs;
- durable flag mapping policy;
- updated generated metadata and prompt UI;
- validation and asset-size checks;
- tests for mapping, fallbacks, no emoji/external URLs, and prompt rendering;
- ChatGPT review handoff ZIP.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CHANGELOG.md`,
  `NEXT_STEPS.md`, `HANDOFF.md`, `REVIEW_CHECKLIST.md`, `PROMPT_LIBRARY.md`,
  `README.md`, `docs/data/FLAG_SOURCES.md`,
  `docs/data/FLAG_MAPPING_POLICY.md`, and review logs.

ZIP handoff required:

- yes, ChatGPT review is mandatory because generated metadata, UI assets,
  validation policy, and asset-size risk change.

---

## Prompt 6 — Add a New Category

Where to run: ChatGPT first, then Codex
Recommended model/tool: GPT-5.5 Thinking for design; Codex for implementation.

Task:

```text
Design the addition of a new geography category without breaking the countries MVP. Read all project docs and current category architecture. Define the data schema, prompt model, answer validation method, rendering/highlighting needs, tests, and documentation updates. Then produce a Codex implementation prompt.
```

Expected output:

- category design;
- Codex prompt;
- docs updates.

ZIP handoff required:

- yes when moving to Codex.

---

## Prompt 7 — Optimize Performance

Where to run: ChatGPT review first if performance problem is unclear; Codex if implementation target is clear.
Recommended model/tool: GPT-5.5 Thinking or Codex.

Task:

```text
Audit map and game performance. Focus on smooth zoom/pan, GeoJSON size, layer updates, click detection, render frequency, React re-renders, and data loading. Identify measurable bottlenecks before refactoring. Recommend or implement the smallest safe changes.
```

Expected output:

- performance diagnosis;
- measured or clearly reasoned changes;
- tests/smoke checks.

Documentation updates required:

- update `ARCHITECTURE.md`, `CHANGELOG.md`, and `NEXT_STEPS.md` if performance strategy changes.

ZIP handoff required:

- yes if crossing tools.

---

## Prompt 8 — Refactor Duplicated Code

Where to run: Codex, after ChatGPT or manual review identifies duplication.
Recommended model/tool: Codex.

Task:

```text
Refactor duplicated logic without changing user-visible behavior. Read docs and relevant tests first. Identify duplicate functions, overlapping responsibilities, and obsolete files. Consolidate into the correct module according to ARCHITECTURE.md. Add regression tests. Update docs and generate a modified-files-only review packet.
```

Expected output:

- smaller, cleaner code;
- no behavior regression;
- updated tests.

Documentation updates required:

- `CHANGELOG.md`, `HANDOFF.md`, `latest-review-summary.md`.

ZIP handoff required:

- yes for review.

---

## Prompt 9 — Audit the Data Model

Where to run: ChatGPT for design review, Codex for validation implementation.
Recommended model/tool: GPT-5.5 Thinking, then Codex.

Task:

```text
Audit the geography data model. Check stable IDs, ISO codes, aliases, geometry references, representative points, disputed territories, overseas territories, microstates, MultiPolygons, missing metadata, and validation rules. Recommend schema changes only if they reduce future risk. Produce a Codex prompt for implementing validators if needed.
```

Expected output:

- data risk report;
- schema corrections;
- validation checklist.

Documentation updates required:

- `ARCHITECTURE.md`, `DECISIONS.md`, `REVIEW_CHECKLIST.md`, `NEXT_STEPS.md`.

ZIP handoff required:

- yes if implementation follows.

---

## Prompt 10 — Plan a VS Code Deployment

Where to run:

1. ChatGPT first, with the Prompt 10 deployment-planning ZIP uploaded.
2. Codex in VS Code only after the user approves ChatGPT's execution prompt.

Recommended model/tool: GPT-5.5 Thinking for planning; Codex plus the Vercel
CLI for execution.

Primary path: deploy directly from the VS Code terminal with Vercel CLI. This
does not require GitHub. GitHub/Vercel Git integration is an optional secondary
path only if the user explicitly selects it later.

Task:

```text
Review the uploaded Geography App deployment-planning packet and prepare the
first static deployment workflow.

The app is a React + TypeScript + Vite static client with local Natural Earth
GeoJSON and no backend, accounts, analytics, secrets, or external map service.
Local pre-deployment validation has passed.

Planning rules:
- Do not deploy during this ChatGPT planning step.
- The primary workflow must run from the VS Code terminal using Vercel CLI.
- Do not require GitHub for the primary workflow.
- Do not add a backend, database, analytics, or third-party map service.
- Preserve the current local-first workflow until the user explicitly
  authorizes an external preview deployment.
- Treat preview deployment and production deployment as separate approval
  gates.
- Require Codex to pass `--target=preview` explicitly for preview deployments;
  omitting `--prod` is not sufficient protection in a newly linked no-Git CLI
  workflow.
- Verify current official Vercel CLI commands and choose an explicit CLI
  version for the Codex prompt; do not leave execution on an unreviewed
  floating version.
- Never commit or print credentials. Interactive `vercel login` is preferred
  for the first manual VS Code deployment; tokens are only for a separately
  approved automated workflow.

Audit:
- Vite build/output detection and whether a minimal `vercel.json` is required;
- SPA routing/deep-link behavior;
- GeoJSON and hashed-asset caching/MIME behavior;
- security/privacy headers appropriate to a static educational app;
- preview verification, production verification, and rollback;
- `.vercel/`, environment files, deployment URLs, and generated-output ignore
  rules;
- whether the existing MapLibre bundle warning is acceptable for the first
  release.

Return:
1. verdict: ready / ready with corrections / blocked;
2. exact minimal deployment architecture and any files to add or change;
3. exact VS Code terminal command sequence using
   `npx vercel@<approved-version>` for:
   - login and identity/team check;
   - explicit project linking;
   - preview deployment;
   - preview inspection, browser smoke test, and error/log check;
   - a hard stop for user approval;
   - production deployment only after that approval;
   - production verification and rollback;
4. expected prompts/account choices during `vercel link`;
5. caching, routing, privacy, and rollback risks;
6. an exact Codex execution prompt to run from `~/Desktop/Geo app` in VS Code.

The Codex execution prompt must:
- read the project docs and validation evidence first;
- make only the approved deployment-config changes;
- rerun local validation before any external action;
- stop and request/receive explicit authority before creating the preview;
- after preview creation, return the preview URL and verification results, then
  stop for separate production approval;
- never deploy directly to production on the first external command;
- record commands, deployment IDs/URLs, results, and rollback instructions in
  the persistent handoff docs;
- keep GitHub out of the active workflow unless the user explicitly chooses the
  optional GitHub route.

Optional GitHub route:
- Briefly explain that GitHub plus Vercel Git integration can be added later for
  automatic preview/production deployments.
- Do not activate it by default.
- If the user explicitly chooses it, produce a separate Codex prompt that uses
  the GitHub plugin to create/publish the repository safely, then links that
  repository in Vercel. Keep this separate from the direct CLI plan.

Confirm explicitly that no deployment occurred during planning.
```

Expected output:

- reviewed VS Code/Vercel CLI deployment plan;
- exact preview-first command sequence;
- separate production approval and rollback gates;
- exact Codex execution prompt;
- optional, clearly separated GitHub route;
- confirmation that planning caused no deployment.

Documentation updates required:

- `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`, `HANDOFF.md`, and
  `latest-review-summary.md` when the plan is approved or executed.

ZIP handoff required:

- yes, use the Prompt 10 deployment-planning context ZIP.

## Prompt — Codex — Shared Game Engine and Representative Modes

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`.

Recommended model/tool: Codex.

Task:

```text
Implement the shared game-engine architecture and the first representative
modes:

- mode 1: entity/country name -> map selection;
- mode 4: entity/country name -> capital text answer;
- mode 10: entity/country name -> visual local SVG flag choice.

Define all 12 modes declaratively with stable semantic IDs and preserved
numeric ordinals. Keep modes 2-3, 5-9, and 11-12 unavailable through explicit
capability gates until their tests and data requirements are complete.

Use one immutable Question model, exactly three answer-engine contracts
(map selection, text input, visual choice), prompt-renderer contracts, one
shared AnswerResult model, one session state machine for scoring/timing/
termination/advancement, deterministic seeded randomization, and versioned
localStorage adapters.

Use six session policies: training, fixed, timeAttack, suddenDeath, unlimited,
and progressive. Resolve SetupDraft into an immutable EffectiveSessionConfig
before session start. Store stable IDs only. Do not use Math.random in domain
question or distractor logic.

Do not deploy. Do not use GitHub. Do not change map resolution, flag source,
flag mapping policy, playable dataset, or pool counts in this prompt.
```

Expected output:

- shared mode/session architecture;
- modes 1, 4, and 10 enabled;
- remaining modes gated;
- updated tests, docs, review summary, and handoff ZIP.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`, and `README.md`.

ZIP handoff required:

- yes, changed files only under `logs/handoff-packets/`.

---

## Prompt — Codex — Shared Game Engine BLOCK Review Corrections

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`.

Recommended model/tool: Codex.

Task:

```text
Apply only the ChatGPT BLOCK corrections for the shared game-engine
representative-mode rollout. Keep only modes 1, 4, and 10 enabled. Keep modes
2-3, 5-9, and 11-12 gated. Do not deploy. Do not use GitHub. Do not change map
resolution, flag source, flag mapping policy, playable dataset, or pool counts.

Fix:
- Fixed/Progressive count validation must use mode-specific eligible questions,
  not raw pool size. The setup UI must display the eligible count for the
  selected mode, pool, Antarctica preference, and data capability.
- Progressive must use deterministic ordered easy/medium/hard quotas, shuffle
  each tier separately, concatenate tiers in order, and block insufficient tier
  capacity without repeats.
- Time Attack submit-versus-expiry adjudication must live in the session state
  machine and use the timestamp captured at validation action time.
- Explicit exit must complete active/partially answered sessions with a stable
  explicit-exit reason and must not count unanswered active questions wrong.
- Remove active mistake-limit controls/effective config from this rollout unless
  a future reviewed session policy adds them.
- Visual-choice submissions must use current-question option IDs and reject
  stale/fabricated options as invalid/noncommitted.
- Extend mode registry metadata with answer target, required capabilities,
  candidate policy, distance policy, text policy, distractor policy, option
  count, and prompt icon policy.
- Prompt icons must be prompt-renderer-driven, not inferred from generic
  map-selection branches.
- Wrong-answer reveal overlays for geometry targets must use
  AnswerResult.nearestPoint, not representative points.
- Text validation must include canonical/preferred labels and return ambiguous
  when multiple stable tolerant-fuzzy candidates are within threshold.

Run local validation and create a changed-file ZIP under logs/handoff-packets/.
```

Expected output:

- BLOCK corrections implemented;
- modes 1, 4, and 10 still enabled;
- remaining modes still gated;
- tests/docs/logs updated;
- handoff ZIP for ChatGPT review.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`, and `README.md`.

ZIP handoff required:

- yes, because this is a BLOCK correction requiring ChatGPT review.

---

## Prompt — Codex — Explicit-Exit Setup/Summary Blocker Correction

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`.

Recommended model/tool: Codex.

Task:

```text
Fix the remaining explicit-exit blocker from the shared game-engine
representative-mode rollout. Keep only modes 1, 4, and 10 enabled; keep modes
2-3, 5-9, and 11-12 gated. Do not deploy. Do not use GitHub.

Required behavior:
- App state must keep the latest setup draft in React state, initialized from
  restoreSetupPreferences at startup.
- startGame must save the draft to localStorage and update in-memory setup
  draft state.
- Returning to setup after explicit exit, restart, configure, or completed
  session settings must pass the latest saved draft to GameSetup.
- Confirmed explicit exit must persist scored summaries deterministically and
  must not rely on a transient completed state followed by immediate reset.
- Summary persistence must be scored-only, require at least one committed
  answer, be idempotent, and avoid writing for zero-answer or pending-only
  exits.
- Exiting during validation or feedback must not commit an extra answer.

Add unit and E2E/component tests for setup-draft preservation and explicit-exit
summary persistence, rerun local validation, update docs/logs, and create a
changed-file ZIP under logs/handoff-packets/.
```

Expected output:

- explicit-exit setup and summary blocker fixed;
- modes 1, 4, and 10 still enabled;
- remaining modes still gated;
- tests/docs/logs updated;
- handoff ZIP for ChatGPT review.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`, and `README.md`.

ZIP handoff required:

- yes, because this fixes an explicit blocker from a BLOCK re-review.

---

## Prompt — Codex — Compact UI Feedback Alignment Batch

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`.

Recommended model/tool: Codex.

Task:

```text
Implement the narrow compact in-game UI feedback batch. Preserve the
local-first workflow. Do not deploy. Do not use GitHub or Vercel. Do not add
new modes, full settings architecture, backend services, analytics, remote map
APIs, or hosted map dependencies.

Inspect the local repository first. Preserve the existing compact floating
session HUD, separate question cue, and small action dock. Ensure correct
feedback stays generic and no visible standalone "Correct answer" dock/panel is
rendered. Reinforce the committed-validation disclosure boundary: before
validation, hover and selected-but-unvalidated states must not show or announce
hovered/clicked entity names.

For validated wrong map answers, show the existing rounded distance beside the
clicked coordinate, keep it geographically anchored, show the dashed connector
and correct-target marker/label under the active reveal policy, and keep the
policy seam so future settings can suppress that reveal. Keep exit-current-game
behavior and setup preservation intact.

Add/update tests, docs, raw test output, and a changed-file handoff ZIP under
logs/handoff-packets/.
```

Expected output:

- compact gameplay UI preserved;
- no pre-validation entity-name leakage;
- generic correct feedback;
- anchored wrong-answer distance/correct-target reveal by default;
- suppression policy seam retained;
- tests/docs/logs updated;
- handoff ZIP for ChatGPT review.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`, and `README.md`.

ZIP handoff required:

- yes.

---

## Prompt 11 — Generate Review Packet with Only Modified Files

Where to run: Codex or terminal, inside `~/Desktop/Geo app`
Recommended model/tool: Codex or terminal script.

Task:

```text
Create a review packet ZIP for ChatGPT. First run the required checks and store their raw command output and exit statuses in logs/test-output-latest.txt. Include only modified/new files since the previous reviewed iteration, plus required context documents, logs/latest-review-summary.md, logs/test-output-latest.txt, a file tree snapshot, and deleted/renamed-file metadata if relevant. Exclude node_modules, dist, build, coverage, caches and unrelated generated files.

This is a local-only workflow and does not require GitHub. If the local folder is a Git working tree, the packet script can discover working-tree changes by default. If local Git metadata is absent, explicitly pass every modified/new path with repeated --file arguments and every removed path with repeated --deleted arguments; do not rely on automatic detection. Save the ZIP in logs/handoff-packets/ using the naming convention YYYY-MM-DD_iteration-[number]_codex-to-chatgpt_[short-description].zip.
```

Expected output:

- review ZIP path;
- list of included files.

Documentation updates required:

- update `HANDOFF.md` and `latest-review-summary.md`.

ZIP handoff required:

- yes.

---

## Prompt 12 — Update Persistent Documentation After Each Iteration

Where to run: Codex for file edits; ChatGPT if drafting content first.
Recommended model/tool: Codex or GPT-5.5 Thinking.

Task:

```text
Update the persistent project documentation after this iteration. Do not create new docs unless necessary. Update PROJECT_CONTEXT only if the project state, constraints or architecture changed. Update ARCHITECTURE if technical design changed. Update DECISIONS for important decisions. Update CHANGELOG for actual changes. Update NEXT_STEPS with ChatGPT, Codex, manual actions and blockers. Update HANDOFF with previous tool actions and next tool instructions. Update latest-review-summary.md with review-ready context.
```

Expected output:

- updated docs;
- concise summary of changed documentation.

Documentation updates required:

- at least one core document.

ZIP handoff required:

- only if crossing tools.

---

## Prompt 13 — Codex — Canonical Data Foundation Before Full Modes

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Implement and audit the canonical-data foundation required before the full
Geography App mode/settings system. Preserve the local-first workflow. Do not
use GitHub, deploy, add a backend, add accounts, add analytics, add secrets, or
implement the full settings UI.

First inspect the local repo directly: docs, file tree, data provenance docs,
current processed geography, raw Natural Earth data, flag assets/manifests,
mode definitions, persistence/localStorage keys, previous-error logic,
validators, reports, tests, and actual local commands.

Implement or normalize:
- application-owned immutable canonical IDs for entities, geometry references,
  regions, flags, capital places, capital assignments, and mode subjects;
- optional external identifiers as metadata only;
- canonical entity registry with taxonomy, gameplay sets, relationships,
  dispute/worldview policy, redirects/merges/retirements/split-review records;
- geometry source references and entity-to-geometry bindings with explicit
  display/hit/context/label-support purposes and single-answer policy;
- region assignments with geography separated from political affiliation;
- Antarctica region/special-entity policy;
- capital-place and capital-assignment model, or a blocking report if no local
  capital source exists;
- English/French preferred labels and aliases with normalization/collision
  validation;
- explicit local SVG flag manifest and entity bindings;
- per-mode capabilities, eligibility/exclusion reasons, mode-specific
  difficulty, and deterministic progression plans;
- storage schema/data version separation plus stale-ID migration/quarantine
  behavior;
- machine-readable and human-readable coverage reports from the same validation
  result.

Run relevant local validation, tests, typecheck, lint, build, E2E, and audit
when available. Update PROJECT_CONTEXT, ARCHITECTURE, DECISIONS, NEXT_STEPS,
HANDOFF, PROMPT_LIBRARY, REVIEW_CHECKLIST, CHANGELOG, README, and data
provenance docs. Create a changed-file ZIP under logs/ with changed/new files,
reports, raw test output, file tree metadata, and review summary.

Do not declare the repository ready for full mode/settings implementation
unless every canonical acceptance gate passes. If any gate fails, list exact
blockers and required next action.
```

Expected output:

- canonical foundation implementation summary;
- entity, geometry, capital, localization, flag, mode, difficulty, progression,
  and persistence coverage totals;
- acceptance gates PASS/FAIL;
- commands run and results;
- docs updated;
- changed-file ZIP under `logs/`;
- confirmation that no GitHub operation occurred.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `PROMPT_LIBRARY.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`,
  `README.md`, and relevant `docs/data/` provenance files.

ZIP handoff required:

- yes, under `logs/`.

---

## Prompt 16 — Codex — GitHub/Vercel Source-of-Truth Transition

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex with GitHub and Vercel access only after the
external owner/repository and account choices are explicitly verified.

Task:

```text
Execute the approved Geography App 3.0 transition from local-first ZIP
handoffs to GitHub as source of truth with GitHub-connected Vercel
deployment.

Start by inspecting the local repository. Do not assume GitHub is
authoritative at entry. Preserve existing Git history if it exists; if no
`.git` directory exists, create a pre-transition source snapshot outside the
repository before cleanup.

Clean generated/local artifacts, audit secrets and personal paths, document
data/asset provenance and license status, update repository workflow docs,
add CI validation without Vercel deployment automation, and keep local VS Code
development working.

GitHub becomes authoritative only after local validation, push without force,
local/remote SHA verification, clean sibling clone validation,
GitHub-connected Vercel preview verification, protected merge to `main`, and
GitHub-connected production verification all pass.

Do not create or connect a GitHub remote under an inferred owner or
organization. Stop at that gate when the exact owner/repository has not been
approved. Vercel must deploy from the connected GitHub repository, not from ZIP
upload or routine local CLI deployment.
```

Expected output:

- repository root/package-manager/history evidence;
- security and personal-path audit results;
- cleanup and `.gitignore` changes;
- deployment/provenance/notice docs;
- GitHub Actions CI validation;
- local validation/build/preview results;
- local commits and SHA when possible;
- exact remaining external action if GitHub/Vercel account authority is not
  available.

Documentation updates required:

- `README.md`, `.gitignore`, `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`,
  `DECISIONS.md`, `NEXT_STEPS.md`, `HANDOFF.md`, `PROMPT_LIBRARY.md`,
  `REVIEW_CHECKLIST.md`, `DEPLOYMENT.md`, `DATA_ASSET_PROVENANCE.md`,
  `CHANGELOG.md`, and `THIRD_PARTY_NOTICES.md` when applicable.

ZIP handoff required:

- no after activation; before activation, ZIP is emergency fallback only when
  GitHub is unavailable or a reviewer explicitly requests it.

---

## Prompt E1 — Codex — Gameplay / Exit / Accessibility / Relief Projection Blocker Remediation

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Fix only the blockers from ChatGPT Prompt E v2 review. Preserve the
local-first workflow. Do not use GitHub, deploy, add a backend, broaden public
mode availability, or refactor unrelated architecture.

Treat Prompt E v2 behavior as authoritative:

- correct validation must not render a visible success sentence in the bottom
  action dock, but accessible aria-live success feedback must remain;
- explicit exit must use one documented confirmation policy, discard incomplete
  active runs, never write completed-session summaries, never commit
  unvalidated/pending selections, preserve the latest setup draft, and cancel
  validation/next/auto-advance callbacks;
- the exit dialog must move focus inside, trap Tab/Shift+Tab, cancel on Escape,
  restore focus to Exit on cancel, and return focus to setup after confirmed
  exit;
- visual flag choices must use neutral accessible names such as “Flag option 1
  of 4” and keep flag images decorative;
- the relief raster must be generated offline as a true Web Mercator/EPSG:3857
  square world image from the local Natural Earth raster sidecars, not by a
  crop-only geographic resize;
- runtime must remain one static local MapLibre image source with no runtime
  reprojection, DEM/elevation calculation, remote map API, or hosted tile
  dependency.

Run local validation, targeted repeated Playwright checks for the reviewed
overlay/exit and Time Attack flakes, three consecutive full E2E runs if
practical, manual smoke checks, screenshots, docs updates, and create a
changed-file review ZIP under logs/.
```

Expected output:

- blocker root causes and fixes;
- visible/accessibility feedback behavior;
- explicit-exit policy and summary non-persistence;
- visual-choice no-leak labels;
- relief projection method, output dimensions, size, and SHA-256;
- validation/test/repeated-run results;
- changed-file ZIP under `logs/`;
- confirmation that no GitHub/Vercel activation occurred.

Documentation updates required:

- `README.md`, `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`,
  `NEXT_STEPS.md`, `HANDOFF.md`, `PROMPT_LIBRARY.md`,
  `REVIEW_CHECKLIST.md`, `CHANGELOG.md`, `docs/data/CARTOGRAPHY_ASSETS.md`,
  `scripts/README.md`, `public/README.md`, `latest-review-summary.md`, and
  raw test output.

ZIP handoff required:

- yes, under `logs/`.

---

## Prompt 16 — Codex — Local Static Cartography Pilot

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Implement a safe local/static cartography pilot. Preserve the local-first
workflow. Do not use GitHub. Do not deploy. Do not add a backend, remote map
API, hosted tile service, or large raw raster files.

Inspect the current renderer, projection, zoom/pan behavior, layer stack, asset
loading, mobile behavior, click handling, gameplay highlights, wrong-answer
marker/distance display, and performance-sensitive components before editing.

Add an optional local relief underlay pilot that is never required for
gameplay. Keep a flat-map fallback. Prefer Natural Earth public-domain
pre-rendered cartographic raster sources and commit only the optimized runtime
raster, not raw source ZIPs, GeoTIFFs, DEMs, or elevation grids. Documentation
must clarify that the browser displays a static raster derived offline from
Natural Earth's pre-rendered shaded-relief product; the app must not compute
hillshade from DEM data, and ocean/depth relief means Natural Earth
cartographic ocean-bottom visual relief rather than high-resolution scientific
bathymetry. The underlay must sit below country fills and all gameplay
highlight/feedback layers, and it must not participate in pointer/click hit
testing.

Document the source, generation method, license/public-domain status, output
asset path, file size, compression settings, fallback behavior, known
limitations, and why heavier NOAA/GEBCO/tile work is deferred. Run local
tests/build/asset checks
and create a changed-file ZIP under logs/.
```

Expected output:

- optional local/static Natural Earth pre-rendered relief underlay;
- flat-map fallback;
- asset-size budget check;
- tests for fallback/layer/click safety where practical;
- updated cartography provenance and project docs;
- changed-file ZIP under `logs/handoff-packets/`.

Documentation updates required:

- `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `REVIEW_CHECKLIST.md`, `CHANGELOG.md`, `README.md`, `HANDOFF.md`, and
  `docs/data/` provenance notes.

ZIP handoff required:

- yes, under `logs/handoff-packets/`.

---

## Prompt 15 — Codex — Canonical Capital Identity Correction

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Fix remaining canonical capital identity blockers from review. Preserve the
local-first workflow. Do not use GitHub. Do not deploy. Do not implement the
full mode/settings UI.

Replace generated capital-place and capital-assignment IDs with explicit frozen
app-owned IDs from a reviewed local registry. IDs must not depend on Natural
Earth row order, ADM0_A3, ISO codes, source/display names, English/French
labels, filenames, or array indexes.

Support shared capital places separately from entity assignments. A shared
capital place may be assigned to multiple entities only with explicit policy;
single-answer capital-to-country mode must exclude, disambiguate, or
multi-answer that case without row-order resolution.

Extend migration tests for renamed capital places, merged duplicate capital
places, split capital places requiring review, retired capital assignments,
changed capital-assignment targets, unknown records, and ambiguous legacy
records. Update validators, reports, docs, and test output. Run local
validation and create a changed-file ZIP under logs/.
```

Expected output:

- frozen capital ID registry;
- shared capital-place support and validator evidence;
- migration coverage for capital identity changes;
- updated canonical reports with G2, G6, and G13 passing;
- validation/test results;
- changed-file ZIP under `logs/`;
- confirmation that no GitHub operation or deployment occurred.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `PROMPT_LIBRARY.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`,
  `README.md`, and relevant `docs/data/` provenance files.

ZIP handoff required:

- yes, under `logs/`.

---

## Prompt 14 — Codex — Canonical Capital Data Correction

Where to run: Codex in VS Code, inside `~/Desktop/Geo app`
Recommended model/tool: Codex

Task:

```text
Fix canonical-data foundation blockers from review. Preserve the local-first
workflow. Do not use GitHub. Do not deploy. Do not implement the full
mode/settings UI.

Add or choose a documented local capital source. Record provenance, source
version/retrieval identity, license, and transformation rules. Populate
canonical capital places and assignments with stable app-owned IDs, coordinates,
English/French labels, aliases, roles, temporal status, and prompt policies.

Validate duplicate capital prompts, normalized alias collisions,
country-to-capital ambiguity, capital-to-country ambiguity, multiple current
capital roles, missing coordinates, and historical/claimed leakage. Exclude,
disambiguate, or mark multi-answer cases explicitly. Never resolve by row
order.

Audit stable ID policy, add geometry-binding test coverage for one entity
mapped to multiple source geometry features, include flag-validator evidence,
fix G13 wording, update docs/reports/test output, run local validation, and
create a changed-file ZIP under logs/.
```

Expected output:

- local capital source and provenance;
- capital model and ambiguity policy;
- updated canonical reports with G6, G7, and G13 passing or explicitly
  justified;
- validation/test results;
- changed-file ZIP under `logs/`;
- confirmation that no GitHub operation or deployment occurred.

Documentation updates required:

- `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `NEXT_STEPS.md`,
  `HANDOFF.md`, `PROMPT_LIBRARY.md`, `REVIEW_CHECKLIST.md`, `CHANGELOG.md`,
  `README.md`, and relevant `docs/data/` provenance files.

ZIP handoff required:

- yes, under `logs/`.
