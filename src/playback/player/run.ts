/** What a player keeps of the loop it is playing. */
import type { NoteEvent, Sequence } from '$core/arrangement';
import type { Envelope } from '$core/sound';
import { step } from '$core/time';
import type { Seconds, Step } from '$core/time';

import type { SoundNote } from './engine';
import { cancelPoint, groupByStep } from './schedule';
import type { Timeline } from './schedule';

export interface Run {
  /** Re-anchored when the sequence or the tempo changes. */
  timeline: Timeline;
  sequence: Sequence;
  byStep: ReadonlyMap<Step, readonly NoteEvent[]>;
  /** The envelope an event has if it is handed over now. */
  readonly envelopeOf: (event: NoteEvent) => Envelope;
  /** The next step of the timeline to hand over; it never wraps. */
  nextStep: Step;
  /**
   * Each channel's rest of the bar as last joined at a step boundary, so that
   * a cancel before that step can hand it over again.
   */
  joined: readonly SoundNote[];
  /** When the last tempo change strikes the sounding notes again; null before any. */
  rejoinAt: Seconds | null;
  /**
   * The notes of the loop before, those held for their length cut to end where this one starts: a
   * cancel before then hands them over again.
   */
  tail: readonly SoundNote[];
  /**
   * Where this loop takes over from the one before, and silences what rings of it; null when
   * there was none before.
   */
  readonly takesOverAt: Seconds | null;
}

/** A run about to hand over its first step. */
export function runFrom(
  sequence: Sequence,
  timeline: Timeline,
  { envelopeOf, tail, takesOverAt }: Pick<Run, 'envelopeOf' | 'tail' | 'takesOverAt'>,
): Run {
  return {
    timeline,
    sequence,
    byStep: groupByStep(sequence),
    envelopeOf,
    nextStep: step(0),
    joined: [],
    rejoinAt: null,
    tail,
    takesOverAt,
  };
}

/** The notes of the tail still to come at `now`. */
export function tailFrom(run: Run, now: Seconds): readonly SoundNote[] {
  return run.tail.filter((note) => note.time >= cancelPoint(now));
}
