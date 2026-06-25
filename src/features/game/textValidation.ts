import type { TextAnswerCandidate } from './questions';

export type TextAnswerOutcome = 'correct' | 'incorrect' | 'ambiguous' | 'invalid';

export interface TextAnswerEvaluation {
  outcome: TextAnswerOutcome;
  matchedCandidateId?: string;
  matchedLabel?: string;
  message?: string;
}

export interface TextNormalizationOptions {
  stripDiacritics: boolean;
  punctuationAsWordBoundary: boolean;
}

const APOSTROPHE_PATTERN = /[\u2018\u2019\u201A\u201B\u2032\u02BC`´]/gu;
const HYPHEN_PATTERN = /[\u2010\u2011\u2012\u2013\u2014\u2212]/gu;
const PUNCTUATION_PATTERN = /[^\p{Letter}\p{Number}\s]/gu;
const COMBINING_MARK_PATTERN = /\p{Mark}/gu;

export function normalizeAnswerText(
  value: string,
  options: TextNormalizationOptions,
): string {
  let normalized = value
    .normalize('NFKC')
    .replace(APOSTROPHE_PATTERN, "'")
    .replace(HYPHEN_PATTERN, '-')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('und');

  if (options.stripDiacritics) {
    normalized = normalized.normalize('NFKD').replace(COMBINING_MARK_PATTERN, '');
  }

  if (options.punctuationAsWordBoundary) {
    normalized = normalized.replace(PUNCTUATION_PATTERN, ' ');
  }

  return normalized.trim().replace(/\s+/g, ' ');
}

function editThreshold(candidateLength: number): number {
  if (candidateLength <= 4) {
    return 0;
  }
  if (candidateLength <= 8) {
    return 1;
  }
  if (candidateLength <= 15) {
    return 2;
  }
  return 3;
}

function damerauLevenshtein(left: string, right: string): number {
  const rows = left.length + 1;
  const columns = right.length + 1;
  const matrix = Array.from({ length: rows }, () => Array<number>(columns).fill(0));

  for (let row = 0; row < rows; row += 1) {
    matrix[row][0] = row;
  }
  for (let column = 0; column < columns; column += 1) {
    matrix[0][column] = column;
  }

  for (let row = 1; row < rows; row += 1) {
    for (let column = 1; column < columns; column += 1) {
      const substitutionCost = left[row - 1] === right[column - 1] ? 0 : 1;
      matrix[row][column] = Math.min(
        matrix[row - 1][column] + 1,
        matrix[row][column - 1] + 1,
        matrix[row - 1][column - 1] + substitutionCost,
      );

      if (
        row > 1 &&
        column > 1 &&
        left[row - 1] === right[column - 2] &&
        left[row - 2] === right[column - 1]
      ) {
        matrix[row][column] = Math.min(
          matrix[row][column],
          matrix[row - 2][column - 2] + substitutionCost,
        );
      }
    }
  }

  return matrix[left.length][right.length];
}

function uniqueMatches(
  matches: Array<{ candidate: TextAnswerCandidate; label: string }>,
): TextAnswerEvaluation {
  const candidateIds = new Set(matches.map((match) => match.candidate.id));
  if (candidateIds.size === 1) {
    const [match] = matches;
    return {
      outcome: 'correct',
      matchedCandidateId: match.candidate.id,
      matchedLabel: match.label,
    };
  }
  if (candidateIds.size > 1) {
    return {
      outcome: 'ambiguous',
      message: 'That answer matches more than one audited capital.',
    };
  }
  return { outcome: 'incorrect' };
}

export function evaluateTextAnswer(
  rawAnswer: string,
  candidates: readonly TextAnswerCandidate[],
  policy: 'strict' | 'tolerant',
): TextAnswerEvaluation {
  if (rawAnswer.trim().length === 0) {
    return {
      outcome: 'invalid',
      message: 'Enter an answer before checking.',
    };
  }

  const strictAnswer = normalizeAnswerText(rawAnswer, {
    stripDiacritics: false,
    punctuationAsWordBoundary: false,
  });
  const strictMatches = candidates.flatMap((candidate) =>
    candidate.strictAliases
      .filter((alias) =>
        normalizeAnswerText(alias, {
          stripDiacritics: false,
          punctuationAsWordBoundary: false,
        }) === strictAnswer,
      )
      .map((label) => ({ candidate, label })),
  );

  if (strictMatches.length > 0 || policy === 'strict') {
    return uniqueMatches(strictMatches);
  }

  const tolerantAnswer = normalizeAnswerText(rawAnswer, {
    stripDiacritics: true,
    punctuationAsWordBoundary: true,
  });
  const tolerantAliases = candidates.flatMap((candidate) =>
    candidate.tolerantAliases.map((label) => ({
      candidate,
      label,
      normalized: normalizeAnswerText(label, {
        stripDiacritics: true,
        punctuationAsWordBoundary: true,
      }),
    })),
  );

  const exactMatches = tolerantAliases
    .filter((alias) => alias.normalized === tolerantAnswer)
    .map(({ candidate, label }) => ({ candidate, label }));
  if (exactMatches.length > 0) {
    return uniqueMatches(exactMatches);
  }

  const fuzzyMatches = tolerantAliases
    .map((alias) => ({
      ...alias,
      distance: damerauLevenshtein(tolerantAnswer, alias.normalized),
    }))
    .filter((alias) => {
      const threshold = editThreshold(alias.normalized.length);
      return alias.distance <= threshold &&
        alias.distance <= Math.floor(alias.normalized.length * 0.2);
    })
    .sort((left, right) => left.distance - right.distance);

  if (fuzzyMatches.length === 0) {
    return { outcome: 'incorrect' };
  }

  return uniqueMatches(
    fuzzyMatches.map(({ candidate, label }) => ({ candidate, label })),
  );
}
