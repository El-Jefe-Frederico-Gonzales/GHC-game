import type { Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';

import countryRecordsJson from '../../src/data/processed/countries.json';
import type { CountryRecord } from '../../src/data/types';
import { resolveClickedCountryIdForPool } from '../../src/data/playablePools';
import {
  GAME_MODE_DEFINITIONS,
  enabledGameModeDefinitions,
} from '../../src/features/game/modeRegistry';
import {
  DEFAULT_SETUP_DRAFT,
  resolveSetupDraft,
  type EffectiveSessionConfig,
  type SetupDraft,
} from '../../src/features/game/sessionPolicies';
import {
  evaluateCountryAnswer,
  evaluateQuestionAnswer,
  type MapAnswerInput,
} from '../../src/features/game/answer';
import {
  advanceRound,
  applyAnswer,
  createCountryGame,
  elapsedGameSeconds,
  expireGame,
  exitGame,
  feedbackTargetPointFromAnswer,
  getInteractionState,
  remainingGameSeconds,
  selectAnswer,
  shouldConfirmExit,
} from '../../src/features/game/gameState';
import {
  planQuestions,
  questionAvailabilityForDraft,
  type TextAnswerCandidate,
} from '../../src/features/game/questions';
import { evaluateTextAnswer } from '../../src/features/game/textValidation';

const realRecords = countryRecordsJson as CountryRecord[];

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

function country(id: string, displayName: string, overrides: Partial<CountryRecord> = {}): CountryRecord {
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
    representativePoint: { lon: 1, lat: 1, method: 'manual' },
    geometryRef: id,
    flagPath: `/assets/flags/4x3/${id}.svg`,
    iconPath: '/assets/icons/entity-country.svg',
    flagStatus: 'local',
    flagKey: id,
    flagSource: 'fixture',
    flagMappingRationale: 'Fixture flag mapping.',
    ...overrides,
  };
}

function draft(overrides: Partial<SetupDraft> = {}): SetupDraft {
  return { ...DEFAULT_SETUP_DRAFT, ...overrides };
}

function config(
  overrides: Partial<SetupDraft> = {},
  availability: Parameters<typeof resolveSetupDraft>[1] = 10,
): EffectiveSessionConfig {
  return resolveSetupDraft(draft(overrides), availability);
}

function mapInput(
  coordinate = { lon: 1, lat: 1 },
  clickedCountryId?: string,
): MapAnswerInput {
  return { kind: 'map-selection', coordinate, clickedCountryId };
}

function answerGame(
  game: ReturnType<typeof createCountryGame>,
  input: MapAnswerInput,
  target = country('one', 'One'),
) {
  const selected = selectAnswer(game, input);
  return applyAnswer(selected, evaluateCountryAnswer(input, target, geometry));
}

