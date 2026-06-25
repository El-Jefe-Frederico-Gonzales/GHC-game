import { describe, expect, it } from 'vitest';

import {
  DEFAULT_GAME_CONFIG,
  createInitialGameState,
} from '../../src/features/game/gameState';

describe('createInitialGameState', () => {
  it('creates a setup-state countries game with no prior progress', () => {
    expect(createInitialGameState()).toEqual({
      status: 'setup',
      categoryId: 'countries',
      config: DEFAULT_GAME_CONFIG,
      currentRound: null,
      rounds: [],
      questionBank: [],
      totalRounds: 0,
      roundIndex: 0,
      cycleIndex: 0,
      seed: null,
      answeredCountryIds: [],
      score: 0,
      streak: 0,
      bestStreak: 0,
      errors: 0,
      selection: null,
      lastAnswer: null,
      startedAtMs: null,
      completedAtMs: null,
      deadlineMs: null,
      endReason: null,
      eligibleQuestionCount: 0,
      excludedQuestionCount: 0,
    });
  });

  it('does not share mutable setup values between games', () => {
    const firstGame = createInitialGameState();
    const secondGame = createInitialGameState();

    firstGame.answeredCountryIds.push('france');
    firstGame.config.autoAdvance = true;

    expect(secondGame.answeredCountryIds).toEqual([]);
    expect(secondGame.config.autoAdvance).toBe(false);
  });
});
