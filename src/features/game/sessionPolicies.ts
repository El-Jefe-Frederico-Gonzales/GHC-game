import { DEFAULT_PLAYABLE_POOL_ID } from '../../data/playablePools';
import type { PlayablePoolId } from '../../data/types';
import { DEFAULT_FEEDBACK_POLICY } from '../../config/game';
import { DEFAULT_GAME_MODE_ID, type GameModeId } from './modeRegistry';

export type SessionPolicyId =
  | 'training'
  | 'fixed'
  | 'timeAttack'
  | 'suddenDeath'
  | 'unlimited'
  | 'progressive';

export type TextValidationPolicy = 'strict' | 'tolerant';
export type ScoreVisibility = 'live' | 'summaryOnly' | 'hidden';

export interface ProgressiveTierCounts {
  easy: number;
  medium: number;
  hard: number;
}

export interface QuestionAvailability {
  eligibleCount: number;
  progressiveTierCounts?: ProgressiveTierCounts;
}

export interface SessionPolicyDefinition {
  id: SessionPolicyId;
  label: string;
  scored: boolean;
  timed: boolean;
  usesFixedQuestionCount: boolean;
  endsOnFirstMistake: boolean;
  cyclesPool: boolean;
  revealCorrectAfterMistake: boolean;
}

export const SESSION_POLICY_DEFINITIONS = [
  {
    id: 'training',
    label: 'Training',
    scored: false,
    timed: false,
    usesFixedQuestionCount: false,
    endsOnFirstMistake: false,
    cyclesPool: false,
    revealCorrectAfterMistake: true,
  },
  {
    id: 'fixed',
    label: 'Fixed series',
    scored: true,
    timed: false,
    usesFixedQuestionCount: true,
    endsOnFirstMistake: false,
    cyclesPool: false,
    revealCorrectAfterMistake: DEFAULT_FEEDBACK_POLICY.showCorrectAfterMistake,
  },
  {
    id: 'timeAttack',
    label: 'Time Attack',
    scored: true,
    timed: true,
    usesFixedQuestionCount: false,
    endsOnFirstMistake: false,
    cyclesPool: true,
    revealCorrectAfterMistake: DEFAULT_FEEDBACK_POLICY.showCorrectAfterMistake,
  },
  {
    id: 'suddenDeath',
    label: 'Sudden Death',
    scored: true,
    timed: false,
    usesFixedQuestionCount: false,
    endsOnFirstMistake: true,
    cyclesPool: false,
    revealCorrectAfterMistake: DEFAULT_FEEDBACK_POLICY.showCorrectAfterMistake,
  },
  {
    id: 'unlimited',
    label: 'Unlimited',
    scored: true,
    timed: false,
    usesFixedQuestionCount: false,
    endsOnFirstMistake: false,
    cyclesPool: true,
    revealCorrectAfterMistake: DEFAULT_FEEDBACK_POLICY.showCorrectAfterMistake,
  },
  {
    id: 'progressive',
    label: 'Progressive',
    scored: true,
    timed: false,
    usesFixedQuestionCount: true,
    endsOnFirstMistake: false,
    cyclesPool: false,
    revealCorrectAfterMistake: DEFAULT_FEEDBACK_POLICY.showCorrectAfterMistake,
  },
] as const satisfies readonly SessionPolicyDefinition[];

export interface SetupDraft {
  modeId: GameModeId;
  policyId: SessionPolicyId;
  poolId: PlayablePoolId;
  fixedQuestionCount: number | null;
  timeLimitSeconds: number;
  autoSubmit: boolean;
  autoAdvance: boolean;
  includeAntarctica: boolean;
  showRepresentativePoints: boolean;
  textValidationPolicy: TextValidationPolicy;
  scoreVisibility: ScoreVisibility;
  /**
   * Legacy setup affordances may still appear in old storage. They are accepted
   * at the draft boundary and deliberately omitted from EffectiveSessionConfig.
   */
  suddenDeath?: boolean;
  timerEnabled?: boolean;
  showFlags?: boolean;
  maxErrors?: number | null;
}

export interface EffectiveSessionConfig {
  modeId: GameModeId;
  policyId: SessionPolicyId;
  poolId: PlayablePoolId;
  questionLimit: number | null;
  timeLimitSeconds: number | null;
  autoSubmit: boolean;
  autoAdvance: boolean;
  includeAntarctica: boolean;
  showRepresentativePoints: boolean;
  textValidationPolicy: TextValidationPolicy;
  scoreVisibility: ScoreVisibility;
  scored: boolean;
  timed: boolean;
  cyclesPool: boolean;
  revealCorrectAfterMistake: boolean;
}

