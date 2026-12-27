/** Which bars a note belongs to: a tied note belongs to every bar it is named in. */
import type { NoteEvent } from '$core/arrangement';
import type { PitchName } from '$core/theory';
import { stepOf } from '$core/time';
import type { StepCount } from '$core/time';

/** A note of one bar. */
export interface NoteInBar {
  readonly event: NoteEvent;
  /** As this bar's chord spells it. */
  readonly name: PitchName;
  /** Whether it rings on from the bar before. */
  readonly tied: boolean;
}

/** The first bar and the last, from 0, that name the note. */
export function barsOf(
  event: NoteEvent,
  barSteps: StepCount,
): { readonly first: number; readonly last: number } {
  const first = Math.floor(stepOf(event.start) / barSteps);

  return { first, last: first + (event.ringsOn?.length ?? 0) };
}

/** The notes struck in a bar, from 0, and those ringing into it, in the events' order. */
export function notesInBar(
  events: readonly NoteEvent[],
  bar: number,
  barSteps: StepCount,
): readonly NoteInBar[] {
  return events.flatMap((event) => {
    const { first, last } = barsOf(event, barSteps);

    if (bar < first || bar > last) return [];

    const name = event.ringsOn?.[bar - first - 1] ?? event.name;

    return [{ event, name, tied: bar > first }];
  });
}
