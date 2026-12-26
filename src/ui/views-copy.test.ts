import { expect, test } from 'vitest';
import { stepCount } from '$core/time';
import { stepsHint } from './views-copy.js';

const PLAYING = 'The outlined square is playing now.';
const SIXTEENTHS = `One square per sixteenth note, as on a step sequencer. ${PLAYING}`;

test.each([
  ['4/4', 16, SIXTEENTHS],
  ['3/4', 12, SIXTEENTHS],
  ['6/8', 12, SIXTEENTHS],
  ['4/4', 12, `One square per triplet note. ${PLAYING}`],
  ['3/4', 9, `One square per triplet note. ${PLAYING}`],
  ['4/4', 24, `One square per fast triplet note, six to a beat. ${PLAYING}`],
  ['3/4', 18, `One square per fast triplet note, six to a beat. ${PLAYING}`],
  ['4/4', 32, `One square per 1/32 note. ${PLAYING}`],
  ['6/8', 24, `One square per 1/32 note. ${PLAYING}`],
] as const)('the hint in %s with %s cells names the square', (meter, cells, hint) => {
  expect(stepsHint(stepCount(cells), meter)).toBe(hint);
});
