# Source structure

This folder contains the playable geography MVP. Map rendering, the shared game
engine, data loading, geospatial validation, scoring, feedback, and UI remain
separated according to the project architecture.

Planned module boundaries:

- `app/`: application shell and providers.
- `components/`: reusable UI components not tied to game logic.
- `config/`: game configuration, constants, feature flags.
- `data/`: raw and processed geographic datasets and category manifests.
- `features/game/`: declarative mode registry, session policies, immutable
  question planning, text/map/visual answer engines, storage adapters, and the
  shared session lifecycle.
- `features/map/`: MapLibre map adapter, sources, layers, click handling, highlighting.
- `features/scoring/`: scoring rules, streaks, timing and later progression.
- `features/feedback/`: correct/wrong animations and UI feedback state.
- `lib/geo/`: pure geographic utilities, including point-in-polygon and distance wrappers.
- `lib/random/`: deterministic randomization helpers for repeatable tests.
- `styles/`: global CSS and design tokens.
