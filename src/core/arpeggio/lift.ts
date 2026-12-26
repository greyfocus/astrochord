/** Lift: over a group of bars, an order's pattern moves up the chord's tones for half a bar at a time. */
import type { MidiRange } from '$core/theory';
import { transposed } from '$core/voicing';
import type { VoicedNote } from '$core/voicing';

import { toneAt } from './tones';
import type { ArpMode } from './types';

/** How many tones a bar's two parts are lifted. */
interface Lifts {
  readonly first: number;
  readonly second: number;
  /** Used for the second part when `second` would start it on the pitch the first part ends on. */
  readonly orElse: number;
}

const IDEA: Lifts = { first: 0, second: 0, orElse: 0 };
const ENDING: Lifts = { first: 0, second: 1, orElse: 2 };
const CONTRAST: Lifts = { first: 2, second: 1, orElse: 0 };

/** Lifted by one, the stairs would trill between two neighbours on a seventh chord. */
const STAIRS_ENDING: Lifts = { first: 0, second: 2, orElse: 1 };

/** The lifts of a bar with a single note, which has no second part. */
const LONE_NOTE_LIFTS: readonly number[] = [0, 1, 2, 1];

export interface LiftInput {
  readonly mode: ArpMode;
  /** The place the order gives each of the bar's notes, counted from the lowest tone. */
  readonly places: readonly number[];
  /** How many of the notes come before the bar's second part starts. */
  readonly before: number;
  /** The bar's place in its group, from 0. */
  readonly bar: number;
  readonly tones: readonly VoicedNote[];
  readonly range: MidiRange;
}

function liftsOf(mode: ArpMode, bar: number): Lifts {
  if (bar === 0) return IDEA;

  if (bar === 2) return CONTRAST;

  return mode === 'stairs' ? STAIRS_ENDING : ENDING;
}

/** The part's places lifted. The pedal's low note stays, unless the part has no other. */
function lifted(mode: ArpMode, places: readonly number[], lift: number): readonly number[] {
  const holdsLow = mode === 'pedal' && places.some((place) => place !== 0);

  return places.map((place) => (holdsLow && place === 0 ? place : place + lift));
}

/** The notes an octave lower if they pass the range's top, or only those past it if all do not fit. */
function fitted(notes: readonly VoicedNote[], range: MidiRange): readonly VoicedNote[] {
  if (notes.every((note) => note.pitch <= range.high)) return notes;

  const lower = transposed(notes, -1);

  if (lower.every((note) => note.pitch >= range.low)) return lower;

  return notes.flatMap((note) => (note.pitch > range.high ? transposed([note], -1) : note));
}

/** One bar of an order's notes, lifted for its place in the group of bars. */
export function liftedNotes(input: LiftInput): readonly VoicedNote[] {
  const { mode, places, bar, tones, range } = input;
  const notesAt = (at: readonly number[]) => at.map((place) => toneAt(tones, place));

  if (places.length === 1) {
    return fitted(notesAt(lifted(mode, places, LONE_NOTE_LIFTS[bar] ?? 0)), range);
  }

  // Each part has a note, also when the rhythm leaves one half of the bar silent.
  const split = Math.min(Math.max(input.before, 1), places.length - 1);
  const { first, second, orElse } = liftsOf(mode, bar);
  const start = notesAt(lifted(mode, places.slice(0, split), first));

  const barWith = (lift: number) => {
    const end = notesAt(lifted(mode, places.slice(split), lift));

    // The pedal's bar moves whole, so that its low note does not jump within it.
    return mode === 'pedal'
      ? fitted([...start, ...end], range)
      : [...fitted(start, range), ...fitted(end, range)];
  };

  const notes = barWith(second);

  return notes[split]?.pitch === notes[split - 1]?.pitch ? barWith(orElse) : notes;
}
