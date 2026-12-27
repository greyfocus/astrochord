import type { Part, Sequence } from '$core/arrangement';
import type { Midi, PitchName } from '$core/theory';
import { comparePlaces, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { notesInBar } from './bars';
import type { NoteInBar } from './bars';
import { partSequence } from './parts';

/** A note of a bar: how it is spelled, with its octave, and which key it is. */
export interface BarNote {
  readonly name: PitchName;
  readonly pitch: Midi;
  /** Whether it rings on from the bar before. */
  readonly tied: boolean;
}

/** The distinct notes from the lowest up, or every note in the order it starts. */
export type NoteOrder = 'lowest-first' | 'as-played';

const barNote = ({ event, name, tied }: NoteInBar): BarNote => ({
  name,
  pitch: event.pitch,
  tied,
});

function distinctLowestFirst(notes: readonly NoteInBar[]): readonly BarNote[] {
  const byPitch = new Map(notes.map((note) => [note.event.pitch, barNote(note)]));

  return [...byPitch.values()].sort((a, b) => a.pitch - b.pitch);
}

/** By start, which puts the notes ringing on from earlier bars first. */
function asPlayed(notes: readonly NoteInBar[]): readonly BarNote[] {
  return [...notes].sort((a, b) => comparePlaces(a.event.start, b.event.start)).map(barNote);
}

/**
 * Per bar, the notes a part strikes in it and those ringing into it: each once, lowest first,
 * unless asked as played.
 */
export function barNotes(
  sequence: Sequence,
  part: Part,
  meter: Meter,
  order: NoteOrder = 'lowest-first',
): readonly (readonly BarNote[])[] {
  const size = stepsPerBar(meter);
  const events = partSequence(sequence, part).events;
  const listed = order === 'as-played' ? asPlayed : distinctLowestFirst;

  return Array.from({ length: sequence.length / size }, (_, bar) =>
    listed(notesInBar(events, bar, size)),
  );
}
