import { describe, expect, it } from 'vitest';

import { METERS, cellOf, position, stepCount, stepsPerBar } from '$core/time';

import {
  FULL_SWING,
  HEAVY_SWING,
  LIGHT_SWING,
  NO_SWING,
  SLIGHT_SWING,
  SWINGS,
  swung,
} from './swing';

const at = (place: number, swing = HEAVY_SWING as (typeof SWINGS)[number]) =>
  swung(position(place), swing);

describe('the swings', () => {
  it('are off and four percentages of the pair', () => {
    expect(SWINGS).toEqual([50, 54, 58, 62, 66]);
    expect([NO_SWING, SLIGHT_SWING, LIGHT_SWING, FULL_SWING, HEAVY_SWING]).toEqual(SWINGS);
  });
});

describe('swung', () => {
  it.each(SWINGS)('puts the second sixteenth at %i percent of its eighth', (swing) => {
    expect(at(1, swing)).toBeCloseTo((2 * swing) / 100, 10);
    expect(at(7, swing)).toBeCloseTo(6 + (2 * swing) / 100, 10);
  });

  it.each(SWINGS)('leaves every start on an eighth note exactly, at %i', (swing) => {
    for (const even of [0, 2, 4, 14, 16, 30, 190]) expect(at(even, swing)).toBe(even);
  });

  it('stretches the half steps to match, on each side of the middle', () => {
    expect(at(0.5)).toBeCloseTo(0.66, 10);
    expect(at(1.5)).toBeCloseTo(1.66, 10);
    expect(at(4.5)).toBeCloseTo(4.66, 10);
    expect(at(5.5)).toBeCloseTo(5.66, 10);
  });

  it('gives back the very place when it is off', () => {
    for (const place of [0.1, 1 / 3, 1.7, 2.9999999]) expect(at(place, NO_SWING)).toBe(place);
  });

  it('keeps the order of places and never lets two fall together', () => {
    const places = Array.from({ length: 64 }, (_, n) => at(n / 8));

    for (const [index, place] of places.slice(1).entries()) {
      expect(place).toBeGreaterThan(places[index] as number);
    }
  });

  it.each(METERS)('keeps every place of a grid in its own cell in %s', (meter) => {
    const steps = stepsPerBar(meter);

    for (const cells of [steps, stepCount(2 * steps)]) {
      for (let cell = 0; cell < cells; cell += 1) {
        const straight = position((cell * steps) / cells);

        expect(cellOf(swung(straight, HEAVY_SWING), steps, cells)).toBe(cell);
      }
    }
  });
});