export const DEFAULT_SETUP_DRAFT: SetupDraft = {
  modeId: DEFAULT_GAME_MODE_ID,
  policyId: 'fixed',
  poolId: DEFAULT_PLAYABLE_POOL_ID,
  fixedQuestionCount: null,
  timeLimitSeconds: 120,
  autoSubmit: false,
  autoAdvance: false,
  includeAntarctica: false,
  showRepresentativePoints: true,
  textValidationPolicy: 'tolerant',
  scoreVisibility: 'live',
};

export const DEFAULT_EFFECTIVE_SESSION_CONFIG = resolveSetupDraft(
  DEFAULT_SETUP_DRAFT,
  1,
);

export function getSessionPolicyDefinition(policyId: SessionPolicyId): SessionPolicyDefinition {
  const policy = SESSION_POLICY_DEFINITIONS.find((candidate) => candidate.id === policyId);
  if (!policy) {
    throw new Error(`Unknown session policy: ${policyId}`);
  }
  return policy;
}

export function progressiveQuotas(questionLimit: number): ProgressiveTierCounts {
  if (questionLimit < 1) {
    return { easy: 0, medium: 0, hard: 0 };
  }

  const base = Math.floor(questionLimit / 3);
  const remainder = questionLimit % 3;
  return {
    easy: base + (remainder > 0 ? 1 : 0),
    medium: base + (remainder > 1 ? 1 : 0),
    hard: base,
  };
}

function availabilityCount(availability: number | QuestionAvailability): number {
  return typeof availability === 'number'
    ? availability
    : availability.eligibleCount;
}

function assertProgressiveCapacity(
  availability: number | QuestionAvailability,
  questionLimit: number,
): void {
  if (typeof availability === 'number') {
    return;
  }
  const tierCounts = availability.progressiveTierCounts;
  if (!tierCounts) {
    return;
  }
  const quotas = progressiveQuotas(questionLimit);
  const missingTiers = [
    ['easy', quotas.easy, tierCounts.easy],
    ['medium', quotas.medium, tierCounts.medium],
    ['hard', quotas.hard, tierCounts.hard],
  ].filter(([, required, available]) => Number(required) > Number(available));

  if (missingTiers.length > 0) {
    const details = missingTiers
      .map(([tier, required, available]) => `${tier}: ${available}/${required}`)
      .join(', ');
    throw new Error(`Progressive needs enough eligible questions in each difficulty tier (${details}).`);
  }
}

export function resolveSetupDraft(
  draft: SetupDraft,
  availability: number | QuestionAvailability,
): EffectiveSessionConfig {
  const policy = getSessionPolicyDefinition(draft.policyId);
  const availableQuestionCount = availabilityCount(availability);
  if (availableQuestionCount < 1) {
    throw new Error('At least one eligible question is required to start a session.');
  }

  const fixedQuestionCount = draft.fixedQuestionCount ?? availableQuestionCount;
  if (policy.usesFixedQuestionCount && fixedQuestionCount < 1) {
    throw new Error('This session policy requires at least one question.');
  }
  if (policy.usesFixedQuestionCount && fixedQuestionCount > availableQuestionCount) {
    throw new Error('The selected question count is larger than the eligible questions for this mode.');
  }
  if (draft.policyId === 'progressive') {
    assertProgressiveCapacity(availability, fixedQuestionCount);
  }
  if (policy.timed && draft.timeLimitSeconds < 1) {
    throw new Error('Time Attack requires a positive time limit.');
  }

  return {
    modeId: draft.modeId,
    policyId: draft.policyId,
    poolId: draft.poolId,
    questionLimit: policy.usesFixedQuestionCount ? fixedQuestionCount : null,
    timeLimitSeconds: policy.timed ? draft.timeLimitSeconds : null,
    autoSubmit: draft.autoSubmit,
    autoAdvance: draft.autoAdvance,
    includeAntarctica: draft.includeAntarctica,
    showRepresentativePoints: draft.showRepresentativePoints,
    textValidationPolicy: draft.textValidationPolicy,
    scoreVisibility: policy.scored ? (draft.scoreVisibility ?? 'live') : 'hidden',
    scored: policy.scored,
    timed: policy.timed,
    cyclesPool: policy.cyclesPool,
    revealCorrectAfterMistake: policy.revealCorrectAfterMistake,
  };
}
