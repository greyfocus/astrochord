/** A whole loop swung, after it was arranged straight: no pattern and no engine knows of swing. */
import { PARTS, byStartPartPitch } from '$core/arrangement';
import type { NoteEvent, Part, Sequence, StraightPlace } from '$core/arrangement';
import { STEPS_PER_EIGHTH, comparePlaces, duration, position } from '$core/time';
import type { Position } from '$core/time';

import { NO_SWING, swung } from './swing';
import type { Swing } from './swing';

/** Where an event starts, how long it lasts and where its strike starts, without swing. */
export function straightOf(event: NoteEvent): StraightPlace {
  const { straight, start, length, strum } = event;

  if (straight !== undefined) return straight;

  return { start, length, ...(strum === undefined ? {} : { strumFrom: strum.from }) };
}

/** The event where it stood without swing, as step grids and text count it. */
export function unswung(event: NoteEvent): NoteEvent {
  const { straight, strum, ...rest } = event;

  if (straight === undefined) return event;

  const { start, length, strumFrom } = straight;

  return {
    ...rest,
    start,
    length,
    ...(strum === undefined ? {} : { strum: { ...strum, from: strumFrom ?? strum.from } }),
  };
}

/** The swing that a part's views show: Off where it moves none of the part's events. */
export function swingOf(events: readonly NoteEvent[], swing: Swing): Swing {
  return events.some((event) => event.straight !== undefined) ? swing : NO_SWING;
}

function betweenEighths(at: Position): boolean {
  const eighth = position(Math.round(at / STEPS_PER_EIGHTH) * STEPS_PER_EIGHTH);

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
