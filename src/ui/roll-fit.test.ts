import { expect, test } from 'vitest';
import type { Meter } from '$core/time';
import { rowHeight, stepWidth } from './roll-fit.js';

/** The width of the keyboard at the usual text size. */
const KEYS = 48;

test.each<[number, number, Meter, number]>([
  [393, 4, '4/4', 345 / 16],
  [320, 4, '4/4', 17],
  [834, 4, '4/4', 786 / 32],
  [1194, 4, '4/4', 1146 / 48],
  [1280, 4, '4/4', 1232 / 64],
  [1440, 4, '4/4', 1392 / 64],
  [1440, 1, '4/4', 48],
  [393, 4, '6/8', 345 / 12],
])('in a window %s px wide with %s bars of %s a step is %s px', (width, bars, meter, expected) => {
  expect(stepWidth(width - KEYS, bars, meter)).toBeCloseTo(expected);
});

test.each([
  [600, 14, 19, 36],
  [600, 25, 19, 24],
  [600, 45, 19, 20],
  [600, 45, 29, 29],
  [600, 14, 40, 40],
])('%s px over %s rows with lines of %s px gives rows of %s', (room, rows, line, expected) => {
  expect(rowHeight(room, rows, line)).toBe(expected);
});
