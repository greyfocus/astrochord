import { describe, expect, it } from 'vitest';

import { isSeed, pick, randomSeed, seededRandom, weightedPick } from './random';

const SAMPLE = 1000;
/** Keeps the total above 0 next to a weight of -1, so only the negative weight is wrong. */
const OUTWEIGHS_ONE = 3;

function draw(seed: number, count: number): number[] {
  const random = seededRandom(seed);

  return Array.from({ length: count }, () => random());
}

describe('seededRandom', () => {
  it('repeats for the same seed', () => {
    expect(draw(1, 100)).toEqual(draw(1, 100));
  });

  it('differs between seeds', () => {
    expect(draw(1, 1)[0]).not.toBe(draw(2, 1)[0]);
  });

  it('stays in [0, 1)', () => {
    for (const value of draw(1, SAMPLE)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('is spread evenly enough', () => {
    const values = draw(1, SAMPLE);
    const mean = values.reduce((sum, value) => sum + value, 0) / SAMPLE;

    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });

  it('rejects a seed that is not an integer', () => {
    expect(() => seededRandom(1.5)).toThrow(RangeError);
  });
});

describe('pick', () => {
  it('picks the first, middle and last item for low, middle and high draws', () => {
    const items = ['a', 'b', 'c'];

    expect([0, 0.5, 0.99].map((draw) => pick(() => draw, items))).toEqual(['a', 'b', 'c']);
  });

  it('throws for no items', () => {
    expect(() => pick(() => 0, [])).toThrow(RangeError);
  });
});

describe('weightedPick', () => {
  const weights: Record<string, number> = { a: 3, b: 1 };
  const weight = (item: string): number => weights[item] ?? 0;

  it('draws in proportion to the weights', () => {
    expect(weightedPick(() => 0.7, ['a', 'b'], weight)).toBe('a');
    expect(weightedPick(() => 0.8, ['a', 'b'], weight)).toBe('b');
  });

  it('never picks an item of weight 0', () => {
    expect(weightedPick(() => 0.99, ['a', 'b', 'z'], weight)).toBe('b');
  });

  it('falls back to the last item with weight when the draw runs past the total', () => {
    expect(weightedPick(() => 1, ['z', 'a', 'b', 'z'], weight)).toBe('b');
  });

  it('rejects weights that are negative or not finite', () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        weightedPick(
          () => 0,
          ['a', 'b'],
          (item) => (item === 'a' ? bad : OUTWEIGHS_ONE),
        ),
      ).toThrow(new RangeError('A weight is not a finite number of 0 or more'));
    }
  });

  it('throws for no items or a total weight of 0', () => {
    expect(() => weightedPick(() => 0, [], weight)).toThrow(RangeError);
    expect(() => weightedPick(() => 0, ['z'], weight)).toThrow(RangeError);
  });
});

describe('isSeed', () => {
  it('accepts the integers from 0 to 4294967295', () => {
    for (const seed of [0, 7, 4294967295]) expect(isSeed(seed)).toBe(true);
  });

  it('rejects anything else', () => {
    for (const value of [-1, 1.5, 4294967296, '7', Number.NaN, null]) {
      expect(isSeed(value)).toBe(false);
    }
  });
});

describe('randomSeed', () => {
  it('spreads the draw over the seeds, from 0', () => {
    expect([0, 0.5, 0.9999999999].map((draw) => randomSeed(() => draw))).toEqual([
      0, 2147483647, 4294967294,
    ]);
  });
});
