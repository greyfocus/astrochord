import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { Midi, PitchName } from '$core/theory';
import { comparePlaces, stepOf, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import { partSequence } from './parts';

/** A note of a bar: how it is spelled, with its octave, and which key it is. */
export interface BarNote {
  readonly name: PitchName;
  readonly pitch: Midi;
}

/** The distinct notes from the lowest up, or every note in the order it starts. */
export type NoteOrder = 'lowest-first' | 'as-played';

const barNote = (event: NoteEvent): BarNote => ({ name: event.name, pitch: event.pitch });

function distinctLowestFirst(events: readonly NoteEvent[]): readonly BarNote[] {
  const byPitch = new Map(events.map((event) => [event.pitch, barNote(event)]));

  return [...byPitch.values()].sort((a, b) => a.pitch - b.pitch);
}

function asPlayed(events: readonly NoteEvent[]): readonly BarNote[] {
  return [...events].sort((a, b) => comparePlaces(a.start, b.start)).map(barNote);
}

/** Per bar, the notes a part starts in it: each once, lowest first, unless asked as played. */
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
    listed(events.filter((e) => Math.floor(stepOf(e.start) / size) === bar)),
  );
}
