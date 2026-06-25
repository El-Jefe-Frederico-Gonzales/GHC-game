import { describe, expect, it } from 'vitest';
import type { Polygon } from 'geojson';

import type { CountryRecord } from '../../src/data/types';
import {
  LEGACY_SAVED_GAME_STORAGE_KEY,
  SESSION_SUMMARIES_STORAGE_KEY,
  SETUP_PREFERENCES_STORAGE_KEY,
  appendSessionSummary,
  appendSessionSummaryForGameState,
  clearSavedGameState,
  createSessionSummaryForGameState,
  restoreGameState,
  restoreSetupPreferences,
  saveGameState,
  saveSetupPreferences,
} from '../../src/features/game/gamePersistence';
import {
  DEFAULT_SETUP_DRAFT,
  resolveSetupDraft,
} from '../../src/features/game/sessionPolicies';
import {
  applyAnswer,
  createCountryGame,
  exitGame,
  selectAnswer,
} from '../../src/features/game/gameState';
import { evaluateCountryAnswer } from '../../src/features/game/answer';

class MemoryStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function country(id: string, displayName: string): CountryRecord {
  return {
    id,
    name: displayName,
    displayName,
    aliases: [],
    category: 'country',
    status: 'country',
    includeInMvp: true,
    playablePools: ['countries', 'countries_dependencies', 'all'],
    naturalEarth: { adm0A3: id.toUpperCase(), type: 'Fixture' },
    representativePoint: { lon: 0, lat: 0, method: 'manual' },
    geometryRef: id,
    flagPath: '/assets/icons/entity-country.svg',
    iconPath: '/assets/icons/entity-country.svg',
    flagStatus: 'fallback',
    flagFallbackReason: 'Fixture fallback.',
    flagMappingRationale: 'Fixture flag mapping.',
  };
}

const countries = [
  country('one', 'One'),
  country('two', 'Two'),
  country('three', 'Three'),
];

const geometry: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ],
  ],
};

function storedSummaries(storage: MemoryStorage): unknown[] {
  const raw = storage.getItem(SESSION_SUMMARIES_STORAGE_KEY);
  if (!raw) {
    return [];
  }
  const parsed = JSON.parse(raw) as { payload?: unknown };
  return Array.isArray(parsed.payload) ? parsed.payload : [];
}

