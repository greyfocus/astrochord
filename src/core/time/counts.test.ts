import { describe, expect, it } from 'vitest';

import { beatLength, countAt, countLength, step } from '.';
import type { Meter } from '.';

describe('countLength', () => {
  it('is a quarter note in 4/4 and 3/4 and an eighth note in 6/8', () => {
    expect(countLength('4/4')).toBe(4);
    expect(countLength('3/4')).toBe(4);
    expect(countLength('6/8')).toBe(2);
  });

  it('leaves the beat of 6/8 a dotted quarter', () => {
    expect(beatLength('6/8')).toBe(6);
  });
});

describe('countAt', () => {
  it.each<[Meter, number, string]>([
    ['4/4', 0, '1.1.1'],
    ['4/4', 6, '1.2.3'],
    ['4/4', 16, '2.1.1'],
    ['4/4', 31, '2.4.4'],
    ['3/4', 11, '1.3.4'],
    ['3/4', 12, '2.1.1'],
    ['6/8', 2, '1.2.1'],
    ['6/8', 11, '1.6.2'],
    ['6/8', 12, '2.1.1'],
  ])('numbers step %s %i as %s', (meter, at, written) => {
    const { bar, count, sixteenth } = countAt(step(at), meter);

    expect([bar, count, sixteenth].join('.')).toBe(written);
  });
});
