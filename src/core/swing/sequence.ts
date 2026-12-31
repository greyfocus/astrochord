/** A whole loop swung, after it was arranged straight: no pattern and no engine knows of swing. */
import { PARTS, byStartPartPitch } from '$core/arrangement';
import type { NoteEvent, Part, Sequence, StraightPlace } from '$core/arrangement';
import { comparePlaces, duration, position, stepCount } from '$core/time';
import type { Position } from '$core/time';

import { NO_SWING, swung } from './swing';
import type { Swing } from './swing';

/** Steps in an eighth note: a start on one never moves. */
const EIGHTH = stepCount(2);

/** Where an event starts, how long it lasts and where its strike starts, without swing. */
export function straightOf(event: NoteEvent): StraightPlace {
  const { straight, start, length, strum } = event;

  if (straight !== undefined) return straight;

  return { start, length, ...(strum === undefined ? {} : { strumFrom: strum.from }) };
}

function betweenEighths(at: Position): boolean {
  const eighth = position(Math.round(at / EIGHTH) * EIGHTH);

  return comparePlaces(at, eighth) !== 0;
}

/** Whether a part swings: a note, or a strum's strike, starts between two eighths. */
export function swings(events: readonly NoteEvent[]): boolean {
  return events.some((event) => {
    const { start, strumFrom } = straightOf(event);

    return betweenEighths(strumFrom ?? start);
  });
}

/** The parts of a loop that a swing moves; `still` names parts written in triplets. */
export function swungParts(sequence: Sequence, still: ReadonlySet<Part>): ReadonlySet<Part> {
  const moved = PARTS.filter(
    (part) => !still.has(part) && swings(sequence.events.filter((event) => event.part === part)),
  );

  return new Set(moved);
}

/** A strum moves as a whole, by its strike's shift; the end of every note moves as an end. */
function swungEvent(event: NoteEvent, swing: Swing): NoteEvent {
  const straight = straightOf(event);
  const { start, length, strum } = event;
  const struck = strum?.from ?? start;
  const shift = swung(struck, swing) - struck;
  const moved = position(start + shift);
  const end = swung(position(start + length), swing);

  return {
    ...event,
    start: moved,
    length: duration(end - moved),
    ...(strum === undefined ? {} : { strum: { ...strum, from: swung(struck, swing) } }),
    straight,
  };
}

/** `still` names parts written in triplets, which stay where they are. */
export function swungSequence(
  sequence: Sequence,
  swing: Swing,
  still: ReadonlySet<Part>,
): Sequence {
  if (swing === NO_SWING) return sequence;

  const moved = swungParts(sequence, still);
  const events = sequence.events.map((event) =>
    moved.has(event.part) ? swungEvent(event, swing) : event,
  );

  return { ...sequence, events: events.sort(byStartPartPitch) };
}
