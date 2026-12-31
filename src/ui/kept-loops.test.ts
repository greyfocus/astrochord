import { expect, test } from 'vitest';

import { SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import { arrangeLoop } from '$state/arranged';
import { readRecord } from '$state/records';

import { KEPT_DRUM_LOOPS } from './kept-drum-loops-fixtures';
import { KEPT_LOOPS, linesOf } from './kept-loops-fixtures';

test.each([...KEPT_LOOPS, ...KEPT_DRUM_LOOPS])(
  '$name gives the notes it was kept with',
  ({ record, notes }) => {
    const reading = readRecord(JSON.parse(record));

    if (reading.status !== 'read') throw new Error(`not read: ${reading.status}`);

    const { sequence } = arrangeLoop(reading.content, SYNTH_CATALOGUE);

    expect(linesOf(sequence, reading.content.settings.meter)).toEqual(notes);
  },
);
