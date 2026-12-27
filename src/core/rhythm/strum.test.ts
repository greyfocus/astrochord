import { describe, expect, it } from 'vitest';

import { duration } from '$core/time';

import { PATTERN_IDS } from './patterns';
import { DEFAULT_STRUM, STRUMS, STRUM_GAPS, canStrum, strikePace } from './strum';

describe('the strum’s values', () => {
  it('are Off, the default, and two gaps of a 1/128 and a 1/32 note', () => {
    expect(STRUMS).toEqual(['off', 'fast', 'slow']);
    expect(DEFAULT_STRUM).toBe('off');
    expect(STRUM_GAPS).toEqual({ fast: 0.125, slow: 0.5 });
  });
});

describe('strikePace', () => {
  it.each([
    [2, 1],
    [3, 2],
    [4, 3],
    [5, 4],
  ])('keeps Slow for %i notes on %i steps, reaching the middle exactly', (notes, steps) => {
    expect(strikePace('slow', notes, duration(steps))).toBe('slow');
  });

  it.each([
    [3, 1],
    [4, 2],
    [5, 3],
  ])('takes Fast for %i notes on %i steps', (notes, steps) => {
    expect(strikePace('slow', notes, duration(steps))).toBe('fast');
  });

  it.each([
    [2, 1],
    [5, 1],
    [5, 16],
  ])('leaves Fast as it is for %i notes on %i steps', (notes, steps) => {
    expect(strikePace('fast', notes, duration(steps))).toBe('fast');
  });
});

describe('canStrum', () => {
  it('is false for Broken chord, Build-up and Cascade alone', () => {
    expect(PATTERN_IDS.filter((id) => !canStrum(id))).toEqual(['broken', 'build-up', 'cascade']);
  });
});
