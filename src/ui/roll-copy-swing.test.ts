// The list of a swung loop's notes, which counts them without swing.
import { expect, test } from 'vitest';

import type { NoteEvent } from '$core/arrangement';
import { swungSequence } from '$core/swing';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { barTexts } from './roll-copy.js';
import { studioOf } from './views-fixtures';

function note(at: number, length: number, pitch: number, of: Partial<NoteEvent>): NoteEvent {
  return {
    start: position(at),
    length: duration(length),
    pitch: midi(pitch),
    name: pitchName(noteName(pitch % 12 === 4 ? 'E' : 'C'), midi(pitch)),
    ...of,
  } as NoteEvent;
}

test('a swung loop is listed by its straight steps, named lengths and strums', () => {
  const struck = note(1, 3, 48, { part: 'chords' });
  const above = note(1.5, 2.5, 52, { part: 'chords' });
  const triplet = note(4 / 3, 4 / 3, 72, { part: 'arp' });
  const strum = { from: position(1), pace: 'slow' as const };
  const events = [{ ...struck, strum }, { ...above, strum }, triplet];
  const swung = swungSequence({ length: stepCount(16), events }, 66, new Set(['arp']));
  const list = barTexts(swung, studioOf([1]).chords, '4/4', stepCount(24));

  expect(list).toEqual([
    'Bar 1, C: C2 E2 at 1.1.2, strummed a 1/32 note apart, 3 steps; C4 at 1.1, triplet 3 of 6, ' +
      'one and a third steps',
  ]);
});
