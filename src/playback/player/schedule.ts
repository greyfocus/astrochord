import type { Sequence, NoteEvent, Part } from '$core/arrangement';
import {
  STEPS_PER_EIGHTH,
  comparePlaces,
  covers,
  duration,
  position,
  seconds,
  step,
  stepOf,
} from '$core/time';
import type { Position, Seconds, Step } from '$core/time';

import type { SoundNote } from './engine';

/** Float error below this never drops or repeats a step. */
const TOLERANCE = 1e-9;

/**
 * Where one step of the loop sits on the audio clock, and how long a step is.
 * The anchor is an absolute step (a count that never wraps, and whose
 * remainder modulo the loop length is its place in the loop) and its start.
 * After a change of tempo the anchor is where it takes hold, up to an eighth
 * note ahead of the clock (ADR 0039).
 */
export interface Timeline {
  readonly anchorStep: Step;
  readonly anchorTime: Seconds;
  readonly stepLength: Seconds;
  /**
   * The length of the steps just before the anchor, which keep the old tempo after a change.
   * Times before the anchor follow it.
   */
  readonly lead: Seconds;
  /** What holds before the anchor, for when another change of tempo was still ahead of the clock. */
  readonly earlier?: Timeline;
}

/** How long a step on that side of the anchor is, for a distance from it of that sign. */
function lengthAt(timeline: Timeline, fromAnchor: number): Seconds {
  return fromAnchor < 0 ? timeline.lead : timeline.stepLength;
}

/** The timeline that holds from a place on: this one, or before its anchor the earlier one. */
function heldFrom(timeline: Timeline, at: Step | Position): Timeline {
  const { earlier, anchorStep } = timeline;

  return earlier !== undefined && at < anchorStep ? earlier : timeline;
}

/** The timeline that holds at `time`: this one, or before its anchor the earlier one. */
function heldAt(timeline: Timeline, time: Seconds): Timeline {
  const { earlier, anchorTime } = timeline;

  return earlier !== undefined && time < cancelPoint(anchorTime) ? earlier : timeline;
}

/**
 * From this time on, a note counts as still to come at `now`: one that is a rounding error
 * before `now` is cancelled and handed over again, as `stepAt` has it on the step at `now`.
 */
export function cancelPoint(now: Seconds): Seconds {
  return seconds(Math.max(0, now - TOLERANCE));
}

/**
 * The time of an absolute place, in steps from the start that never wrap, on a whole step or
 * between two. Asked of a place before the anchor, it is the beat extended backwards, and not
 * below the clock's zero.
 */
export function stepTime(timeline: Timeline, at: Step | Position): Seconds {
  const held = heldFrom(timeline, at);
  const fromAnchor = at - held.anchorStep;

  return seconds(Math.max(0, held.anchorTime + fromAnchor * lengthAt(held, fromAnchor)));
}

/**
 * How long `steps` steps take at the tempo of the place `from`, however far they reach: what a
 * hit keeps through a change of tempo.
 */
export function lengthFrom(timeline: Timeline, from: Position, steps: number): Seconds {
  const held = heldFrom(timeline, from);

  return seconds(steps * lengthAt(held, from - held.anchorStep));
}

/** The absolute step sounding at `time`; null before the first step. */
export function stepAt(timeline: Timeline, time: Seconds): Step | null {
  const held = heldAt(timeline, time);
  const since = time - held.anchorTime + TOLERANCE;
  const index = held.anchorStep + Math.floor(since / lengthAt(held, since));

  return index < 0 ? null : step(index);
}

/**
 * The absolute position at `time`, in steps with their fraction (its floor
 * is `stepAt`'s step); null before the first step.
 */
export function positionAt(timeline: Timeline, time: Seconds): Position | null {
  const held = heldAt(timeline, time);
  const since = time - held.anchorTime + TOLERANCE;
  const steps = held.anchorStep + since / lengthAt(held, since);

  return steps < 0 ? null : position(steps);
}

/** The length of the step just before an absolute step. */
function lengthBefore(timeline: Timeline, absoluteStep: Step): Seconds {
  const held = heldFrom(timeline, absoluteStep);

  return absoluteStep > held.anchorStep ? held.stepLength : held.lead;
}

/**
 * The same beat with `absoluteStep` renumbered as `renumbered`, so that its
 * place in a loop of another length is the one asked for. Its start stays,
 * so anchor on a step whose start is exact: the step at or after the clock,
 * or the one where a tempo still to come takes hold.
 */
