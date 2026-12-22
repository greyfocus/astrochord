import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { Midi, PitchName } from '$core/theory';
import { stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import { partSequence } from './parts';

/** A note of a bar: how it is spelled, with its octave, and which key it is. */
export interface BarNote {
  readonly name: PitchName;
  readonly pitch: Midi;
}

function distinctLowestFirst(events: readonly NoteEvent[]): readonly BarNote[] {
  const byPitch = new Map<Midi, BarNote>();

  for (const event of events) byPitch.set(event.pitch, { name: event.name, pitch: event.pitch });

  return [...byPitch.values()].sort((a, b) => a.pitch - b.pitch);
}

/** Per bar, the distinct notes a part starts in it, lowest first. */
export function barNotes(
  sequence: Sequence,
  part: Part,
  meter: Meter,
): readonly (readonly BarNote[])[] {
  const size = stepsPerBar(meter);
  const events = partSequence(sequence, part).events;

  return Array.from({ length: sequence.length / size }, (_, bar) =>
    distinctLowestFirst(events.filter((e) => Math.floor(e.step / size) === bar)),
  );
}
