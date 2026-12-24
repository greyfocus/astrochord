import type { Sequence, NoteEvent, Part } from '$core/arrangement';
import { covers, position, seconds, step, stepOf } from '$core/time';
import type { Duration, Position, Seconds, Step } from '$core/time';

import type { Channel } from './channels';
import type { SoundNote } from './engine';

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
}

/**
 * The time of an absolute place, in steps from the start that never wrap, on a whole step or
 * between two. Asked of a place before the anchor, it is the beat extended backwards, and not
 * below the clock's zero.
 */
export function stepTime(timeline: Timeline, at: Step | Position): Seconds {
  const offset = (at - timeline.anchorStep) * timeline.stepLength;

  return seconds(Math.max(0, timeline.anchorTime + offset));
}

/**
 * The absolute step sounding at `time`; null before the first step. Before
 * the anchor, the step just before it sounds: a rebase or a retime anchors
 * on the first step at or after the clock, so the anchor is never more than
 * one step ahead of it.
 */
export function stepAt(timeline: Timeline, time: Seconds): Step | null {
  const passed = Math.floor((time - timeline.anchorTime + TOLERANCE) / timeline.stepLength);
  const index = timeline.anchorStep + Math.max(passed, -1);

  return index < 0 ? null : step(index);
}

/**
 * The absolute position at `time`, in steps with their fraction (its floor
 * is `stepAt`'s step); null before the first step.
 */
export function positionAt(timeline: Timeline, time: Seconds): Position | null {
  const steps =
    timeline.anchorStep + (time - timeline.anchorTime + TOLERANCE) / timeline.stepLength;

  return steps < 0 ? null : position(steps);
}

/**
 * The same beat with `absoluteStep` renumbered as `renumbered`, so that its
 * place in a loop of another length is the one asked for. Its start stays,
 * so anchor on a step whose start is exact: the step at or after the clock.
 */
export function rebaseTimeline(timeline: Timeline, absoluteStep: Step, renumbered: Step): Timeline {
  return { ...timeline, anchorStep: renumbered, anchorTime: stepTime(timeline, absoluteStep) };
}

/** The same step at the same time, with every step after it `stepLength` long. */
export function retime(timeline: Timeline, anchorStep: Step, stepLength: Seconds): Timeline {
  return { anchorStep, anchorTime: stepTime(timeline, anchorStep), stepLength };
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

/** The events sounding at a step of the loop, started on it or earlier. */
export function coveringAt(sequence: Sequence, loopStep: Step): readonly NoteEvent[] {
  return sequence.events.filter((e) => covers(e, position(loopStep)));
}

/**
 * What the ear hears of these events from `loopStep` on, to tell whether two
 * bars sound alike: the same notes, ending at the same step.
 */
function signatureOf(events: readonly NoteEvent[], loopStep: Step): string {
  return events
    .map((e) => {
      const left = e.start + e.length - loopStep;

      return `${e.sound}:${String(e.pitch)}:${String(e.velocity)}:${String(left)}`;
    })
    .sort()
    .join(' ');
}

/** An event as a note of `channel` starting at `time`, held for `steps` steps. */
export function toNote(
  { event, channel }: { readonly event: NoteEvent; readonly channel: Channel },
  timeline: Timeline,
  time: Seconds,
  steps: Duration,
): SoundNote {
  return {
    channel,
    sound: event.sound,
    pitch: event.pitch,
    velocity: event.velocity,
    time,
    duration: seconds(steps * timeline.stepLength),
    articulation: event.articulation,
  };
}

/**
 * The parts whose notes under the playhead differ between two bars, their
 * sound included: what covers `before` at `from`, and `after` at `to`, part
 * by part.
 */
export function changedParts(
  before: readonly NoteEvent[],
  after: readonly NoteEvent[],
  steps: { readonly from: Step; readonly to: Step },
): ReadonlySet<Part> {
  const parts = new Set([...before, ...after].map((e) => e.part));

  return new Set(
    [...parts].filter((part) => {
      const of = (events: readonly NoteEvent[], at: Step) =>
        signatureOf(
          events.filter((e) => e.part === part),
          at,
        );

      return of(before, steps.from) !== of(after, steps.to);
    }),
  );
}
