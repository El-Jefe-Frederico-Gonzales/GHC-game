import canonicalDataJson from '../../data/canonical/canonical-data.json';
import type {
  CanonicalCapitalAssignment,
  CanonicalCapitalPlace,
  CanonicalDataset,
  CanonicalEntityId,
  DifficultyBand,
} from '../../data/canonical/types';
import { canonicalEntityIdFromLegacyRuntimeId } from '../../data/canonical/storageMigration';
import { countriesForPlayablePool } from '../../data/playablePools';
import type { CountryDataset, CountryRecord } from '../../data/types';
import { createSeededRandom, shuffledWithSeed } from '../../lib/random/seededRandom';
import { getGameModeDefinition, type AnswerEngineKind, type GameModeId, type PromptRendererKind } from './modeRegistry';
import {
  progressiveQuotas,
  type EffectiveSessionConfig,
  type ProgressiveTierCounts,
  type SetupDraft,
} from './sessionPolicies';

const canonicalData = canonicalDataJson as unknown as CanonicalDataset;
const ANTARCTICA_ENTITY_ID = 'ata';

export interface TextAnswerCandidate {
  id: string;
  labels: string[];
  strictAliases: string[];
  tolerantAliases: string[];
}

export interface VisualChoiceOption {
  id: string;
  entityId: string;
  label: string;
  flagPath: string;
  fallbackIconPath: string;
  equivalenceKey: string;
}

export interface Question {
  id: string;
  modeId: GameModeId;
  ordinal: number;
  answerKind: AnswerEngineKind;
  promptRenderer: PromptRendererKind;
  prompt: string;
  promptLabel: string;
  targetCountryId: string;
  targetDisplayName: string;
  targetFlagPath?: string;
  targetFallbackIconPath?: string;
  targetFlagEquivalenceKey?: string;
  promptIconPath?: string;
  promptIconFallbackPath?: string;
  textAnswerCandidates?: TextAnswerCandidate[];
  visualChoices?: VisualChoiceOption[];
  pointTarget?: {
    lon: number;
    lat: number;
    acceptanceRadiusMeters: number;
  };
  seed: string;
}

export interface QuestionPlanningResult {
  questionBank: Question[];
  rounds: Question[];
  eligibleCount: number;
  excludedCount: number;
  progressiveTierCounts: ProgressiveTierCounts;
}

export interface QuestionAvailabilityResult {
  eligibleCount: number;
  excludedCount: number;
  progressiveTierCounts: ProgressiveTierCounts;
}

interface CapitalAnswerData {
  assignment: CanonicalCapitalAssignment;
  place: CanonicalCapitalPlace;
  candidate: TextAnswerCandidate;
}

const capitalPlacesById = new Map(
  canonicalData.capitalPlaces.map((place) => [place.id, place]),
);

const currentCapitalAnswersByRuntimeEntityId = new Map<string, CapitalAnswerData[]>();

for (const assignment of canonicalData.capitalAssignments) {
  if (
    assignment.temporalStatus !== 'current' ||
    assignment.promptPolicies.includes('excluded')
  ) {
    continue;
  }

  const entity = canonicalData.entities.find((candidate) => candidate.id === assignment.entityId);
  const place = capitalPlacesById.get(assignment.placeId);
  if (!entity || !place) {
    continue;
  }

  const answers = currentCapitalAnswersByRuntimeEntityId.get(entity.legacyRuntimeCountryId) ?? [];
  answers.push({
    assignment,
    place,
    candidate: capitalPlaceToTextCandidate(place),
  });
  currentCapitalAnswersByRuntimeEntityId.set(entity.legacyRuntimeCountryId, answers);
}

function preferredName(
  names: CanonicalCapitalPlace['names'],
  locale: 'en' | 'fr',
): string | undefined {
  return names.find((name) => name.locale === locale && name.usage === 'preferred')?.value
    ?? names.find((name) => name.locale === locale && name.promptEligible)?.value;
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values.filter((value) => value.trim().length > 0))];
}

function capitalPlaceToTextCandidate(place: CanonicalCapitalPlace): TextAnswerCandidate {
  const aliases = uniqueStrings(
    place.names
      .filter((name) => name.answerAlias)
      .map((name) => name.value),
  );
  const labels = uniqueStrings([
    preferredName(place.names, 'en'),
    preferredName(place.names, 'fr'),
    ...aliases,
  ].filter((value): value is string => Boolean(value)));

  return {
    id: place.id,
    labels,
    strictAliases: labels,
    tolerantAliases: labels,
  };
}

