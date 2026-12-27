import { STRUM_GAPS, strikePace } from '$core/rhythm';
import type { Strum, StrumPace } from '$core/rhythm';
import { comparePlaces, duration, position } from '$core/time';
import type { Duration } from '$core/time';

import { byStartPartPitch } from './events';
import type { NoteEvent } from './events';

/** The events by the place they start, lowest first in each. */
function strikes(events: readonly NoteEvent[]): readonly (readonly NoteEvent[])[] {
  const found: NoteEvent[][] = [];

  for (const event of [...events].sort(byStartPartPitch)) {
    const last = found.at(-1);
    const first = last?.[0];

    if (first !== undefined && comparePlaces(first.start, event.start) === 0) last?.push(event);
    else found.push([event]);
  }

  return found;
}

function shortestOf(notes: readonly NoteEvent[]): Duration {
  return notes
    .map((note) => note.length)
    .reduce((shortest, length) => (comparePlaces(length, shortest) < 0 ? length : shortest));
}

/** A strike of two or more, each note a gap after the one below it and ending where it did. */
function spread(notes: readonly NoteEvent[], strum: StrumPace): readonly NoteEvent[] {
  if (notes.length < 2) return notes;

  const pace = strikePace(strum, notes.length, shortestOf(notes));

  return notes.map((note, n) => {
    const late = n * STRUM_GAPS[pace];

    return {
      ...note,
      start: position(note.start + late),
      length: duration(note.length - late),
      strum: { from: note.start, pace },
    };
  });
}

/** The notes that start together, strummed from the lowest up; Off leaves them as they are. */
export function strummed(events: readonly NoteEvent[], strum: Strum): readonly NoteEvent[] {
  if (strum === 'off') return events;

  return strikes(events).flatMap((notes) => spread(notes, strum));
}
