import type { CountryDataset, CountryRecord } from '../../data/types';
import type { LonLat } from '../../lib/geo/coordinates';
import { scoreAnswer } from '../scoring/score';
import type { AnswerInput, AnswerResult } from './answer';
import {
  createNextQuestionCycle,
  planQuestions,
  type Question,
} from './questions';
import {
  DEFAULT_EFFECTIVE_SESSION_CONFIG,
  type EffectiveSessionConfig,
} from './sessionPolicies';

export type GameStatus =
  | 'setup'
  | 'question-active'
  | 'answer-pending'
  | 'ready-for-next'
  | 'complete';

export type GameInteractionState =
  | 'pre-selection'
  | 'selected-but-unvalidated'
  | 'validating'
  | 'correct'
  | 'wrong'
  | 'next-question'
  | 'game-over';

export type GameEndReason =
  | 'rounds-complete'
  | 'time-expired'
  | 'sudden-death'
  | 'all-places-complete'
  | 'explicit-exit';

export type GameConfig = EffectiveSessionConfig;
export type { AnswerResult } from './answer';

export const DEFAULT_GAME_CONFIG: GameConfig = DEFAULT_EFFECTIVE_SESSION_CONFIG;

export interface GameState {
  status: GameStatus;
  categoryId: 'countries';
  config: GameConfig;
  currentRound: Question | null;
  rounds: Question[];
  questionBank: Question[];
  totalRounds: number;
  roundIndex: number;
  cycleIndex: number;
  seed: string | null;
  answeredCountryIds: string[];
  score: number;
  streak: number;
  bestStreak: number;
  errors: number;
  selection: AnswerInput | null;
  lastAnswer: AnswerResult | null;
  startedAtMs: number | null;
  completedAtMs: number | null;
  deadlineMs: number | null;
  endReason: GameEndReason | null;
  eligibleQuestionCount: number;
  excludedQuestionCount: number;
}

export function createInitialGameState(): GameState {
  return {
    status: 'setup',
    categoryId: 'countries',
    config: { ...DEFAULT_GAME_CONFIG },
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
  };
}

function assertValidConfig(config: GameConfig): void {
  if (!['countries', 'countries_dependencies', 'all'].includes(config.poolId)) {
    throw new Error('A valid playable pool is required.');
  }
  if (config.questionLimit !== null && config.questionLimit < 1) {
    throw new Error('Question limit must be at least one.');
  }
  if (config.timed && (!config.timeLimitSeconds || config.timeLimitSeconds < 1)) {
    throw new Error('Timed sessions require a positive time limit.');
  }
  if (!config.timed && config.timeLimitSeconds !== null) {
    throw new Error('Untimed sessions must not carry an active time limit.');
  }
  if (!config.scored && config.policyId !== 'training') {
    throw new Error('Only Training is currently unscored.');
  }
}

export function createCountryGame(
  dataset: CountryDataset | readonly CountryRecord[],
  seed: string,
  config: GameConfig,
  nowMs = Date.now(),
): GameState {
  assertValidConfig(config);
  const plan = planQuestions(dataset, config, seed);
  const rounds = plan.rounds;

  return {
    ...createInitialGameState(),
    status: rounds.length > 0 ? 'question-active' : 'complete',
    config: { ...config },
    currentRound: rounds[0] ?? null,
    rounds,
    questionBank: plan.questionBank,
    totalRounds: config.cyclesPool ? plan.questionBank.length : rounds.length,
    seed,
    startedAtMs: rounds.length > 0 ? nowMs : null,
    completedAtMs: rounds.length > 0 ? null : nowMs,
    deadlineMs: config.timed && config.timeLimitSeconds !== null
      ? nowMs + config.timeLimitSeconds * 1_000
      : null,
    endReason: rounds.length > 0 ? null : 'all-places-complete',
    eligibleQuestionCount: plan.eligibleCount,
    excludedQuestionCount: plan.excludedCount,
  };
}

export function selectAnswer(state: GameState, selection: AnswerInput): GameState {
  if (state.status !== 'question-active' && state.status !== 'answer-pending') {
    return state;
  }
  if (state.currentRound && selection.kind !== state.currentRound.answerKind) {
    return state;
  }

  return {
    ...state,
    status: 'answer-pending',
    selection,
    lastAnswer: null,
  };
}

export function applyAnswer(
  state: GameState,
  answer: AnswerResult,
  nowMs = Date.now(),
): GameState {
  if (state.status !== 'answer-pending' || !state.currentRound || !state.selection) {
    return state;
  }
  if (answer.targetCountryId !== state.currentRound.targetCountryId) {
    throw new Error('Answer target does not match the active question.');
  }
  const submittedAtMs = answer.submittedAtMs ?? nowMs;
  if (
    state.config.timed &&
    state.deadlineMs !== null &&
    submittedAtMs > state.deadlineMs
  ) {
    return expireGame(state, submittedAtMs);
  }

  const scoring = state.config.scored
    ? scoreAnswer(answer.isCorrect, state.streak)
    : { points: 0, nextStreak: answer.isCorrect ? state.streak + 1 : 0 };
  const nextStreak = scoring.nextStreak;
  const errors = state.errors + (answer.isCorrect ? 0 : 1);
  const endReason = !answer.isCorrect && state.config.policyId === 'suddenDeath'
    ? 'sudden-death'
    : null;

  return {
    ...state,
    status: endReason ? 'complete' : 'ready-for-next',
    answeredCountryIds: [
      ...state.answeredCountryIds,
      state.currentRound.targetCountryId,
    ],
    score: state.score + scoring.points,
    streak: nextStreak,
    bestStreak: Math.max(state.bestStreak, nextStreak),
    errors,
    lastAnswer: answer,
    completedAtMs: endReason ? nowMs : state.completedAtMs,
    endReason,
  };
}

