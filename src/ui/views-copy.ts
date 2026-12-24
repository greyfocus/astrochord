import type { Part } from '$core/arrangement';
import { STEPS_PER_QUARTER, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

/** How each part is named above its step grid and as its sheet's heading. */
export const PART_CAPTIONS: Readonly<Record<Part, string>> = {
  chords: 'Chord part',
  arp: 'Arpeggiator',
  bass: 'Bass line',
};

export const STEPS_TITLE = 'Steps in one bar';

/** Starts the bass's own line under a chord in Notes to copy. */
export const BASS_LINE_LABEL = 'Bass';
export const NOTES_TITLE = 'Notes to copy';

export const KEYBOARD_TITLE = 'Keyboard';

/** What a square is, by how many a quarter note holds; sixteenths where not listed. */
const SQUARES: Readonly<Record<number, string>> = {
  3: 'One square per triplet note.',
  6: 'One square per fast triplet note, six to a beat.',
  8: 'One square per 1/32 note.',
};

const SIXTEENTH_SQUARES = 'One square per sixteenth note, as on a step sequencer.';

/** The hint above a step grid that shows a bar in `cells` squares. */
export function stepsHint(cells: StepCount, meter: Meter): string {
  const square = SQUARES[(cells * STEPS_PER_QUARTER) / stepsPerBar(meter)] ?? SIXTEENTH_SQUARES;

  return `${square} The outlined square is playing now.`;
}

export const NOTES_HINT = 'Middle C is C3, as in Ableton Live.';
