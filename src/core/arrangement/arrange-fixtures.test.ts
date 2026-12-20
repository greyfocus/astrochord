import { expect, it } from 'vitest';

import type { Degree } from '$core/theory';

import { arranged, degree, seventh } from './arrange-fixtures';

it('finds chords on a degree, and throws for a degree the scale lacks', () => {
  expect(degree(5).symbol).toBe('G');
  expect(seventh(5).symbol).toBe('G7');
  expect(() => degree(9 as Degree)).toThrow('No chord on degree 9');
});

it('arranges one bar per degree', () => {
  expect(arranged([1, 4]).length).toBe(32);
});