export function exitGame(state: GameState, nowMs = Date.now()): GameState {
  if (state.status === 'setup' || state.status === 'complete') {
    return state;
  }

  return {
    ...state,
    status: 'complete',
    selection: null,
    currentRound: null,
    completedAtMs: nowMs,
    endReason: 'explicit-exit',
  };
}

export function shouldConfirmExit(
  state: GameState,
  transient: { isValidating?: boolean; isAdvancing?: boolean; hasPendingAutoAdvance?: boolean } = {},
): boolean {
  if (state.status === 'setup' || state.status === 'complete') {
    return false;
  }

  if (state.config.timed && state.startedAtMs !== null) {
    return true;
  }

  return (
    state.answeredCountryIds.length > 0 ||
    state.selection !== null ||
    state.lastAnswer !== null ||
    state.status === 'answer-pending' ||
    state.status === 'ready-for-next' ||
    transient.isValidating === true ||
    transient.isAdvancing === true ||
    transient.hasPendingAutoAdvance === true
  );
}

function nextCycle(state: GameState): Question[] {
  if (!state.seed || !state.config.cyclesPool || state.questionBank.length === 0) {
    return [];
  }
  const previousLastTargetId = state.rounds[state.rounds.length - 1]?.targetCountryId;
  return createNextQuestionCycle(
    state.questionBank,
    state.seed,
    state.cycleIndex + 1,
    previousLastTargetId,
  );
}

export function advanceRound(state: GameState, nowMs = Date.now()): GameState {
  if (state.status !== 'ready-for-next') {
    return state;
  }

  let rounds = state.rounds;
  let cycleIndex = state.cycleIndex;
  const nextRoundIndex = state.roundIndex + 1;
  let nextRound = rounds[nextRoundIndex] ?? null;

  if (!nextRound && state.config.cyclesPool) {
    const cycle = nextCycle(state);
    if (cycle.length > 0) {
      rounds = [...rounds, ...cycle];
      cycleIndex += 1;
      nextRound = rounds[nextRoundIndex] ?? null;
    }
  }

  const endReason = nextRound
    ? null
    : state.config.policyId === 'fixed' || state.config.policyId === 'progressive'
      ? 'rounds-complete'
      : 'all-places-complete';

  return {
    ...state,
    status: nextRound ? 'question-active' : 'complete',
    currentRound: nextRound,
    rounds,
    roundIndex: nextRoundIndex,
    cycleIndex,
    selection: null,
    lastAnswer: null,
    completedAtMs: nextRound ? state.completedAtMs : nowMs,
    endReason,
  };
}

export function expireGame(state: GameState, nowMs = Date.now()): GameState {
  if (!state.config.timed || state.status === 'setup' || state.status === 'complete') {
    return state;
  }

  return {
    ...state,
    status: 'complete',
    completedAtMs: nowMs,
    endReason: 'time-expired',
  };
}

export function updateAutomaticBehavior(
  state: GameState,
  setting: 'autoSubmit' | 'autoAdvance',
  enabled: boolean,
): GameState {
  return {
    ...state,
    config: { ...state.config, [setting]: enabled },
  };
}

export function remainingGameSeconds(state: GameState, nowMs = Date.now()): number | null {
  if (state.deadlineMs === null) {
    return null;
  }
  return Math.max(0, Math.ceil((state.deadlineMs - nowMs) / 1_000));
}

export function elapsedGameSeconds(state: GameState, nowMs = Date.now()): number {
  if (state.startedAtMs === null) {
    return 0;
  }

  const endMs = state.completedAtMs ?? nowMs;
  return Math.max(0, Math.floor((endMs - state.startedAtMs) / 1_000));
}

export function getInteractionState(
  state: GameState,
  transient: { isValidating?: boolean; isAdvancing?: boolean } = {},
): GameInteractionState {
  if (state.status === 'complete') {
    return 'game-over';
  }
  if (transient.isAdvancing) {
    return 'next-question';
  }
  if (transient.isValidating) {
    return 'validating';
  }
  if (state.status === 'ready-for-next' && state.lastAnswer) {
    return state.lastAnswer.isCorrect ? 'correct' : 'wrong';
  }
  if (state.status === 'answer-pending') {
    return 'selected-but-unvalidated';
  }
  return 'pre-selection';
}

export function answeredCountForDisplay(state: GameState): number {
  return state.answeredCountryIds.length;
}

export function clickedPointFromSelection(selection: AnswerInput | null): LonLat | undefined {
  return selection?.kind === 'map-selection' ? selection.coordinate : undefined;
}

export function selectedCountryIdFromSelection(selection: AnswerInput | null): string | undefined {
  return selection?.kind === 'map-selection' ? selection.clickedCountryId : undefined;
}

export function feedbackTargetPointFromAnswer(answer: AnswerResult | null): LonLat | undefined {
  return answer?.nearestPoint;
}
