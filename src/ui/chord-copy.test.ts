import { expect, test } from 'vitest';
import { PATTERN_GROUP_LABELS, ROLL_CHORD_PART_HINT, ROLL_CHORD_PART_LABEL } from './chord-copy.js';

test('names the groups of the Rhythm menu', () => {
  expect(PATTERN_GROUP_LABELS).toEqual({
    held: 'Held',
    stabs: 'Stabs and pulses',
    broken: 'Broken',
  });
});

test('names the dice and says what it does', () => {
  expect(ROLL_CHORD_PART_LABEL).toBe('Roll voicing and pattern');
  expect(ROLL_CHORD_PART_HINT).toBe('Picks a different voicing and rhythm pattern at random.');
});