describe('shared game mode registry', () => {
  it('defines all twelve canonical modes and enables only the representative three', () => {
    expect(GAME_MODE_DEFINITIONS.map((mode) => mode.ordinal)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(enabledGameModeDefinitions().map((mode) => mode.id)).toEqual([
      'entity_name_to_map',
      'entity_name_to_capital_text',
      'entity_name_to_flag_choice',
    ]);
    expect(new Set(GAME_MODE_DEFINITIONS.map((mode) => mode.answerEngine))).toEqual(
      new Set(['map-selection', 'text-input', 'visual-choice']),
    );
  });

  it('declares capability, target, answer, and prompt-icon contracts for every mode', () => {
    for (const mode of GAME_MODE_DEFINITIONS) {
      expect(mode.answerTarget).toBeTruthy();
      expect(mode.requiredCapabilities.length).toBeGreaterThan(0);
      expect(mode.candidatePolicy).toBeTruthy();
      expect(mode.distancePolicy).toBeTruthy();
      expect(mode.textPolicy).toBeTruthy();
      if (mode.answerEngine === 'visual-choice') {
        expect(mode.distractorPolicy?.optionCount).toBe(4);
      }
    }

    expect(
      GAME_MODE_DEFINITIONS.find((mode) => mode.id === 'entity_name_to_map')?.promptIconPolicy,
    ).toBe('entity-flag');
    expect(
      GAME_MODE_DEFINITIONS.find((mode) => mode.id === 'entity_name_to_capital_text')?.promptIconPolicy,
    ).toBe('entity-flag');
    expect(
      GAME_MODE_DEFINITIONS.find((mode) => mode.id === 'capital_name_to_map')?.promptIconPolicy,
    ).toBe('none');
  });
});

describe('session policy resolver', () => {
  it('removes contradictory legacy controls from the effective config', () => {
    const effective = config({
      policyId: 'timeAttack',
      fixedQuestionCount: 10,
      suddenDeath: true,
      timerEnabled: false,
      showFlags: false,
    });

    expect(effective).toMatchObject({
      policyId: 'timeAttack',
      scored: true,
      timed: true,
      questionLimit: null,
      scoreVisibility: 'live',
    });
    expect('suddenDeath' in effective).toBe(false);
    expect('timerEnabled' in effective).toBe(false);
    expect('showFlags' in effective).toBe(false);
    expect('maxErrors' in effective).toBe(false);
  });

  it('keeps Training unscored and untimed', () => {
    expect(config({ policyId: 'training' })).toMatchObject({
      policyId: 'training',
      scored: false,
      timed: false,
      questionLimit: null,
      timeLimitSeconds: null,
      revealCorrectAfterMistake: true,
      scoreVisibility: 'hidden',
    });
  });

  it('blocks fixed and progressive counts using mode-specific eligible questions', () => {
    const availability = questionAvailabilityForDraft(realRecords, draft({
      modeId: 'entity_name_to_capital_text',
      poolId: 'countries',
    }));
    expect(availability.eligibleCount).toBeLessThan(194);

    expect(() =>
      resolveSetupDraft(draft({
        modeId: 'entity_name_to_capital_text',
        policyId: 'fixed',
        fixedQuestionCount: 194,
      }), availability),
    ).toThrow(/eligible questions for this mode/);
  });

  it('keeps Sudden Death as a session policy that ends on committed mistakes', () => {
    const target = country('one', 'One');
    const game = createCountryGame(
      [target],
      'seed',
      config({ policyId: 'suddenDeath' }),
    );
    const answered = answerGame(game, mapInput({ lon: 5, lat: 5 }), target);

    expect(answered).toMatchObject({
      status: 'complete',
      errors: 1,
      endReason: 'sudden-death',
    });
  });
});

describe('shared question planning and state machine', () => {
  it('creates deterministic unique rounds for mode 1', () => {
    const countries = [country('one', 'One'), country('two', 'Two'), country('three', 'Three')];
    const fixed = config({ fixedQuestionCount: null }, countries.length);

    const first = createCountryGame(countries, 'seed', fixed);
    const second = createCountryGame(countries, 'seed', fixed);

    expect(first.rounds).toEqual(second.rounds);
    expect(new Set(first.rounds.map((round) => round.targetCountryId)).size).toBe(3);
    expect(first.status).toBe('question-active');
  });

  it('uses different deterministic order for different seeds', () => {
    const countries = ['one', 'two', 'three', 'four', 'five', 'six']
      .map((id) => country(id, id));
    const fixed = config({ fixedQuestionCount: null }, countries.length);

    const first = createCountryGame(countries, 'seed-a', fixed);
    const second = createCountryGame(countries, 'seed-b', fixed);

    expect(first.rounds.map((round) => round.targetCountryId)).not.toEqual(
      second.rounds.map((round) => round.targetCountryId),
    );
  });

  it('commits score/result once and waits for explicit next', () => {
    const target = country('one', 'One');
    const game = createCountryGame([target], 'seed', config({ fixedQuestionCount: 1 }));
    const input = mapInput({ lon: 1, lat: 1 }, target.id);
    const selected = selectAnswer(game, input);

    expect(getInteractionState(selected)).toBe('selected-but-unvalidated');
    const answered = applyAnswer(selected, evaluateCountryAnswer(input, target, geometry));
    const answeredAgain = applyAnswer(answered, evaluateCountryAnswer(input, target, geometry));

    expect(answered).toMatchObject({
      status: 'ready-for-next',
      score: 1,
      streak: 1,
      bestStreak: 1,
    });
    expect(answeredAgain).toBe(answered);
    expect(advanceRound(answered)).toMatchObject({
      status: 'complete',
      endReason: 'rounds-complete',
    });
  });

  it('cycles Unlimited without repeating the previous cycle tail first', () => {
    const countries = ['one', 'two', 'three'].map((id) => country(id, id));
    let game = createCountryGame(
      countries,
      'seed',
      config({ policyId: 'unlimited' }, countries.length),
    );
    const firstCycle = game.rounds.map((round) => round.targetCountryId);

    for (const targetId of firstCycle) {
      const target = country(targetId, targetId);
      const input = mapInput({ lon: 1, lat: 1 }, targetId);
      game = advanceRound(applyAnswer(selectAnswer(game, input), evaluateCountryAnswer(input, target, geometry)));
    }

    expect(game.status).toBe('question-active');
    expect(game.rounds).toHaveLength(6);
    expect(game.rounds[3]?.targetCountryId).not.toBe(firstCycle[2]);
  });

  it('filters rounds by the selected playable pool and Antarctica preference', () => {
    const countries = [
      country('one', 'One'),
      country('dep', 'Dependency', {
        category: 'dependency',
        status: 'dependency',
        playablePools: ['countries_dependencies', 'all'],
      }),
      country('dis', 'Disputed', {
        category: 'disputed',
        status: 'disputed',
        playablePools: ['all'],
      }),
      country('ata', 'Antarctica', {
        category: 'special',
        status: 'special',
        playablePools: ['all'],
      }),
    ];

    expect(createCountryGame(countries, 'seed', config({ poolId: 'countries' })).rounds)
      .toHaveLength(1);
    expect(createCountryGame(countries, 'seed', config({ poolId: 'countries_dependencies' })).rounds)
      .toHaveLength(2);
    expect(createCountryGame(countries, 'seed', config({ poolId: 'all' })).rounds)
      .toHaveLength(3);
    expect(createCountryGame(countries, 'seed', config({ poolId: 'all', includeAntarctica: true })).rounds)
      .toHaveLength(4);
  });

  it('plans Progressive as ordered balanced difficulty quotas without repeats', () => {
    const countries = [
      country('easy-a', 'Easy A'),
      country('easy-b', 'Easy B'),
      country('easy-c', 'Easy C'),
      country('medium-a', 'Medium A', {
        category: 'dependency',
        status: 'dependency',
        playablePools: ['countries_dependencies', 'all'],
      }),
      country('medium-b', 'Medium B', {
        category: 'territory',
        status: 'territory',
        playablePools: ['countries_dependencies', 'all'],
      }),
      country('hard-a', 'Hard A', {
        category: 'disputed',
        status: 'disputed',
        playablePools: ['all'],
      }),
      country('hard-b', 'Hard B', {
        category: 'special',
        status: 'special',
        playablePools: ['all'],
      }),
    ];
    const availability = questionAvailabilityForDraft(countries, draft({
      policyId: 'progressive',
      poolId: 'all',
      includeAntarctica: true,
    }));
    const game = createCountryGame(
      countries,
      'progressive-seed',
      config({
        policyId: 'progressive',
        poolId: 'all',
        fixedQuestionCount: 5,
        includeAntarctica: true,
      }, availability),
    );

    expect(game.rounds.map((round) => round.targetCountryId)).toHaveLength(5);
    expect(new Set(game.rounds.map((round) => round.targetCountryId)).size).toBe(5);
    expect(game.rounds.slice(0, 2).every((round) => round.targetCountryId.startsWith('easy'))).toBe(true);
    expect(game.rounds.slice(2, 4).every((round) => round.targetCountryId.startsWith('medium'))).toBe(true);
    expect(game.rounds.slice(4).every((round) => round.targetCountryId.startsWith('hard'))).toBe(true);
  });

  it('blocks Progressive when tier quotas cannot be satisfied without repeats', () => {
    const countries = [
      country('easy-a', 'Easy A'),
      country('easy-b', 'Easy B'),
      country('easy-c', 'Easy C'),
      country('medium-a', 'Medium A', {
        category: 'dependency',
        status: 'dependency',
        playablePools: ['countries_dependencies', 'all'],
      }),
      country('hard-a', 'Hard A', {
        category: 'disputed',
        status: 'disputed',
        playablePools: ['all'],
      }),
    ];
    const availability = questionAvailabilityForDraft(countries, draft({
      policyId: 'progressive',
      poolId: 'all',
    }));

    expect(() =>
      config({
        policyId: 'progressive',
        poolId: 'all',
        fixedQuestionCount: 5,
      }, availability),
    ).toThrow(/Progressive needs enough eligible questions/);
  });

  it('resolves clicked entities through metadata fallbacks for narrower pools', () => {
    const records = [
      country('mar', 'Morocco'),
      country('sah', 'Western Sahara', {
        category: 'disputed',
        status: 'disputed',
        playablePools: ['all'],
        fallbackParentId: 'mar',
      }),
    ];
    const recordsById = new Map(records.map((record) => [record.id, record]));

    expect(resolveClickedCountryIdForPool('sah', recordsById, 'all')).toBe('sah');
    expect(resolveClickedCountryIdForPool('sah', recordsById, 'countries')).toBe('mar');
  });

  it('normalizes repeated-world clicks and measures polygon boundary distance', () => {
    const target = country('one', 'One');
    const inside = evaluateCountryAnswer(mapInput({ lon: 361, lat: 1 }), target, geometry);
    const outside = evaluateCountryAnswer(mapInput({ lon: 365, lat: 5 }), target, geometry);

    expect(inside.isCorrect).toBe(true);
    expect(inside.distanceMeters).toBe(0);
    expect(outside.isCorrect).toBe(false);
    expect(outside.distanceMeters).toBeGreaterThan(0);
    expect(outside.nearestPoint).toBeDefined();
  });

  it('uses AnswerResult.nearestPoint as the wrong-answer feedback overlay endpoint', () => {
    const target = country('one', 'One', {
      representativePoint: { lon: 1, lat: 1, method: 'manual' },
    });
    const outside = evaluateCountryAnswer(mapInput({ lon: 5, lat: 5 }), target, geometry);

    expect(outside.nearestPoint).toBeDefined();
    expect(feedbackTargetPointFromAnswer(outside)).toEqual(outside.nearestPoint);
    expect(feedbackTargetPointFromAnswer(outside)).not.toEqual(target.representativePoint);
  });

  it('tracks and expires a timed game deterministically', () => {
    const game = createCountryGame(
      [country('one', 'One')],
      'seed',
      config({ policyId: 'timeAttack', timeLimitSeconds: 5 }),
      1_000,
    );

    expect(remainingGameSeconds(game, 1_000)).toBe(5);
    expect(remainingGameSeconds(game, 5_100)).toBe(1);
    expect(expireGame(game, 6_000)).toMatchObject({
      status: 'complete',
      endReason: 'time-expired',
      completedAtMs: 6_000,
    });
  });

  it('commits a Time Attack answer captured before deadline even if applied after deadline', () => {
    const target = country('one', 'One');
    const game = createCountryGame(
      [target],
      'seed',
      config({ policyId: 'timeAttack', timeLimitSeconds: 5 }),
      1_000,
    );
    const input = mapInput({ lon: 1, lat: 1 }, 'one');
    const selected = selectAnswer(game, input);
    const answer = {
      ...evaluateCountryAnswer(input, target, geometry),
      submittedAtMs: 5_999,
    };

    expect(applyAnswer(selected, answer, 6_300)).toMatchObject({
      status: 'ready-for-next',
      score: 1,
      endReason: null,
    });
  });

  it('expires Time Attack instead of committing submissions captured after deadline', () => {
    const target = country('one', 'One');
    const game = createCountryGame(
      [target],
      'seed',
      config({ policyId: 'timeAttack', timeLimitSeconds: 5 }),
      1_000,
    );
    const input = mapInput({ lon: 1, lat: 1 }, 'one');
    const selected = selectAnswer(game, input);
    const answer = {
      ...evaluateCountryAnswer(input, target, geometry),
      submittedAtMs: 6_001,
    };

    expect(applyAnswer(selected, answer, 6_050)).toMatchObject({
      status: 'complete',
      score: 0,
      endReason: 'time-expired',
      completedAtMs: 6_001,
    });
  });

  it('keeps the timer running during feedback and cleans up on expiration', () => {
    const target = country('one', 'One');
    const game = createCountryGame(
      [target],
      'seed',
      config({ policyId: 'timeAttack', timeLimitSeconds: 5 }),
      1_000,
    );
    const input = mapInput({ lon: 1, lat: 1 }, 'one');
    const answered = applyAnswer(
      selectAnswer(game, input),
      { ...evaluateCountryAnswer(input, target, geometry), submittedAtMs: 5_000 },
      5_500,
    );

    expect(answered.status).toBe('ready-for-next');
    expect(remainingGameSeconds(answered, 5_900)).toBe(1);
    expect(expireGame(answered, 6_000)).toMatchObject({
      status: 'complete',
      endReason: 'time-expired',
    });
  });

  it('tracks elapsed time for active and completed games', () => {
    const game = createCountryGame(
      [country('one', 'One')],
      'seed',
      config({ fixedQuestionCount: 1 }),
      10_000,
    );
    const input = mapInput({ lon: 1, lat: 1 }, 'one');
    const answered = applyAnswer(
      selectAnswer(game, input),
      evaluateCountryAnswer(input, country('one', 'One'), geometry),
      15_000,
    );
    const complete = advanceRound(answered, 21_000);

    expect(elapsedGameSeconds(game, 12_500)).toBe(2);
    expect(elapsedGameSeconds(complete, 99_000)).toBe(11);
  });

  it('exits active sessions without counting unanswered questions wrong', () => {
    const game = createCountryGame(
      [country('one', 'One')],
      'seed',
      config({ fixedQuestionCount: 1 }),
      10_000,
    );

    expect(exitGame(game, 11_000)).toMatchObject({
      status: 'complete',
      endReason: 'explicit-exit',
      answeredCountryIds: [],
      errors: 0,
      completedAtMs: 11_000,
    });
  });

  it('confirms exit only after meaningful progress or active timer policy', () => {
    const untimed = createCountryGame(
      [country('one', 'One')],
      'seed',
      config({ fixedQuestionCount: 1 }),
      10_000,
    );
    const timed = createCountryGame(
      [country('one', 'One')],
      'seed',
      config({ policyId: 'timeAttack', fixedQuestionCount: null, timeLimitSeconds: 5 }, 1),
      10_000,
    );
    const selected = selectAnswer(
      untimed,
      mapInput({ lon: 1, lat: 1 }, 'one'),
    );
    const answered = applyAnswer(
      selected,
      evaluateCountryAnswer(mapInput({ lon: 1, lat: 1 }, 'one'), country('one', 'One'), geometry),
      11_000,
    );

    expect(shouldConfirmExit(untimed)).toBe(false);
    expect(shouldConfirmExit(timed)).toBe(true);
    expect(shouldConfirmExit(selected)).toBe(true);
    expect(shouldConfirmExit(answered)).toBe(true);
    expect(shouldConfirmExit(untimed, { isValidating: true })).toBe(true);
    expect(shouldConfirmExit(untimed, { hasPendingAutoAdvance: true })).toBe(true);
  });

  it('exits after committed scored answers without inventing an active-question error', () => {
    const target = country('one', 'One');
    const other = country('two', 'Two');
    const game = createCountryGame(
      [target, other],
      'seed',
      config({ fixedQuestionCount: 2 }, 2),
      10_000,
    );
    const activeTarget = [target, other].find((record) => record.id === game.currentRound?.targetCountryId) ?? target;
    const input = mapInput({ lon: 1, lat: 1 }, activeTarget.id);
    const answered = advanceRound(
      applyAnswer(selectAnswer(game, input), evaluateCountryAnswer(input, activeTarget, geometry), 12_000),
      12_500,
    );
    const exited = exitGame(answered, 13_000);

    expect(exited).toMatchObject({
      status: 'complete',
      endReason: 'explicit-exit',
      answeredCountryIds: [activeTarget.id],
      errors: 0,
      score: 1,
    });
  });

  it('exits during validation/feedback states without committing another result', () => {
    const target = country('one', 'One');
    const game = createCountryGame(
      [target],
      'seed',
      config({ fixedQuestionCount: 1 }),
      10_000,
    );
    const input = mapInput({ lon: 1, lat: 1 }, 'one');
    const selected = selectAnswer(game, input);
    const feedbackState = applyAnswer(
      selected,
      evaluateCountryAnswer(input, target, geometry),
      12_000,
    );

    expect(exitGame(selected, 11_000)).toMatchObject({
      status: 'complete',
      endReason: 'explicit-exit',
      answeredCountryIds: [],
      errors: 0,
    });
    expect(exitGame(feedbackState, 13_000)).toMatchObject({
      status: 'complete',
      endReason: 'explicit-exit',
      answeredCountryIds: ['one'],
      score: 1,
    });
  });
});

describe('representative modes 4 and 10', () => {
  it('plans entity-name to capital text questions from canonical capital data', () => {
    const planned = planQuestions(
      realRecords,
      config({ modeId: 'entity_name_to_capital_text', fixedQuestionCount: 20 }, realRecords.length),
      'capital-seed',
    );

    expect(planned.rounds).toHaveLength(20);
    expect(planned.rounds[0]?.answerKind).toBe('text-input');
    expect(planned.rounds[0]?.textAnswerCandidates?.[0]?.labels.length).toBeGreaterThan(0);
  });

  it('accepts audited capital alternatives without using substring matching', () => {
    const france = realRecords.find((record) => record.id === 'fra');
    expect(france).toBeDefined();
    const game = createCountryGame(
      [france as CountryRecord],
      'capital-seed',
      config({
        modeId: 'entity_name_to_capital_text',
        fixedQuestionCount: 1,
        textValidationPolicy: 'tolerant',
      }),
    );
    const question = game.currentRound;
    expect(question).toBeTruthy();

    const correct = evaluateQuestionAnswer(
      { kind: 'text-input', value: 'paris' },
      question!,
      {
        records: [france as CountryRecord],
        recordsById: new Map([[france!.id, france as CountryRecord]]),
        geometryById: new Map(),
        geometry: { type: 'FeatureCollection', features: [] },
        manifest: {
          categoryId: 'countries',
          source: {
            name: 'fixture',
            version: 'fixture',
            scale: 'fixture',
            url: 'fixture',
            snapshotUrl: 'fixture',
            license: 'fixture',
            boundaryPerspective: 'fixture',
            sha256: 'fixture',
          },
          featureCount: 0,
          includedInMvpCount: 0,
          poolCounts: { countries: 1, countries_dependencies: 1, all: 1 },
          excludedFromMvp: [],
          generatedFiles: [],
          limitations: [],
        },
      },
      'tolerant',
    );
    const substring = evaluateQuestionAnswer(
      { kind: 'text-input', value: 'par' },
      question!,
      {
        records: [france as CountryRecord],
        recordsById: new Map([[france!.id, france as CountryRecord]]),
        geometryById: new Map(),
        geometry: { type: 'FeatureCollection', features: [] },
        manifest: {
          categoryId: 'countries',
          source: {
            name: 'fixture',
            version: 'fixture',
            scale: 'fixture',
            url: 'fixture',
            snapshotUrl: 'fixture',
            license: 'fixture',
            boundaryPerspective: 'fixture',
            sha256: 'fixture',
          },
          featureCount: 0,
          includedInMvpCount: 0,
          poolCounts: { countries: 1, countries_dependencies: 1, all: 1 },
          excludedFromMvp: [],
          generatedFiles: [],
          limitations: [],
        },
      },
      'tolerant',
    );

    expect(correct).toMatchObject({ committed: true, isCorrect: true });
    expect(substring).toMatchObject({ committed: true, isCorrect: false });
  });

  it('accepts canonical preferred labels and audited aliases under strict and tolerant text policies', () => {
    const candidates: TextAnswerCandidate[] = [
      {
        id: 'capital:one',
        labels: ['São Tomé', 'Sao Tome'],
        strictAliases: ['São Tomé'],
        tolerantAliases: ['São Tomé', 'Sao Tome', "St. Tome"],
      },
    ];

    expect(evaluateTextAnswer('São Tomé', candidates, 'strict')).toMatchObject({
      outcome: 'correct',
      matchedCandidateId: 'capital:one',
    });
    expect(evaluateTextAnswer('sao tome', candidates, 'tolerant')).toMatchObject({
      outcome: 'correct',
      matchedCandidateId: 'capital:one',
    });
    expect(evaluateTextAnswer('St Tome', candidates, 'tolerant')).toMatchObject({
      outcome: 'correct',
      matchedCandidateId: 'capital:one',
    });
  });

  it('returns ambiguous when tolerant fuzzy matching finds multiple stable candidates', () => {
    const candidates: TextAnswerCandidate[] = [
      {
        id: 'capital:one',
        labels: ['Springfield'],
        strictAliases: ['Springfield'],
        tolerantAliases: ['Springfield'],
      },
      {
        id: 'capital:two',
        labels: ['Springfeld'],
        strictAliases: ['Springfeld'],
        tolerantAliases: ['Springfeld'],
      },
    ];

    expect(evaluateTextAnswer('Springfild', candidates, 'tolerant')).toMatchObject({
      outcome: 'ambiguous',
    });
  });

  it('plans entity-name to flag visual-choice questions with unique equivalence keys', () => {
    const planned = planQuestions(
      realRecords,
      config({ modeId: 'entity_name_to_flag_choice', fixedQuestionCount: 10 }, realRecords.length),
      'flag-seed',
    );

    expect(planned.rounds).toHaveLength(10);
    for (const question of planned.rounds) {
      expect(question.answerKind).toBe('visual-choice');
      expect(question.visualChoices).toHaveLength(4);
      expect(new Set(question.visualChoices?.map((choice) => choice.equivalenceKey)).size).toBe(4);
      expect(question.visualChoices?.some((choice) => choice.entityId === question.targetCountryId)).toBe(true);
    }
  });

  it('rejects stale or fabricated visual-choice submissions as noncommitted', () => {
    const planned = planQuestions(
      realRecords,
      config({ modeId: 'entity_name_to_flag_choice', fixedQuestionCount: 1 }, realRecords.length),
      'flag-stale-seed',
    );
    const question = planned.rounds[0];
    expect(question).toBeDefined();

    const stale = evaluateQuestionAnswer(
      { kind: 'visual-choice', optionId: 'flag-option:not-in-this-question' },
      question!,
      {
        records: realRecords,
        recordsById: new Map(realRecords.map((record) => [record.id, record])),
        geometryById: new Map(),
        geometry: { type: 'FeatureCollection', features: [] },
        manifest: {
          categoryId: 'countries',
          source: {
            name: 'fixture',
            version: 'fixture',
            scale: 'fixture',
            url: 'fixture',
            snapshotUrl: 'fixture',
            license: 'fixture',
            boundaryPerspective: 'fixture',
            sha256: 'fixture',
          },
          featureCount: 0,
          includedInMvpCount: 0,
          poolCounts: { countries: 1, countries_dependencies: 1, all: 1 },
          excludedFromMvp: [],
          generatedFiles: [],
          limitations: [],
        },
      },
      'tolerant',
    );

    expect(stale).toMatchObject({
      committed: false,
      reason: 'invalid',
    });
  });

  it('keeps prompt icons renderer-driven and does not leak them into future capital map prompts', () => {
    const modeOne = planQuestions(
      realRecords,
      config({ modeId: 'entity_name_to_map', fixedQuestionCount: 1 }, realRecords.length),
      'icon-seed',
    ).rounds[0];
    const nameToCapital = planQuestions(
      realRecords,
      config({ modeId: 'entity_name_to_capital_text', fixedQuestionCount: 1 }, realRecords.length),
      'capital-icon-seed',
    ).rounds[0];
    const nameToFlag = planQuestions(
      realRecords,
      config({ modeId: 'entity_name_to_flag_choice', fixedQuestionCount: 1 }, realRecords.length),
      'flag-icon-seed',
    ).rounds[0];

    expect(modeOne?.promptIconPath).toMatch(/^\/assets\/(?:flags\/4x3|icons)\//);
    expect(nameToCapital?.promptIconPath).toMatch(/^\/assets\/(?:flags\/4x3|icons)\//);
    expect(nameToFlag?.promptIconPath).toBeUndefined();
    expect(
      GAME_MODE_DEFINITIONS.find((mode) => mode.id === 'capital_name_to_map')?.promptIconPolicy,
    ).toBe('none');
  });
});
