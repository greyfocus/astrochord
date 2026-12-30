import type { Sequence, NoteEvent, Part } from '$core/arrangement';
import { comparePlaces, covers, duration, position, seconds, step, stepOf } from '$core/time';
import type { Position, Seconds, Step } from '$core/time';

/** Float error below this never drops or repeats a step. */
const TOLERANCE = 1e-9;

/**
 * Where one step of the loop sits on the audio clock, and how long a step is.
 * The anchor is an absolute step (a count that never wraps, and whose
 * remainder modulo the loop length is its place in the loop) and its start.
 * Steps before the anchor were handed over already, with an earlier timeline.
 */
export interface Timeline {
  readonly anchorStep: Step;
  readonly anchorTime: Seconds;
  readonly stepLength: Seconds;
  /**
   * The length of the step just before the anchor, which keeps the old tempo after a change.
   * Times before the anchor follow it.
   */
  readonly lead: Seconds;
}

/** How long a step on that side of the anchor is, for a distance from it of that sign. */
function lengthAt(timeline: Timeline, fromAnchor: number): Seconds {
  return fromAnchor < 0 ? timeline.lead : timeline.stepLength;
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
  const offset = (at - timeline.anchorStep) * lengthAt(timeline, at - timeline.anchorStep);

  return seconds(Math.max(0, timeline.anchorTime + offset));
}

/**
 * How long `steps` steps take at the tempo of the place `from`, however far they reach: what a
 * hit keeps through a change of tempo.
 */
export function lengthFrom(timeline: Timeline, from: Position, steps: number): Seconds {
  return seconds(steps * lengthAt(timeline, from - timeline.anchorStep));
}

/**
 * The absolute step sounding at `time`; null before the first step. Before
 * the anchor, the step just before it sounds: a rebase or a retime anchors
 * on the first step at or after the clock, so the anchor is never more than
 * one step ahead of it.
 */
export function stepAt(timeline: Timeline, time: Seconds): Step | null {
  const since = time - timeline.anchorTime + TOLERANCE;
  const passed = Math.floor(since / lengthAt(timeline, since));
  const index = timeline.anchorStep + Math.max(passed, -1);

  return index < 0 ? null : step(index);
}

/**
 * The absolute position at `time`, in steps with their fraction (its floor
 * is `stepAt`'s step); null before the first step.
 */
export function positionAt(timeline: Timeline, time: Seconds): Position | null {
  const since = time - timeline.anchorTime + TOLERANCE;
  const steps = timeline.anchorStep + since / lengthAt(timeline, since);

  return steps < 0 ? null : position(steps);
}

/** The length of the step just before an absolute step at or after the anchor. */
function lengthBefore(timeline: Timeline, absoluteStep: Step): Seconds {
  return absoluteStep > timeline.anchorStep ? timeline.stepLength : timeline.lead;
}

/**
 * The same beat with `absoluteStep` renumbered as `renumbered`, so that its
 * place in a loop of another length is the one asked for. Its start stays,
 * so anchor on a step whose start is exact: the step at or after the clock.
 */
export function rebaseTimeline(timeline: Timeline, absoluteStep: Step, renumbered: Step): Timeline {
  return {
    ...timeline,
    anchorStep: renumbered,
    anchorTime: stepTime(timeline, absoluteStep),
    lead: lengthBefore(timeline, absoluteStep),
  };
}

/** The same step at the same time, with every step after it `stepLength` long. */
export function retime(timeline: Timeline, anchorStep: Step, stepLength: Seconds): Timeline {
  return {
    anchorStep,
    anchorTime: stepTime(timeline, anchorStep),
    stepLength,
    lead: lengthBefore(timeline, anchorStep),
  };
}

/** The first absolute step that starts at or after `time`, not before the anchor. */
export function firstStepAtOrAfter(timeline: Timeline, time: Seconds): Step {
  const passed = Math.ceil((time - timeline.anchorTime - TOLERANCE) / timeline.stepLength);

  return step(timeline.anchorStep + Math.max(0, passed));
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
