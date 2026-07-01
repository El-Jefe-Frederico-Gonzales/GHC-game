export type AnswerEngineKind = 'map-selection' | 'text-input' | 'visual-choice';

export type PromptRendererKind =
  | 'entity-name'
  | 'capital'
  | 'local-svg-flag'
  | 'highlighted-map-geometry';

export type GameModeId =
  | 'entity_name_to_map'
  | 'capital_name_to_map'
  | 'flag_to_map'
  | 'entity_name_to_capital_text'
  | 'capital_name_to_entity_text'
  | 'flag_to_entity_text'
  | 'flag_to_capital_text'
  | 'highlighted_geometry_to_entity_text'
  | 'highlighted_geometry_to_capital_text'
  | 'entity_name_to_flag_choice'
  | 'capital_name_to_flag_choice'
  | 'highlighted_geometry_to_flag_choice';

export type GameModeAvailability = 'enabled' | 'unavailable';

export type AnswerTargetKind =
  | 'entity-geometry'
  | 'capital-point'
  | 'entity-text'
  | 'capital-text'
  | 'entity-flag';

export type CandidatePolicyId =
  | 'enabled-entity-pool'
  | 'capital-current-single-answer'
  | 'flag-equivalence-unique-options'
  | 'gated';

export type DistancePolicyId =
  | 'entity-geometry-boundary'
  | 'capital-point-radius'
  | 'none';

export type TextPolicyId =
  | 'none'
  | 'capital-strict-tolerant'
  | 'entity-strict-tolerant';

export interface VisualDistractorPolicy {
  optionCount: 4;
  equivalence: 'flag-equivalence-key';
  buckets: readonly ['same-subregion', 'same-continent', 'global'];
}

export interface GameModeDefinition {
  id: GameModeId;
  ordinal: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  label: string;
  shortLabel: string;
  promptRenderer: PromptRendererKind;
  answerEngine: AnswerEngineKind;
  answerTarget: AnswerTargetKind;
  requiredCapabilities: readonly string[];
  candidatePolicy: CandidatePolicyId;
  distancePolicy: DistancePolicyId;
  textPolicy: TextPolicyId;
  distractorPolicy: VisualDistractorPolicy | null;
  promptIconPolicy: 'entity-flag' | 'none';
  availability: GameModeAvailability;
  unavailableReason?: string;
}

const FLAG_CHOICE_DISTRACTOR_POLICY = {
  optionCount: 4,
  equivalence: 'flag-equivalence-key',
  buckets: ['same-subregion', 'same-continent', 'global'],
} as const satisfies VisualDistractorPolicy;

