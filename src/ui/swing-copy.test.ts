import { expect, test } from 'vitest';
import { stepCount } from '$core/time';
import { gridSwingLine } from './swing-copy';

const HALVES = 'the second half of each eighth note plays late';
const STEPS = 'the even steps play late';

// Outside 4/4 a bar has 12 steps, so 24 cells are two to a step: an arpeggio in 1/32 notes.
test.each([
  [24, '3/4', HALVES],
  [24, '6/8', HALVES],
  [12, '3/4', STEPS],
  [12, '6/8', STEPS],
] as const)('a grid of %i cells in %s says what plays late', (cells, meter, late) => {
  expect(gridSwingLine(62, stepCount(cells), meter)).toBe(
    `Swing 62%: ${late}. Enter the notes as shown and set the same swing.`,
  );
});
