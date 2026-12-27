import type { Midi } from '$core/theory';
import { duration } from '$core/time';

import type { NoteEvent } from './events';

/** The note held on through the next bar's note at its key. */
function joined(note: NoteEvent, next: NoteEvent): NoteEvent {
  return {
    ...note,
    length: duration(next.start + next.length - note.start),
    ringsOn: [...(note.ringsOn ?? []), next.name],
  };
}

/**
 * Block bars in, each note joined to the same key in the bar after it: a key two bars in a row
 * share is struck once. The last bar is not joined to the first. The notes come out unsorted.
 */
export function tied(bars: readonly (readonly NoteEvent[])[]): readonly NoteEvent[] {
  const ended: NoteEvent[] = [];
  let ringing = new Map<Midi, NoteEvent>();

  for (const bar of bars) {
    const now = new Map(
      bar.map((note) => {
        const held = ringing.get(note.pitch);

        return [note.pitch, held === undefined ? note : joined(held, note)];
      }),
    );

    ended.push(...[...ringing].filter(([pitch]) => !now.has(pitch)).map(([, note]) => note));
    ringing = now;
  }

  return [...ended, ...ringing.values()];
}