export function rebaseTimeline(timeline: Timeline, absoluteStep: Step, renumbered: Step): Timeline {
  const { stepLength, earlier } = timeline;
  const anchor = {
    anchorStep: renumbered,
    anchorTime: stepTime(timeline, absoluteStep),
    stepLength,
    lead: lengthBefore(timeline, absoluteStep),
  };
  const before = (earlier?.anchorStep ?? 0) + renumbered - absoluteStep;

  // Past the old anchor, or with its own before the first step, the earlier timeline is over.
  return earlier === undefined || absoluteStep > timeline.anchorStep || before < 0
    ? anchor
    : { ...anchor, earlier: { ...earlier, anchorStep: step(before) } };
}

/** The same beat with every step `by` numbers later, or earlier, for a loop swapped at `now`. */
export function renumbered(timeline: Timeline, now: Seconds, by: number): Timeline {
  const next = Math.max(firstStepAtOrAfter(timeline, now), timeline.anchorStep);

  return rebaseTimeline(timeline, step(next), step(next + by));
}

/**
 * The same step at the same time, with every step after it `stepLength` long, and those before it
 * as they are.
 */
export function retime(timeline: Timeline, anchorStep: Step, stepLength: Seconds): Timeline {
  const { earlier, ...own } = timeline;
  const anchor = {
    anchorStep,
    anchorTime: stepTime(timeline, anchorStep),
    stepLength,
    lead: lengthBefore(timeline, anchorStep),
  };

  if (own.anchorStep < anchorStep) return { ...anchor, earlier: own };

  return earlier === undefined ? anchor : { ...anchor, earlier };
}

/** The first absolute step that starts at or after `time`. */
export function firstStepAtOrAfter(timeline: Timeline, time: Seconds): Step {
  const held = heldAt(timeline, time);
  const since = time - held.anchorTime - TOLERANCE;

  return step(Math.max(0, held.anchorStep + Math.ceil(since / lengthAt(held, since))));
}

/** The first absolute step at or after `time` that lies on an eighth note. */
export function nextEighth(timeline: Timeline, time: Seconds): Step {
  return step(Math.ceil(firstStepAtOrAfter(timeline, time) / STEPS_PER_EIGHTH) * STEPS_PER_EIGHTH);
}

/** The events of a sequence by the step they start in. */
export function groupByStep(sequence: Sequence): ReadonlyMap<Step, readonly NoteEvent[]> {
  const groups = new Map<Step, NoteEvent[]>();

  for (const event of sequence.events) {
    const at = stepOf(event.start);

    groups.set(at, [...(groups.get(at) ?? []), event]);
  }

  return groups;
}

/** Whether a note sounds on past `at`. */
export function outlasts(note: SoundNote, at: Seconds): boolean {
  return note.time + note.duration > at + TOLERANCE;
}

/** The events sounding at a place of the loop, started on it or before. */
export function coveringAt(sequence: Sequence, at: Position): readonly NoteEvent[] {
  return sequence.events.filter((e) => covers(e, at));
}

/** A note as the ear hears it from a place on: what sounds, and how much of it is left. */
function heard(events: readonly NoteEvent[], at: Position) {
  return events
    .map((e) => ({
      as: `${e.sound}:${String(e.pitch)}:${String(e.velocity)}`,
      left: duration(e.start + e.length - at),
    }))
    .sort((a, b) => a.as.localeCompare(b.as) || comparePlaces(a.left, b.left));
}

/** Whether two sets of sounding notes are alike: the same notes, ending the same time on. */
function alike(a: ReturnType<typeof heard>, b: ReturnType<typeof heard>): boolean {
  return (
    a.length === b.length &&
    a.every((note, i) => {
      const other = b[i];

      return other?.as === note.as && comparePlaces(note.left, other.left) === 0;
    })
  );
}

/**
 * The parts whose notes under the playhead differ between two bars, their
 * sound included: what covers `before` at `from`, and `after` at `to`, part
 * by part.
 */
export function changedParts(
  before: readonly NoteEvent[],
  after: readonly NoteEvent[],
  places: { readonly from: Position; readonly to: Position },
): ReadonlySet<Part> {
  const parts = new Set([...before, ...after].map((e) => e.part));

  return new Set(
    [...parts].filter((part) => {
      const of = (events: readonly NoteEvent[], at: Position) =>
        heard(
          events.filter((e) => e.part === part),
          at,
        );

      return !alike(of(before, places.from), of(after, places.to));
    }),
  );
}