function canonicalModeForDifficulty(modeId: GameModeId): string {
  switch (modeId) {
    case 'entity_name_to_map':
      return 'place_this_country';
    case 'entity_name_to_capital_text':
      return 'country_to_capital';
    case 'entity_name_to_flag_choice':
      return 'flag_to_country';
    default:
      return modeId;
  }
}

function difficultyBandForRecord(modeId: GameModeId, record: CountryRecord): DifficultyBand {
  const canonicalEntityId = canonicalEntityIdFromLegacyRuntimeId(record.id);
  const canonicalModeId = canonicalModeForDifficulty(modeId);
  const profile = canonicalData.difficultyProfiles.find((candidate) =>
    candidate.modeId === canonicalModeId &&
    candidate.subjectId === canonicalEntityId,
  );
  if (profile) {
    return profile.band;
  }
  if (record.category === 'disputed' || record.category === 'special') {
    return 'advanced';
  }
  if (record.category === 'dependency' || record.category === 'territory') {
    return 'intermediate';
  }
  return 'beginner';
}

function progressiveTierForBand(band: DifficultyBand): keyof ProgressiveTierCounts {
  switch (band) {
    case 'beginner':
      return 'easy';
    case 'intermediate':
      return 'medium';
    case 'advanced':
    case 'expert':
      return 'hard';
  }
}

function flagEquivalenceKey(record: CountryRecord): string | undefined {
  return record.flagKey ?? record.flagPath;
}

function hasUsableFlag(record: CountryRecord): boolean {
  return Boolean(record.flagPath && flagEquivalenceKey(record));
}

function visualChoiceOption(record: CountryRecord): VisualChoiceOption {
  const equivalenceKey = flagEquivalenceKey(record);
  if (!equivalenceKey) {
    throw new Error(`Entity ${record.id} has no flag equivalence key.`);
  }

  return {
    id: `flag-option:${record.id}`,
    entityId: record.id,
    label: record.displayName,
    flagPath: record.flagPath,
    fallbackIconPath: record.iconPath,
    equivalenceKey,
  };
}

function poolRecordsForConfig(
  records: readonly CountryRecord[],
  config: Pick<EffectiveSessionConfig | SetupDraft, 'poolId' | 'includeAntarctica'>,
): CountryRecord[] {
  return countriesForPlayablePool(records, config.poolId)
    .filter((record) => config.includeAntarctica || record.id !== ANTARCTICA_ENTITY_ID);
}

function buildVisualChoices(
  target: CountryRecord,
  candidates: readonly CountryRecord[],
  seed: string,
): VisualChoiceOption[] | null {
  const targetEquivalenceKey = flagEquivalenceKey(target);
  if (!targetEquivalenceKey) {
    return null;
  }

  const usedKeys = new Set([targetEquivalenceKey]);
  const sameRegion = candidates.filter((candidate) =>
    candidate.id !== target.id &&
    hasUsableFlag(candidate) &&
    candidate.region === target.region &&
    candidate.subregion === target.subregion &&
    !usedKeys.has(flagEquivalenceKey(candidate) ?? ''),
  );
  const sameContinent = candidates.filter((candidate) =>
    candidate.id !== target.id &&
    hasUsableFlag(candidate) &&
    candidate.continent === target.continent &&
    candidate.region !== target.region &&
    !usedKeys.has(flagEquivalenceKey(candidate) ?? ''),
  );
  const fallback = candidates.filter((candidate) =>
    candidate.id !== target.id &&
    hasUsableFlag(candidate) &&
    !usedKeys.has(flagEquivalenceKey(candidate) ?? ''),
  );

  const distractors: CountryRecord[] = [];
  for (const bucket of [
    shuffledWithSeed(sameRegion, `${seed}:distractors:region`),
    shuffledWithSeed(sameContinent, `${seed}:distractors:continent`),
    shuffledWithSeed(fallback, `${seed}:distractors:fallback`),
  ]) {
    for (const candidate of bucket) {
      const key = flagEquivalenceKey(candidate);
      if (!key || usedKeys.has(key)) {
        continue;
      }
      distractors.push(candidate);
      usedKeys.add(key);
      if (distractors.length === 3) {
        const ordered = shuffledWithSeed(
          [target, ...distractors].map(visualChoiceOption),
          `${seed}:option-order`,
        );
        return ordered;
      }
    }
  }

  return null;
}

