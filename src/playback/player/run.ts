/** What a player keeps of the loop it is playing. */
import type { NoteEvent, Sequence } from '$core/arrangement';
import type { Envelope } from '$core/sound';
import type { Swing } from '$core/swing';
import { step } from '$core/time';
import type { Seconds, Step } from '$core/time';

import { ringsOut } from './channels';
import type { SoundNote } from './engine';
import { endingAt } from './handover';
import { cancelPoint, groupByStep, outlasts } from './schedule';
import type { Timeline } from './schedule';
import type { Waiting } from './waiting';

export interface Run {
  /** Re-anchored when the sequence or the tempo changes. */
  timeline: Timeline;
  sequence: Sequence;
  /** The swing `sequence` was made with: with one, what is changed joins again at eighths only. */
  swing: Swing;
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
   * The notes of the loop before, those held for their length cut to end where this one starts, or
   * where this one ends them (`waiting`): a cancel before then hands them over again.
   */
  tail: readonly SoundNote[];
  /**
   * Where this loop takes over from the one before, and silences what rings of it; null when
   * there was none before.
   */
  readonly takesOverAt: Seconds | null;
  /** What this loop, given with a new swing, waits for before it starts; null when there is none. */
  waiting: Waiting | null;
}

/** A run about to hand over its first step. */
export function runFrom(
  sequence: Sequence,
  timeline: Timeline,
  given: Pick<Run, 'swing' | 'envelopeOf' | 'tail' | 'takesOverAt'>,
): Run {
  return {
    timeline,
    sequence,
    byStep: groupByStep(sequence),
    nextStep: step(0),
    joined: [],
    rejoinAt: null,
    waiting: null,
    ...given,
  };
}

/** The notes of the tail still to come at `now`. */
export function tailFrom(run: Run, now: Seconds): readonly SoundNote[] {
  return run.tail.filter((note) => note.time >= cancelPoint(now));
}

/** The notes of the tail that start before `at`, those held past it cut to end there. */
export function tailUpTo(run: Run, at: Seconds): readonly SoundNote[] {
  return run.tail
    .filter((note) => note.time < cancelPoint(at))
    .map((note) => (outlasts(note, at) && !ringsOut(note.channel) ? endingAt(note, at) : note));
}
