import { expect, test } from 'vitest';

import { ENVELOPE_HINTS, SHAPE_HINT, SHAPE_NAMES, envelopeValue } from './shape-copy.js';

test('the words are those of the plan', () => {
  expect(Object.values(SHAPE_NAMES)).toEqual(['Natural', 'Short', 'Soft', 'Long tail', 'Custom']);
  expect([SHAPE_HINT, ...Object.values(ENVELOPE_HINTS)]).toEqual([
    'Shape: how each note starts and fades. Drag the curve to make your own.',
    'Attack: how fast the note starts.',
    'Decay: how fast it drops to the held level.',
    'Sustain: how loud it stays while held.',
    'Release: how long it rings after it ends.',
  ]);
});

test.each([
  [0.001, '1.0 ms'],
  [0.005, '5.0 ms'],
  [0.00996, '10 ms'],
  [0.01, '10 ms'],
  [0.25, '250 ms'],
  [0.999, '999 ms'],
  [0.9996, '1.0 s'],
  [1, '1.0 s'],
  [1.24, '1.2 s'],
  [3, '3.0 s'],
])('a time of %d s reads %s', (value, text) => {
  expect(envelopeValue('release', value)).toBe(text);
});

test.each([
  [0, '0%'],
  [0.35, '35%'],
  [1, '100%'],
])('a sustain of %d reads %s', (value, text) => {
  expect(envelopeValue('sustain', value)).toBe(text);
});
