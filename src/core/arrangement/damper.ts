import { duration } from '$core/time';

import type { NoteEvent } from './arrange';

/**
 * ADR 0022's damper rule applied to a list of events sorted by step: an event
 * followed, before it ends, by one of the same part, sound and pitch ends where
 * that one starts; when both start together, the earlier in order is dropped.
 * A part is a channel of its own, and the rule applies within one (ADR 0027).
 * One pass from the end, since every edit damps the whole loop again.
 */
export function damped(events: readonly NoteEvent[]): readonly NoteEvent[] {
  const following = new Map<string, NoteEvent>();
  const kept: NoteEvent[] = [];

  for (const event of [...events].reverse()) {
    const key = `${event.part}:${event.sound}:${String(event.pitch)}`;
    const next = following.get(key);

    following.set(key, event);

    if (next === undefined || next.step >= event.step + event.length) kept.push(event);
    else if (next.step > event.step) {
      kept.push({ ...event, length: duration(next.step - event.step) });
    }
  }

  return kept.reverse();
}