function isQuestionCandidate(
  record: CountryRecord,
  config: EffectiveSessionConfig,
  allCandidates: readonly CountryRecord[],
  seed: string,
): boolean {
  if (!config.includeAntarctica && record.id === ANTARCTICA_ENTITY_ID) {
    return false;
  }

  switch (config.modeId) {
    case 'entity_name_to_map':
      return true;
    case 'entity_name_to_capital_text':
      return (currentCapitalAnswersByRuntimeEntityId.get(record.id) ?? []).length > 0;
    case 'entity_name_to_flag_choice':
      return hasUsableFlag(record) && buildVisualChoices(record, allCandidates, seed) !== null;
    default:
      return false;
  }
}

function countProgressiveTiers(
  modeId: GameModeId,
  candidates: readonly CountryRecord[],
): ProgressiveTierCounts {
  const counts: ProgressiveTierCounts = { easy: 0, medium: 0, hard: 0 };
  for (const candidate of candidates) {
    counts[progressiveTierForBand(difficultyBandForRecord(modeId, candidate))] += 1;
  }
  return counts;
}

export function questionAvailabilityForDraft(
  dataset: CountryDataset | readonly CountryRecord[],
  draft: Pick<SetupDraft, 'modeId' | 'poolId' | 'includeAntarctica'>,
  seed = 'availability-preview',
): QuestionAvailabilityResult {
  const records: readonly CountryRecord[] = 'records' in dataset
    ? dataset.records
    : dataset;
  const poolRecords = poolRecordsForConfig(records, draft);
  const candidates = poolRecords.filter((record) =>
    isQuestionCandidate(record, {
      modeId: draft.modeId,
      poolId: draft.poolId,
      includeAntarctica: draft.includeAntarctica,
    } as EffectiveSessionConfig, poolRecords, `${seed}:${record.id}`),
  );

  return {
    eligibleCount: candidates.length,
    excludedCount: poolRecords.length - candidates.length,
    progressiveTierCounts: countProgressiveTiers(draft.modeId, candidates),
  };
}

function questionForRecord(
  record: CountryRecord,
  modeId: GameModeId,
  allCandidates: readonly CountryRecord[],
  seed: string,
  ordinal: number,
): Question | null {
  const definition = getGameModeDefinition(modeId);
  const base = {
    id: `${modeId}:${record.id}:${seed}:${ordinal}`,
    modeId,
    ordinal,
    answerKind: definition.answerEngine,
    promptRenderer: definition.promptRenderer,
    prompt: record.displayName,
    targetCountryId: record.id,
    targetDisplayName: record.displayName,
    targetFlagPath: record.flagPath,
    targetFallbackIconPath: record.iconPath,
    targetFlagEquivalenceKey: flagEquivalenceKey(record),
    seed,
  } satisfies Omit<Question, 'promptLabel'>;

  if (modeId === 'entity_name_to_map') {
    return {
      ...base,
      promptLabel: 'Find this country or territory',
      promptIconPath: record.flagPath,
      promptIconFallbackPath: record.iconPath,
    };
  }

  if (modeId === 'entity_name_to_capital_text') {
    const answers = currentCapitalAnswersByRuntimeEntityId.get(record.id) ?? [];
    if (answers.length === 0) {
      return null;
    }
    return {
      ...base,
      promptLabel: 'Name the capital',
      promptIconPath: record.flagPath,
      promptIconFallbackPath: record.iconPath,
      textAnswerCandidates: answers.map((answer) => answer.candidate),
    };
  }

  if (modeId === 'entity_name_to_flag_choice') {
    const visualChoices = buildVisualChoices(record, allCandidates, seed);
    if (!visualChoices) {
      return null;
    }
    return {
      ...base,
      promptLabel: 'Choose the matching flag',
      visualChoices,
    };
  }

  return null;
}

function cycleQuestions(
  questionBank: readonly Question[],
  seed: string,
  cycleIndex: number,
  previousLastTargetId?: string,
): Question[] {
  const shuffled = shuffledWithSeed(questionBank, `${seed}:pool-cycle:${cycleIndex}`);
  if (
    shuffled.length > 1 &&
    previousLastTargetId &&
    shuffled[0]?.targetCountryId === previousLastTargetId
  ) {
    const rotated = [...shuffled.slice(1), shuffled[0]];
    return rotated.map((question, index) => ({
      ...question,
      id: `${question.modeId}:${question.targetCountryId}:${seed}:cycle-${cycleIndex}:${index}`,
      ordinal: index,
      seed: `${seed}:cycle-${cycleIndex}:${index}`,
    }));
  }
  return shuffled.map((question, index) => ({
    ...question,
    id: `${question.modeId}:${question.targetCountryId}:${seed}:cycle-${cycleIndex}:${index}`,
    ordinal: index,
    seed: `${seed}:cycle-${cycleIndex}:${index}`,
  }));
}

