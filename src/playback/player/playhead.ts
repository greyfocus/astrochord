/** Where the playhead goes when a loop is swapped under it, and which parts sound different there. */
import type { Part, PositionMap, Sequence } from '$core/arrangement';
import { position, step } from '$core/time';
import type { Position, Seconds, Step } from '$core/time';

import { ringsOut } from './channels';
import { cancelPoint, changedParts, coveringAt, positionAt, stepAt, stepTime } from './schedule';
import type { Timeline } from './schedule';

export interface Loops {
  readonly before: Sequence;
  readonly after: Sequence;
}

/** The step sounding now: of the timeline, and its place in the old loop and in the new one. */
export interface Playhead {
  readonly absolute: Step;
  readonly from: Step;
  readonly to: Step;
}

/** Null before the first step. `follow` is described with `Player.setSequence`. */
export function playheadAt(
  timeline: Timeline,
  now: Seconds,
  { before, after }: Loops,
  follow?: PositionMap,
): Playhead | null {
  const absolute = stepAt(timeline, now);

  if (absolute === null) return null;

  const from = step(absolute % before.length);

  return { absolute, from, to: step((follow?.(from) ?? from) % after.length) };
}

/**
 * The parts to release and join anew: those whose notes under the playhead, at its exact position,
 * differ in the new loop, and those gone from it. Only notes that began before `now` are compared:
 * the others are cancelled and handed over again. What rings out is never named (ADR 0038).
 */
export function changedUnder(
  timeline: Timeline,
  now: Seconds,
  head: Playhead | null,
  { before, after }: Loops,
): ReadonlySet<Part> {
  if (head === null) return new Set();

  const { absolute, from, to } = head;
  const within = Math.max(0, (positionAt(timeline, now) ?? absolute) - absolute);
  const places = { from: position(from + within), to: position(to + within) };
  const begun = (sequence: Sequence, at: Position, loopStep: Step) =>
    coveringAt(sequence, at).filter((e) => {
      const start = absolute + e.start - loopStep;

      // Before the timeline's first step, where a followed bar may reach back, is long ago.
      return start < 0 || stepTime(timeline, position(start)) < cancelPoint(now);
    });

  const differ = changedParts(
    begun(before, places.from, from),
    begun(after, places.to, to),
    places,
  );
  const stays = new Set(after.events.map((e) => e.part));
  const gone = before.events.map((e) => e.part).filter((part) => !stays.has(part));

  return new Set([...differ, ...gone].filter((part) => !ringsOut(part)));
}
