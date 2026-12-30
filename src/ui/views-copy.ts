import type { Part } from '$core/arrangement';
import type { BarNote } from '$core/readout';
import type { StrumPace } from '$core/rhythm';
import { displayName } from '$core/theory';
import { STEPS_PER_QUARTER, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

import { DRUMS_NAME } from './drum-copy.js';

/** How each part is named above its step grid and on the switch in its notes. */
export const PART_CAPTIONS: Readonly<Record<Part, string>> = {
  chords: 'Chord part',
  arp: 'Arpeggiator',
  bass: 'Bass line',
  drums: DRUMS_NAME,
};

export const STEPS_TITLE = 'Steps in one bar';

/** Starts the bass's own line under a chord in Notes to copy. */
export const BASS_LINE_LABEL = 'Bass';
export const NOTES_TITLE = 'Notes to copy';

/** A note in Notes to copy, where one ringing on from the bar before is marked in words. */
export const copyName = (note: BarNote): string =>
  `${displayName(note.name)}${note.tied ? ' (tied)' : ''}`;

/** The line under a step grid that names the notes its squares leave out; null when it has none. */
export function ringingLine(notes: readonly BarNote[]): string | null {
  const names = notes.filter((note) => note.tied).map((note) => displayName(note.name));

  return names.length === 0 ? null : `Still ringing from the bar before: ${names.join(' ')}.`;
}

/** The gap between a strummed note and the one below it, by the strike's pace. */
export const GAP_NAMES: Readonly<Record<StrumPace, string>> = {
  fast: 'a 1/128 note',
  slow: 'a 1/32 note',
};

/** What follows a gap's name when short chords take another; empty when they do not. */
export const shortGapPhrase = (short: StrumPace | undefined): string =>
  short === undefined ? '' : `, or ${GAP_NAMES[short]} on short chords`;

/** The line under a step grid for the gaps of a bar's strikes, Slow first; null when it has none. */
export function strumLine(paces: readonly StrumPace[]): string | null {
  const [most, short] = paces;

  if (most === undefined) return null;

  const rest = shortGapPhrase(short);

  return `Strummed: each note starts ${GAP_NAMES[most]} after the one below${rest}.`;
}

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
