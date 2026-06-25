import { describe, expect, it } from 'vitest';

import { scoreAnswer } from '../../src/features/scoring/score';

describe('scoreAnswer', () => {
  it('uses correct-count-v1 for correct answers', () => {
    expect(scoreAnswer(true, 0)).toEqual({ points: 1, nextStreak: 1 });
    expect(scoreAnswer(true, 3)).toEqual({ points: 1, nextStreak: 4 });
    expect(scoreAnswer(true, 20)).toEqual({ points: 1, nextStreak: 21 });
  });

  it('awards no points and resets the streak for wrong answers', () => {
    expect(scoreAnswer(false, 4)).toEqual({ points: 0, nextStreak: 0 });
  });
});
