import { duration } from '$core/time';

import type { NoteEvent } from './arrange';

function sameKey(a: NoteEvent, b: NoteEvent): boolean {
  return a.part === b.part && a.sound === b.sound && a.pitch === b.pitch;
}

/**
 * ADR 0022's damper rule applied to a sorted list of events: an event
 * followed, before it ends, by one of the same part, sound and pitch ends where
 * that one starts; when both start together, the earlier in order is dropped.
 * A part is a channel of its own, and the rule applies within one (ADR 0027).
 */
export function damped(events: readonly NoteEvent[]): readonly NoteEvent[] {
  return events.flatMap((event, index) => {
    const next = events
      .slice(index + 1)
      .find((later) => sameKey(event, later) && later.step < event.step + event.length);

    if (next === undefined) return [event];

    if (next.step === event.step) return [];

    return [{ ...event, length: duration(next.step - event.step) }];
  });
}
