/** What a player keeps of the loop it is playing. */
import type { NoteEvent, Sequence } from '$core/arrangement';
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
   * The notes of the loop before, cut to end where this one starts: a cancel before then hands
   * them over again.
   */
  readonly tail: readonly SoundNote[];
}

/** A run about to hand over its first step. */
export function runFrom(sequence: Sequence, timeline: Timeline, tail: readonly SoundNote[]): Run {
  return {
    timeline,
    sequence,
    byStep: groupByStep(sequence),
    nextStep: step(0),
    joined: [],
    rejoinAt: null,
    tail,
  };
}

/** The notes of the tail still to come at `now`. */
export function tailFrom(run: Run, now: Seconds): readonly SoundNote[] {
  return run.tail.filter((note) => note.time >= cancelPoint(now));
}
