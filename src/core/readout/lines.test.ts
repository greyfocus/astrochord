import { describe, expect, it } from 'vitest';

import { stepCount } from '$core/time';
import type { Meter } from '$core/time';

import { gridLine } from '.';

/** A letter for each line of the first bar and of the bar line that ends it. */
function lines(cells: number, meter: Meter): string {
  const letters = { bar: 'B', half: 'H', count: 'c', step: '.' };
  const marks = Array.from(
    { length: cells + 1 },
    (_, cell) => letters[gridLine(cell, stepCount(cells), meter)],
  );

  return marks.join('');
}

describe('gridLine', () => {
  it.each<[Meter, number, string]>([
    ['4/4', 16, 'B...c...c...c...B'],
    ['4/4', 24, 'B.....c.....c.....c.....B'],
    ['4/4', 32, 'B.......c.......c.......c.......B'],
    ['3/4', 12, 'B...c...c...B'],
    ['3/4', 18, 'B.....c.....c.....B'],
    ['3/4', 24, 'B.......c.......c.......B'],
    ['6/8', 12, 'B.c.c.H.c.c.B'],
    ['6/8', 18, 'B..c..c..H..c..c..B'],
    ['6/8', 24, 'B...c...c...H...c...c...B'],
  ])('marks %s in %i cells', (meter, cells, expected) => {
    expect(lines(cells, meter)).toBe(expected);
  });

  it('counts on through the loop', () => {
    expect(gridLine(32, stepCount(16), '4/4')).toBe('bar');
    expect(gridLine(36, stepCount(16), '4/4')).toBe('count');
  });
});
