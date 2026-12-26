import { describe, expect, it } from 'vitest';

import {
  STEPS_PER_QUARTER,
  cellOf,
  comparePlaces,
  covers,
  duration,
  position,
  runsPast,
  step,
  stepCount,
  stepOf,
} from '.';

/** Sixteen bars of sixteenth triplets, 24 a bar: the longest loop. */
const SLOTS = 384;

/** Notes to a quarter: 1/16T, 1/8T and 1/32. */
const PER_QUARTER = [6, 3, 8];

describe.each(PER_QUARTER)('notes at %i to a quarter, each as long as the gap', (perQuarter) => {
  const length = duration(STEPS_PER_QUARTER / perQuarter);
  const startOf = (slot: number) => position((slot * STEPS_PER_QUARTER) / perQuarter);
  const slots = Array.from({ length: SLOTS }, (_, slot) => slot);

  it('cover their own start and not the next one', () => {
    const wrong = slots.filter((slot) => {
      const note = { start: startOf(slot), length };

      return !covers(note, note.start) || covers(note, startOf(slot + 1));
    });

    expect(wrong).toEqual([]);
  });

  it('do not run past the next start', () => {
    const wrong = slots.filter((slot) =>
      runsPast({ start: startOf(slot), length }, startOf(slot + 1)),
    );

    expect(wrong).toEqual([]);
  });
});

describe('covers and runsPast', () => {
  const note = { start: position(2), length: duration(2) };

  it('take a note from its start to before its end', () => {
    expect([1.5, 2, 3.9, 4].map((at) => covers(note, position(at)))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it('say whether a note goes on past a place', () => {
    expect([3.5, 4, 5].map((at) => runsPast(note, position(at)))).toEqual([true, false, false]);
  });

  it('count a place just before the start as on it', () => {
    expect(covers(note, position(2 - 1e-9))).toBe(true);
  });
});

describe('stepOf', () => {
  it('is the whole step a place falls in', () => {
    expect(stepOf(position(4 / 3))).toBe(step(1));
    expect(stepOf(position(3 * (4 / 3)))).toBe(step(4));
  });

  it('counts a place just before a step as on it', () => {
    expect(stepOf(position(4 - 1e-9))).toBe(step(4));
  });
});

describe('cellOf', () => {
  it('numbers the sixteenth triplets of a bar, one a cell', () => {
    const slots = Array.from({ length: SLOTS }, (_, slot) => slot);
    const cells = slots.map((slot) =>
      cellOf(position(((slot % 24) * 4) / 6), stepCount(16), stepCount(24)),
    );

    expect(cells).toEqual(slots.map((slot) => slot % 24));
  });

  it('keeps them there when the start within the bar is a difference from the loop’s', () => {
    const slots = Array.from({ length: SLOTS }, (_, slot) => slot);
    const cells = slots.map((slot) => {
      const within = (slot * 4) / 6 - 16 * Math.floor(slot / 24);

      return cellOf(position(within), stepCount(16), stepCount(24));
    });

    expect(cells).toEqual(slots.map((slot) => slot % 24));
  });
});

describe('comparePlaces', () => {
  it('takes places that differ by rounding only as the same', () => {
    expect(comparePlaces(position(0.1 + 0.2 + 0.7), position(1))).toBe(0);
    expect(comparePlaces(position(1 / 3 + 1 / 3 + 1 / 3), position(1))).toBe(0);
  });

  it('forgives the rounding of a sum, and no more than rounding', () => {
    expect(comparePlaces(position(0.1 + 0.2), position(0.3))).toBe(0);
    expect(comparePlaces(position(1), position(1 + 2e-6))).not.toBe(0);
  });

  it('orders places and lengths', () => {
    expect(comparePlaces(position(1), position(4 / 3))).toBeLessThan(0);
    expect(comparePlaces(duration(2), duration(1))).toBeGreaterThan(0);
  });
});
