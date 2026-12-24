import { expect, test } from 'vitest';
import { midi } from '$core/theory';
import { whiteKeysBelow } from './keyboard-scroll.js';

const RANGE = { low: midi(24), high: midi(59) };
const C0 = midi(24);
const C1 = midi(36);
const C_SHARP_1 = midi(37);
const E1 = midi(40);

test.each([
  ['C0, the first key', C0, 0],
  ['C1', C1, 7],
  ['E1', E1, 9],
  ['C♯1, which starts over C1', C_SHARP_1, 7],
])('counts the white keys wholly left of %s', (_, pitch, count) => {
  expect(whiteKeysBelow(RANGE, pitch)).toBe(count);
});
