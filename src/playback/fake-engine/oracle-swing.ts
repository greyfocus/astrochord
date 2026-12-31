/** What of a loop sounds on into the next one when only its swing changes (ADR 0039). */
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { straightOf } from '$core/swing';
import type { Midi } from '$core/theory';

import { SAME_PLACE, SAME_TIME } from './oracle-epochs';
import type { Sounding } from './oracle-epochs';

/** Enough to tell two places apart, coarse enough that rounding errors print alike. */
const DECIMALS = 4;

/** A loop, and the absolute step where the pass that holds a place starts. */
export interface Pass {
  readonly loop: Sequence;
  readonly start: number;
}

/** A note of a part held across an eighth, and what it is without swing. */
interface Across {
  readonly event: NoteEvent;
  readonly as: string;
}

function across({ loop, start }: Pass, part: Part, eighth: number): readonly Across[] {
  const here = eighth - start;

  return loop.events
    .filter((e) => e.part === part)
    .flatMap((event) => {
      const straight = straightOf(event);
      const end = straight.start + straight.length;

      if (straight.start > here - SAME_PLACE || end < here + SAME_PLACE) return [];

      const places = [straight.start - here, end - here].map((n) => n.toFixed(DECIMALS));

      return [{ event, as: [event.sound, event.pitch, event.velocity, ...places].join(':') }];
    });
}

/** Where the notes of a part held across an eighth end in the new loop; null when it has others. */
export function likeEnds(
  part: Part,
  eighth: number,
  { before, after }: { readonly before: Pass; readonly after: Pass },
): ReadonlyMap<Midi, number> | null {
  const was = across(before, part, eighth);
  const is = across(after, part, eighth);
  const as = (notes: readonly Across[]) =>
    notes
      .map((note) => note.as)
      .sort()
      .join();

  if (as(was) !== as(is)) return null;

  return new Map(is.map(({ event }) => [event.pitch, after.start + event.start + event.length]));
}

/**
 * The notes of a part that sound on over an eighth, when the change is made at `time`. One still
 * to come ends where the new loop has it end. The engine ends a channel's notes together, so one
 * that has begun ends early only when the last of them does.
 */
export function carriedOver(
  sounding: readonly Sounding[],
  ends: ReadonlyMap<Midi, number>,
  time: number,
): readonly Sounding[] {
  const endOf = ({ pitch, until }: Sounding) => ends.get(pitch) ?? until;
  const last = Math.max(...sounding.map(endOf));

  return sounding.map((note) => ({
    ...note,
    until: note.start < time - SAME_TIME ? Math.min(note.until, last) : endOf(note),
  }));
}
