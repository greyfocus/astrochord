import { describe, expect, it } from 'vitest';

import { stepCount } from '$core/time';

import { euclid, fittedHits, fittedRotate } from './euclid';

function show(hits: number, steps: number, rotate = 0): string {
  return euclid(hits, stepCount(steps), rotate)
    .map((on) => (on ? 'x' : '.'))
    .join('');
}

describe('euclid', () => {
  it.each([
    [3, 8, 0, 'x..x..x.'],
    [5, 8, 0, 'x.x.xx.x'],
    [7, 12, 0, 'x.x.x.xx.x.x'],
    [1, 3, 0, 'x..'],
    [7, 8, 0, 'x.xxxxxx'],
    [8, 8, 0, 'xxxxxxxx'],
    [3, 8, 1, '.x..x..x'],
  ])('spreads %i hits over %i steps rotated by %i', (hits, steps, rotate, expected) => {
    expect(show(hits, steps, rotate)).toBe(expected);
  });

  it.each([3, 4, 6, 8, 12, 16])('plays exactly k steps for every k of %i', (steps) => {
    for (let hits = 1; hits <= steps; hits += 1) {
      expect(euclid(hits, stepCount(steps), 0).filter(Boolean)).toHaveLength(hits);
      expect(euclid(hits, stepCount(steps), hits).filter(Boolean)).toHaveLength(hits);
    }
  });
});

describe('fittedHits', () => {
  it.each([
    ['all', 8, 8],
    [5, 4, 4],
    [3, 16, 3],
  ] as const)('fits %s hits to %i steps as %i', (hits, steps, expected) => {
    expect(fittedHits(hits, stepCount(steps))).toBe(expected);
  });
});

describe('fittedRotate', () => {
  it('wraps the rotation around the steps', () => {
    expect(fittedRotate(7, stepCount(4))).toBe(3);
    expect(fittedRotate(0, stepCount(8))).toBe(0);
    expect(fittedRotate(-1, stepCount(4))).toBe(3);
  });
});