function progressiveQuestions(
  questions: readonly Question[],
  recordsById: ReadonlyMap<string, CountryRecord>,
  modeId: GameModeId,
  seed: string,
  limit: number,
): Question[] {
  const quotas = progressiveQuotas(limit);
  const tiers: Record<keyof ProgressiveTierCounts, Question[]> = {
    easy: [],
    medium: [],
    hard: [],
  };

  for (const question of questions) {
    const record = recordsById.get(question.targetCountryId);
    if (!record) {
      continue;
    }
    tiers[progressiveTierForBand(difficultyBandForRecord(modeId, record))].push(question);
  }

  for (const tier of ['easy', 'medium', 'hard'] as const) {
    if (tiers[tier].length < quotas[tier]) {
      throw new Error(
        `Progressive cannot satisfy the ${tier} quota without repeats (${tiers[tier].length}/${quotas[tier]} eligible).`,
      );
    }
  }

  return (['easy', 'medium', 'hard'] as const).flatMap((tier) =>
    shuffledWithSeed(tiers[tier], `${seed}:progressive:${tier}`)
      .slice(0, quotas[tier])
      .map((question, index) => ({
        ...question,
        id: `${question.modeId}:${question.targetCountryId}:${seed}:progressive-${tier}:${index}`,
        ordinal: index,
        seed: `${seed}:progressive-${tier}:${index}`,
      })),
  ).map((question, index) => ({
    ...question,
    ordinal: index,
  }));
}

export function planQuestions(
  dataset: CountryDataset | readonly CountryRecord[],
  config: EffectiveSessionConfig,
  seed: string,
): QuestionPlanningResult {
  const records: readonly CountryRecord[] = 'records' in dataset
    ? dataset.records
    : dataset;
  const recordsById = new Map(records.map((record) => [record.id, record]));
  const poolRecords = poolRecordsForConfig(records, config);
  const entityOrder = shuffledWithSeed(poolRecords, `${seed}:entity-order`);
  const candidates = entityOrder.filter((record) =>
    isQuestionCandidate(record, config, poolRecords, `${seed}:${record.id}`),
  );

  const questionBank = candidates
    .map((record, index) =>
      questionForRecord(record, config.modeId, poolRecords, `${seed}:question:${record.id}`, index),
    )
    .filter((question): question is Question => Boolean(question));

  if (questionBank.length === 0) {
    return {
      questionBank,
      rounds: [],
      eligibleCount: 0,
      excludedCount: poolRecords.length,
      progressiveTierCounts: { easy: 0, medium: 0, hard: 0 },
    };
  }

  let rounds: Question[];
  if (config.policyId === 'progressive') {
    rounds = progressiveQuestions(
      questionBank,
      recordsById,
      config.modeId,
      seed,
      config.questionLimit ?? questionBank.length,
    );
  } else {
    const firstCycle = cycleQuestions(questionBank, seed, 0);
    rounds = config.questionLimit === null
      ? firstCycle
      : firstCycle.slice(0, config.questionLimit);
  }

  return {
    questionBank,
    rounds,
    eligibleCount: questionBank.length,
    excludedCount: poolRecords.length - questionBank.length,
    progressiveTierCounts: countProgressiveTiers(config.modeId, candidates),
  };
}

export function createNextQuestionCycle(
  questionBank: readonly Question[],
  seed: string,
  cycleIndex: number,
  previousLastTargetId?: string,
): Question[] {
  return cycleQuestions(questionBank, seed, cycleIndex, previousLastTargetId);
}

export function createSessionSeed(baseSeed: string, entropy: string): string {
  const random = createSeededRandom(`${baseSeed}:${entropy}`);
  return `${baseSeed}:${Math.floor(random() * 1_000_000_000).toString(36)}:${entropy}`;
}

export function canonicalEntityIdForRuntimeRecord(record: CountryRecord): CanonicalEntityId {
  return canonicalEntityIdFromLegacyRuntimeId(record.id);
}
