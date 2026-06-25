import type { CountryRecord, CountryGeometry } from '../../data/types';
import type { CountryDataset } from '../../data/types';
import {
  normalizeWrappedCoordinate,
  type LonLat,
} from '../../lib/geo/coordinates';
import {
  distanceInKilometers,
  distanceToCountryGeometry,
} from '../../lib/geo/countryGeometry';
import type { Question } from './questions';
import { evaluateTextAnswer } from './textValidation';
import type { TextValidationPolicy } from './sessionPolicies';

export interface MapAnswerInput {
  kind: 'map-selection';
  coordinate: LonLat;
  clickedCountryId?: string;
}

export interface TextAnswerInput {
  kind: 'text-input';
  value: string;
}

export interface VisualChoiceAnswerInput {
  kind: 'visual-choice';
  optionId: string;
}

export type AnswerInput =
  | MapAnswerInput
  | TextAnswerInput
  | VisualChoiceAnswerInput;

export interface AnswerResult {
  committed: true;
  isCorrect: boolean;
  answerKind: AnswerInput['kind'];
  targetCountryId: string;
  clickedCountryId?: string;
  selectedOptionId?: string;
  selectedEntityId?: string;
  submittedText?: string;
  matchedAnswerId?: string;
  distanceMeters?: number;
  distanceKm?: number;
  nearestPoint?: LonLat;
  clickedPoint?: LonLat;
  submittedAtMs?: number;
}

export interface NonCommittedAnswerResult {
  committed: false;
  reason: 'invalid' | 'ambiguous';
  message: string;
}

export type AnswerEvaluationResult = AnswerResult | NonCommittedAnswerResult;

export function evaluateCountryAnswer(
  input: MapAnswerInput,
  target: CountryRecord,
  targetGeometry: CountryGeometry,
): AnswerResult {
  const normalizedCoordinate = normalizeWrappedCoordinate(input.coordinate);
  const geometryDistance = distanceToCountryGeometry(normalizedCoordinate, targetGeometry);
  const isCorrect = input.clickedCountryId
    ? input.clickedCountryId === target.id
    : geometryDistance.inside;

  return {
    committed: true,
    isCorrect,
    answerKind: 'map-selection',
    targetCountryId: target.id,
    clickedCountryId: input.clickedCountryId,
    clickedPoint: input.coordinate,
    distanceMeters: isCorrect ? 0 : geometryDistance.distanceMeters,
    distanceKm: isCorrect ? 0 : geometryDistance.distanceKm,
    nearestPoint: geometryDistance.nearestPoint,
  };
}

function evaluatePointTarget(input: MapAnswerInput, question: Question): AnswerResult {
  const normalizedCoordinate = normalizeWrappedCoordinate(input.coordinate);
  const pointTarget = question.pointTarget;
  if (!pointTarget) {
    throw new Error(`Question ${question.id} has no point target.`);
  }
  const distanceKm = distanceInKilometers(normalizedCoordinate, pointTarget);
  const distanceMeters = distanceKm * 1_000;

  return {
    committed: true,
    isCorrect: distanceMeters <= pointTarget.acceptanceRadiusMeters,
    answerKind: 'map-selection',
    targetCountryId: question.targetCountryId,
    clickedCountryId: input.clickedCountryId,
    clickedPoint: input.coordinate,
    distanceMeters,
    distanceKm,
    nearestPoint: pointTarget,
  };
}

export function evaluateQuestionAnswer(
  input: AnswerInput,
  question: Question,
  dataset: CountryDataset,
  textValidationPolicy: TextValidationPolicy,
  submittedAtMs = Date.now(),
): AnswerEvaluationResult {
  if (input.kind !== question.answerKind) {
    return {
      committed: false,
      reason: 'invalid',
      message: 'That answer type is not valid for the current question.',
    };
  }

  if (input.kind === 'map-selection') {
    if (question.pointTarget) {
      return { ...evaluatePointTarget(input, question), submittedAtMs };
    }
    const target = dataset.recordsById.get(question.targetCountryId);
    const targetFeature = dataset.geometryById.get(question.targetCountryId);
    if (!target || !targetFeature) {
      throw new Error(`Question ${question.id} is missing its target geometry.`);
    }
    return {
      ...evaluateCountryAnswer(input, target, targetFeature.geometry),
      submittedAtMs,
    };
  }

  if (input.kind === 'text-input') {
    const textResult = evaluateTextAnswer(
      input.value,
      question.textAnswerCandidates ?? [],
      textValidationPolicy,
    );
    if (textResult.outcome === 'invalid' || textResult.outcome === 'ambiguous') {
      return {
        committed: false,
        reason: textResult.outcome,
        message: textResult.message ?? 'The answer could not be committed.',
      };
    }

    return {
      committed: true,
      isCorrect: textResult.outcome === 'correct',
      answerKind: 'text-input',
      targetCountryId: question.targetCountryId,
      submittedText: input.value,
      matchedAnswerId: textResult.matchedCandidateId,
      submittedAtMs,
    };
  }

  const selectedOption = question.visualChoices?.find((option) => option.id === input.optionId);
  if (!selectedOption) {
    return {
      committed: false,
      reason: 'invalid',
      message: 'That flag option is no longer available for this question.',
    };
  }

  return {
    committed: true,
    isCorrect: selectedOption.entityId === question.targetCountryId,
    answerKind: 'visual-choice',
    targetCountryId: question.targetCountryId,
    selectedOptionId: selectedOption.id,
    selectedEntityId: selectedOption.entityId,
    submittedAtMs,
  };
}