describe('game persistence adapters', () => {
  it('does not restore active sessions in the shared-mode rollout', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_SAVED_GAME_STORAGE_KEY, JSON.stringify({
      version: 2,
      savedAtMs: 1_000,
      state: { status: 'question-active' },
    }));

    expect(restoreGameState(storage, countries, 2_000)).toBeNull();
    expect(storage.getItem(LEGACY_SAVED_GAME_STORAGE_KEY)).toBeNull();
  });

  it('keeps active game saves behind the legacy clear-only adapter', () => {
    const storage = new MemoryStorage();
    const game = createCountryGame(
      countries,
      'seed',
      resolveSetupDraft(DEFAULT_SETUP_DRAFT, countries.length),
      1_000,
    );

    saveGameState(storage, game, 1_500);
    expect(storage.getItem(LEGACY_SAVED_GAME_STORAGE_KEY)).toBeNull();
  });

  it('persists setup preferences without hidden contradictory controls', () => {
    const storage = new MemoryStorage();
    saveSetupPreferences(storage, {
      ...DEFAULT_SETUP_DRAFT,
      modeId: 'entity_name_to_capital_text',
      suddenDeath: true,
      timerEnabled: true,
      showFlags: false,
    }, 1_000);

    const raw = storage.getItem(SETUP_PREFERENCES_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('suddenDeath');
    expect(raw).not.toContain('timerEnabled');
    expect(raw).not.toContain('showFlags');
    expect(restoreSetupPreferences(storage)).toMatchObject({
      modeId: 'entity_name_to_capital_text',
    });
  });

  it('quarantines malformed setup envelopes by clearing them', () => {
    const storage = new MemoryStorage();
    storage.setItem(SETUP_PREFERENCES_STORAGE_KEY, '{not valid json');

    expect(restoreSetupPreferences(storage)).toBeNull();
    expect(storage.getItem(SETUP_PREFERENCES_STORAGE_KEY)).toBeNull();
  });

  it('stores scored session summaries separately from setup preferences', () => {
    const storage = new MemoryStorage();
    appendSessionSummary(storage, {
      modeId: 'entity_name_to_map',
      policyId: 'fixed',
      poolId: 'countries',
      score: 3,
      answeredCount: 4,
      errors: 1,
      bestStreak: 2,
      elapsedSeconds: 34,
      endedAtMs: 2_000,
      endReason: 'rounds-complete',
    }, 2_000);

    expect(storage.getItem(SESSION_SUMMARIES_STORAGE_KEY)).toContain('entity_name_to_map');
  });

  it('does not create a summary for explicit exit after zero committed answers', () => {
    const storage = new MemoryStorage();
    const game = createCountryGame(
      countries,
      'seed',
      resolveSetupDraft(DEFAULT_SETUP_DRAFT, countries.length),
      1_000,
    );
    const exited = exitGame(game, 2_000);

    expect(createSessionSummaryForGameState(exited, 2_000)).toBeNull();
    expect(appendSessionSummaryForGameState(storage, exited, new Set(), 2_000, 2_000)).toBeNull();
    expect(storage.getItem(SESSION_SUMMARIES_STORAGE_KEY)).toBeNull();
  });

  it('does not write an explicit-exit summary after committed scored answers', () => {
    const storage = new MemoryStorage();
    const persistedKeys = new Set<string>();
    const game = createCountryGame(
      [country('one', 'One'), country('two', 'Two')],
      'seed',
      resolveSetupDraft({ ...DEFAULT_SETUP_DRAFT, fixedQuestionCount: 2 }, 2),
      1_000,
    );
    const activeTarget = countries.find((record) => record.id === game.currentRound?.targetCountryId)
      ?? countries[0];
    const input = { kind: 'map-selection' as const, coordinate: { lon: 1, lat: 1 }, clickedCountryId: activeTarget.id };
    const answered = applyAnswer(
      selectAnswer(game, input),
      evaluateCountryAnswer(input, activeTarget, geometry),
      1_500,
    );
    const exited = exitGame(answered, 2_000);

    const firstKey = appendSessionSummaryForGameState(storage, exited, persistedKeys, 2_000, 2_000);
    const secondKey = appendSessionSummaryForGameState(storage, exited, persistedKeys, 2_500, 2_500);
    const summaries = storedSummaries(storage);

    expect(createSessionSummaryForGameState(exited, 2_000)).toBeNull();
    expect(firstKey).toBeNull();
    expect(secondKey).toBeNull();
    expect(summaries).toHaveLength(0);
  });

  it('does not invent an extra committed answer when exiting pending or feedback states', () => {
    const game = createCountryGame(
      [country('one', 'One')],
      'seed',
      resolveSetupDraft({ ...DEFAULT_SETUP_DRAFT, fixedQuestionCount: 1 }, 1),
      1_000,
    );
    const input = { kind: 'map-selection' as const, coordinate: { lon: 1, lat: 1 }, clickedCountryId: 'one' };
    const pendingExit = exitGame(selectAnswer(game, input), 1_200);
    const feedbackExit = exitGame(
      applyAnswer(selectAnswer(game, input), evaluateCountryAnswer(input, countries[0], geometry), 1_500),
      2_000,
    );

    expect(pendingExit.answeredCountryIds).toHaveLength(0);
    expect(createSessionSummaryForGameState(pendingExit, 1_200)).toBeNull();
    expect(feedbackExit.answeredCountryIds).toHaveLength(1);
    expect(createSessionSummaryForGameState(feedbackExit, 2_000)).toBeNull();
  });

  it('clears only the legacy active-session key', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_SAVED_GAME_STORAGE_KEY, '{}');
    storage.setItem(SETUP_PREFERENCES_STORAGE_KEY, '{}');

    clearSavedGameState(storage);

    expect(storage.getItem(LEGACY_SAVED_GAME_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(SETUP_PREFERENCES_STORAGE_KEY)).toBe('{}');
  });
});
