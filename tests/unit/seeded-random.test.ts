import { describe, expect, it } from 'vitest';

import { shuffledWithSeed } from '../../src/lib/random/seededRandom';

describe('shuffledWithSeed', () => {
  it('returns the same order for the same seed without mutating the input', () => {
    const values = ['a', 'b', 'c', 'd', 'e'];

    expect(shuffledWithSeed(values, 'world')).toEqual(
      shuffledWithSeed(values, 'world'),
    );
    expect(values).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('changes the order when the seed changes', () => {
    const values = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

    expect(shuffledWithSeed(values, 'world')).not.toEqual(
      shuffledWithSeed(values, 'atlas'),
    );
  });
});
