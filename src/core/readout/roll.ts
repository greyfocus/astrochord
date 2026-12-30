import type { NoteEvent, Sequence } from '$core/arrangement';
import type { Midi, PitchName } from '$core/theory';
import { comparePlaces, duration, position, stepsPerBar } from '$core/time';
import type { Duration, Meter, Position, StepCount } from '$core/time';

import { barsOf, notesInBar } from './bars';

/** The spelling that most of the names have, the first of those on a tie. */
function mostUsed(names: readonly PitchName[]): PitchName {
  const uses = (name: PitchName): number => names.filter((other) => other === name).length;

  return names.reduce((best, name) => (uses(name) > uses(best) ? name : best));
}

/**
 * For each key the loop plays, its name as spelled most, a tied note counting once in each bar it
 * rings through; on a tie, the earliest.
 */
export function keyNames(sequence: Sequence, meter: Meter): ReadonlyMap<Midi, PitchName> {
  const size = stepsPerBar(meter);
  const byPitch = new Map<Midi, PitchName[]>();

  for (let bar = 0; bar < sequence.length / size; bar += 1) {
    for (const { event, name } of notesInBar(sequence.events, bar, size)) {
      byPitch.set(event.pitch, [...(byPitch.get(event.pitch) ?? []), name]);
    }
  }

  return new Map([...byPitch].map(([pitch, names]) => [pitch, mostUsed(names)]));
}

/** A place where a note's name stands. */
interface NamePlace {
  readonly at: Position;
  readonly name: PitchName;
}

/** The note's start, then each bar line it rings across. */
function placesOf(event: NoteEvent, barSteps: StepCount): readonly NamePlace[] {
  const { first } = barsOf(event, barSteps);
  const later = (event.ringsOn ?? []).map((name, index) => ({
    at: position((first + 1 + index) * barSteps),
    name,
  }));

  return [{ at: event.start, name: event.name }, ...later];
}

/**
 * Per event, each place its name stands and the room there is for it: up to the next name on its
 * row, or the loop's end.
 */
export function rollNames(
  sequence: Sequence,
  meter: Meter,
): readonly (readonly (NamePlace & { readonly room: Duration })[])[] {
  const size = stepsPerBar(meter);
  const places = sequence.events.map((event) => ({
    pitch: event.pitch,
    of: placesOf(event, size),
  }));
  const rows = new Map<Midi, Position[]>();

  for (const { pitch, of } of places) {
    rows.set(pitch, [...(rows.get(pitch) ?? []), ...of.map(({ at }) => at)]);
  }

  for (const row of rows.values()) row.sort(comparePlaces);

  return places.map(({ pitch, of }) =>
    of.map((place) => {
      const next = rows.get(pitch)?.find((at) => comparePlaces(at, place.at) > 0);

      return { ...place, room: duration((next ?? sequence.length) - place.at) };
    }),
  );
}
