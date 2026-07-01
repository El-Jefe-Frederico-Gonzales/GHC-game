import type { CountryRecord } from '../../data/types';
import { elapsedGameSeconds, type GameState } from './gameState';
import type { GameModeId } from './modeRegistry';
import type { SetupDraft } from './sessionPolicies';

export const LEGACY_SAVED_GAME_STORAGE_KEY = 'geography-app:saved-game:v2';
export const SAVED_GAME_STORAGE_KEY = LEGACY_SAVED_GAME_STORAGE_KEY;
export const SETUP_PREFERENCES_STORAGE_KEY = 'geography-app:setup-preferences:v1';
export const SESSION_SUMMARIES_STORAGE_KEY = 'geography-app:session-summaries:v1';
export const STORAGE_SCHEMA_VERSION = 1;
export const STORAGE_DATA_VERSION = 'canonical-2026-06-24-foundation-v1';
export const SAVED_GAME_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1_000;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StorageEnvelope<TPayload> {
  schemaVersion: number;
  dataVersion: string;
  savedAtMs: number;
  payload: TPayload;
}

export interface SessionSummary {
  modeId: GameModeId;
  policyId: string;
  poolId: string;
  score: number;
  answeredCount: number;
  errors: number;
  bestStreak: number;
  elapsedSeconds: number;
  endedAtMs: number;
  endReason: string | null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function envelope<TPayload>(
  payload: TPayload,
  nowMs: number,
): StorageEnvelope<TPayload> {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    dataVersion: STORAGE_DATA_VERSION,
    savedAtMs: nowMs,
    payload,
  };
}

function parseEnvelope(raw: string | null): StorageEnvelope<unknown> | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      !isObject(parsed) ||
      parsed.schemaVersion !== STORAGE_SCHEMA_VERSION ||
      parsed.dataVersion !== STORAGE_DATA_VERSION ||
      !isFiniteNumber(parsed.savedAtMs) ||
      !('payload' in parsed)
    ) {
      return null;
    }
    return parsed as unknown as StorageEnvelope<unknown>;
  } catch {
    return null;
  }
}

export function saveSetupPreferences(
  storage: StorageLike,
  draft: SetupDraft,
  nowMs = Date.now(),
): void {
  const payload: SetupDraft = {
    modeId: draft.modeId,
    policyId: draft.policyId,
    poolId: draft.poolId,
    fixedQuestionCount: draft.fixedQuestionCount,
    timeLimitSeconds: draft.timeLimitSeconds,
    autoSubmit: draft.autoSubmit,
    autoAdvance: draft.autoAdvance,
    includeAntarctica: draft.includeAntarctica,
    showRepresentativePoints: draft.showRepresentativePoints,
    textValidationPolicy: draft.textValidationPolicy,
    scoreVisibility: draft.scoreVisibility,
  };
  storage.setItem(SETUP_PREFERENCES_STORAGE_KEY, JSON.stringify(envelope(payload, nowMs)));
}

export function restoreSetupPreferences(storage: StorageLike): Partial<SetupDraft> | null {
  const parsed = parseEnvelope(storage.getItem(SETUP_PREFERENCES_STORAGE_KEY));
  if (!parsed || !isObject(parsed.payload)) {
    storage.removeItem(SETUP_PREFERENCES_STORAGE_KEY);
    return null;
  }
  return parsed.payload as Partial<SetupDraft>;
}

export function appendSessionSummary(
  storage: StorageLike,
  summary: SessionSummary,
  nowMs = Date.now(),
): void {
  const existing = parseEnvelope(storage.getItem(SESSION_SUMMARIES_STORAGE_KEY));
  const summaries = Array.isArray(existing?.payload)
    ? existing.payload.filter(isObject).slice(-19)
    : [];
  storage.setItem(
    SESSION_SUMMARIES_STORAGE_KEY,
    JSON.stringify(envelope([...summaries, summary], nowMs)),
  );
}

export function sessionSummaryKeyForGameState(state: GameState): string | null {
  if (
    state.status !== 'complete' ||
    !state.completedAtMs ||
    state.endReason === 'explicit-exit' ||
    !state.config.scored ||
    state.answeredCountryIds.length === 0
  ) {
    return null;
  }

  return [
    state.seed ?? 'no-seed',
    state.completedAtMs,
    state.endReason ?? 'unknown',
    state.answeredCountryIds.length,
    state.score,
  ].join(':');
}

export function createSessionSummaryForGameState(
  state: GameState,
  elapsedNowMs = Date.now(),
): SessionSummary | null {
  if (!sessionSummaryKeyForGameState(state) || !state.completedAtMs) {
    return null;
  }

  return {
    modeId: state.config.modeId,
    policyId: state.config.policyId,
    poolId: state.config.poolId,
    score: state.score,
    answeredCount: state.answeredCountryIds.length,
    errors: state.errors,
    bestStreak: state.bestStreak,
    elapsedSeconds: elapsedGameSeconds(state, elapsedNowMs),
    endedAtMs: state.completedAtMs,
    endReason: state.endReason,
  };
}

export function appendSessionSummaryForGameState(
  storage: StorageLike,
  state: GameState,
  persistedKeys: Set<string>,
  elapsedNowMs = Date.now(),
  savedAtMs = Date.now(),
): string | null {
  const key = sessionSummaryKeyForGameState(state);
  if (!key || persistedKeys.has(key)) {
    return null;
  }

  const summary = createSessionSummaryForGameState(state, elapsedNowMs);
  if (!summary) {
    return null;
  }

  appendSessionSummary(storage, summary, savedAtMs);
  persistedKeys.add(key);
  return key;
}

/**
 * Active-session resume is intentionally disabled for the shared-mode rollout.
 * A reload abandons the active question without recording it as wrong. The old
 * active-session key is cleared once read so stale v2 sessions cannot revive.
 */
export function restoreGameState(
  storage: StorageLike,
  _countries: readonly CountryRecord[],
  nowMs = Date.now(),
): GameState | null {
  void nowMs;
  if (storage.getItem(LEGACY_SAVED_GAME_STORAGE_KEY)) {
    storage.removeItem(LEGACY_SAVED_GAME_STORAGE_KEY);
  }
  return null;
}

export function saveGameState(
  storage: StorageLike,
  _state: GameState,
  nowMs = Date.now(),
): void {
  void nowMs;
  storage.removeItem(LEGACY_SAVED_GAME_STORAGE_KEY);
}

export function clearSavedGameState(storage: StorageLike): void {
  storage.removeItem(LEGACY_SAVED_GAME_STORAGE_KEY);
}

export function isRestorableGameState(): false {
  return false;
}
