import { expect, test } from 'vitest';

import { ENVELOPE_FIELDS, ENVELOPE_RANGES, NAMED_SHAPES, envelopeOf } from '$core/sound';
import { SYNTH_SOUNDS } from '$playback/synth-catalogue';

import { SLIDER_END, placeOf, valueAt } from './shape-scale.js';

const PLACES = Array.from({ length: SLIDER_END + 1 }, (_, place) => place);

test.each(ENVELOPE_FIELDS)('every place of %s has a value of its own, in range', (field) => {
  const { low, high } = ENVELOPE_RANGES[field];
  const values = PLACES.map((place) => valueAt(field, place));

  expect(values[0]).toBe(low);
  expect(values.at(-1)).toBe(high);
  expect(values).toEqual([...new Set(values)].sort((a, b) => a - b));
  expect(values.map((value) => placeOf(field, value))).toEqual(PLACES);
});

test('a time grows by the same part at each step, and sustain by the same amount', () => {
  expect(valueAt('attack', 50)).toBeCloseTo(Math.sqrt(0.001 * 2), 9);
  expect(valueAt('sustain', 35)).toBeCloseTo(0.35, 9);
});

test('every shape of every sound has a place on the sliders', () => {
  const places = SYNTH_SOUNDS.flatMap(({ envelope }) =>
    NAMED_SHAPES.flatMap((shape) => {
      const shaped = envelopeOf(shape, envelope);

      return ENVELOPE_FIELDS.map((field) => placeOf(field, shaped[field]));
    }),
  );

  expect(Math.min(...places)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...places)).toBeLessThanOrEqual(SLIDER_END);
});