export const GAME_MODE_DEFINITIONS = [
  {
    id: 'entity_name_to_map',
    ordinal: 1,
    label: 'Place this country or territory',
    shortLabel: 'Name → map',
    promptRenderer: 'entity-name',
    answerEngine: 'map-selection',
    answerTarget: 'entity-geometry',
    requiredCapabilities: ['interactive-geometry', 'representative-point', 'localized-entity-label'],
    candidatePolicy: 'enabled-entity-pool',
    distancePolicy: 'entity-geometry-boundary',
    textPolicy: 'none',
    distractorPolicy: null,
    promptIconPolicy: 'entity-flag',
    availability: 'enabled',
  },
  {
    id: 'capital_name_to_map',
    ordinal: 2,
    label: 'Place this capital',
    shortLabel: 'Capital → map',
    promptRenderer: 'capital',
    answerEngine: 'map-selection',
    answerTarget: 'capital-point',
    requiredCapabilities: ['current-capital-coordinate', 'locale-unique-capital-prompt'],
    candidatePolicy: 'gated',
    distancePolicy: 'capital-point-radius',
    textPolicy: 'none',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Capital map-target capability and E2E coverage are not complete yet.',
  },
  {
    id: 'flag_to_map',
    ordinal: 3,
    label: 'Place this flag',
    shortLabel: 'Flag → map',
    promptRenderer: 'local-svg-flag',
    answerEngine: 'map-selection',
    answerTarget: 'entity-geometry',
    requiredCapabilities: ['interactive-geometry', 'valid-local-flag', 'unique-flag-prompt'],
    candidatePolicy: 'gated',
    distancePolicy: 'entity-geometry-boundary',
    textPolicy: 'none',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Flag-as-prompt map targeting remains gated until shared-flag ambiguity tests land.',
  },
  {
    id: 'entity_name_to_capital_text',
    ordinal: 4,
    label: 'Name the capital',
    shortLabel: 'Name → capital',
    promptRenderer: 'entity-name',
    answerEngine: 'text-input',
    answerTarget: 'capital-text',
    requiredCapabilities: ['current-capital-assignment', 'capital-answer-aliases'],
    candidatePolicy: 'capital-current-single-answer',
    distancePolicy: 'none',
    textPolicy: 'capital-strict-tolerant',
    distractorPolicy: null,
    promptIconPolicy: 'entity-flag',
    availability: 'enabled',
  },
  {
    id: 'capital_name_to_entity_text',
    ordinal: 5,
    label: 'Name the country or territory',
    shortLabel: 'Capital → name',
    promptRenderer: 'capital',
    answerEngine: 'text-input',
    answerTarget: 'entity-text',
    requiredCapabilities: ['locale-unique-capital-prompt', 'entity-answer-aliases'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'entity-strict-tolerant',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Capital prompts must be locale-unique within every active pool before rollout.',
  },
  {
    id: 'flag_to_entity_text',
    ordinal: 6,
    label: 'Name the flag',
    shortLabel: 'Flag → name',
    promptRenderer: 'local-svg-flag',
    answerEngine: 'text-input',
    answerTarget: 'entity-text',
    requiredCapabilities: ['valid-local-flag', 'unique-flag-prompt', 'entity-answer-aliases'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'entity-strict-tolerant',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Shared or identical flag groups require additional disambiguation tests.',
  },
  {
    id: 'flag_to_capital_text',
    ordinal: 7,
    label: 'Name the capital from the flag',
    shortLabel: 'Flag → capital',
    promptRenderer: 'local-svg-flag',
    answerEngine: 'text-input',
    answerTarget: 'capital-text',
    requiredCapabilities: ['valid-local-flag', 'unique-flag-prompt', 'current-capital-assignment'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'capital-strict-tolerant',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Flag prompt plus capital-answer ambiguity needs dedicated capability gates.',
  },
  {
    id: 'highlighted_geometry_to_entity_text',
    ordinal: 8,
    label: 'Name the highlighted place',
    shortLabel: 'Map → name',
    promptRenderer: 'highlighted-map-geometry',
    answerEngine: 'text-input',
    answerTarget: 'entity-text',
    requiredCapabilities: ['highlighted-geometry-prompt', 'entity-answer-aliases'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'entity-strict-tolerant',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Highlighted-geometry prompt rendering is not production-ready yet.',
  },
  {
    id: 'highlighted_geometry_to_capital_text',
    ordinal: 9,
    label: 'Name the capital of the highlighted place',
    shortLabel: 'Map → capital',
    promptRenderer: 'highlighted-map-geometry',
    answerEngine: 'text-input',
    answerTarget: 'capital-text',
    requiredCapabilities: ['highlighted-geometry-prompt', 'current-capital-assignment'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'capital-strict-tolerant',
    distractorPolicy: null,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Highlighted-geometry capital prompts remain gated.',
  },
  {
    id: 'entity_name_to_flag_choice',
    ordinal: 10,
    label: 'Choose the flag',
    shortLabel: 'Name → flag',
    promptRenderer: 'entity-name',
    answerEngine: 'visual-choice',
    answerTarget: 'entity-flag',
    requiredCapabilities: ['valid-local-flag', 'flag-equivalence-key'],
    candidatePolicy: 'flag-equivalence-unique-options',
    distancePolicy: 'none',
    textPolicy: 'none',
    distractorPolicy: FLAG_CHOICE_DISTRACTOR_POLICY,
    promptIconPolicy: 'none',
    availability: 'enabled',
  },
  {
    id: 'capital_name_to_flag_choice',
    ordinal: 11,
    label: 'Choose the flag from the capital',
    shortLabel: 'Capital → flag',
    promptRenderer: 'capital',
    answerEngine: 'visual-choice',
    answerTarget: 'entity-flag',
    requiredCapabilities: ['locale-unique-capital-prompt', 'valid-local-flag', 'flag-equivalence-key'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'none',
    distractorPolicy: FLAG_CHOICE_DISTRACTOR_POLICY,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Capital prompts require pool-local uniqueness and visual-choice coverage.',
  },
  {
    id: 'highlighted_geometry_to_flag_choice',
    ordinal: 12,
    label: 'Choose the flag for the highlighted place',
    shortLabel: 'Map → flag',
    promptRenderer: 'highlighted-map-geometry',
    answerEngine: 'visual-choice',
    answerTarget: 'entity-flag',
    requiredCapabilities: ['highlighted-geometry-prompt', 'valid-local-flag', 'flag-equivalence-key'],
    candidatePolicy: 'gated',
    distancePolicy: 'none',
    textPolicy: 'none',
    distractorPolicy: FLAG_CHOICE_DISTRACTOR_POLICY,
    promptIconPolicy: 'none',
    availability: 'unavailable',
    unavailableReason: 'Highlighted-geometry prompt rendering and flag-choice integration are gated.',
  },
] as const satisfies readonly GameModeDefinition[];

export const DEFAULT_GAME_MODE_ID: GameModeId = 'entity_name_to_map';

export function getGameModeDefinition(modeId: GameModeId): GameModeDefinition {
  const definition = GAME_MODE_DEFINITIONS.find((mode) => mode.id === modeId);
  if (!definition) {
    throw new Error(`Unknown game mode: ${modeId}`);
  }
  return definition;
}

export function enabledGameModeDefinitions(): GameModeDefinition[] {
  return GAME_MODE_DEFINITIONS.filter((mode) => mode.availability === 'enabled');
}

export function isGameModeEnabled(modeId: GameModeId): boolean {
  return getGameModeDefinition(modeId).availability === 'enabled';
}
