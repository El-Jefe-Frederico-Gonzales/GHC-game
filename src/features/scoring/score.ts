export interface ScoreResult {
  points: number;
  nextStreak: number;
}

export function scoreAnswer(isCorrect: boolean, currentStreak: number): ScoreResult {
  if (!isCorrect) {
    return { points: 0, nextStreak: 0 };
  }

  const nextStreak = currentStreak + 1;
  return {
    points: 1,
    nextStreak,
  };
}
