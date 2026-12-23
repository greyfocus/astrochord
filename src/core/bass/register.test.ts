import { describe, expect, test } from 'vitest';

import { midi, noteName } from '$core/theory';

import { BASS_REGISTER, rootPitch, shiftIntoRange } from './register';

describe('the bass register', () => {
  test('runs from E0 to D♯2', () => {
    expect(BASS_REGISTER).toEqual({ low: 28, high: 51 });
  });

  test.each([
    ['E', 28],
    ['D#', 39],
    ['Eb', 39],
    ['C', 36],
    ['Cb', 35],
  ])('the root %s lies at %i', (root, pitch) => {
    expect(rootPitch(noteName(root))).toBe(pitch);
  });

  test.each([
    [28, 84, 0],
    [0, 127, 0],
    [36, 96, 12],
    [48, 96, 24],
    [30, 96, 12],
    [28, 51, 0],
  ])('for a range of %i to %i it moves up %i semitones', (low, high, shift) => {
    expect(shiftIntoRange({ low: midi(low), high: midi(high) })).toBe(shift);
  });

  test.each([
    [40, 60],
    [28, 50],
  ])('throws for %i to %i, which has no room for it', (low, high) => {
    expect(() => shiftIntoRange({ low: midi(low), high: midi(high) })).toThrow(RangeError);
  });
});
