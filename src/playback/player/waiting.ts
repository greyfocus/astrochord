/**
 * A new swing waits for the next eighth note (ADR 0039). Up to there the loop before sounds; its
 * notes held across that place sound on where the new loop differs by the swing alone, and the
 * rest of the new one joins them.
 *
 * Notes are matched by where they stand without swing. The eighth is the same place in every
 * swing, and no swing takes a note from one side of it to the other: a strum's gaps are too small.
 */
import { PARTS } from '$core/arrangement';
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { straightOf } from '$core/swing';
import { comparePlaces, duration, position, runsPast, seconds } from '$core/time';
import type { Duration, Seconds, Step } from '$core/time';

import { HELD_CHANNELS, ringsOut } from './channels';
import type { Channel } from './channels';
import type { SoundEngine, SoundNote } from './engine';
import { endingAt, toNote } from './handover';
import { cancelAhead, isRetimed, restNotes } from './rejoin';
import type { Run } from './run';
import {
  cancelPoint,
  firstStepAtOrAfter,
  nextEighth,
  outlasts,
  retime,
  stepTime,
} from './schedule';

/** A note held across an eighth: how long it has sounded there and how much is left, straight. */
interface Across {
  readonly event: NoteEvent;
  readonly since: Duration;
  readonly left: Duration;
}

interface Held extends Across {
  /** False for one that an edit has silenced, or a new tempo ends, until that eighth. */
  readonly sounds: boolean;
}

/** What a run whose loop has a new swing keeps of the loop before, until the eighth `at`. */
export interface Waiting {
  readonly at: Seconds;
  /** Its notes held across that eighth, of the parts nothing but the swing has changed since. */
  readonly held: readonly Held[];
}

/** Whether the loop of `run` has still to start, at an eighth from `now` on. */
export function isWaiting(run: Run, now: Seconds): run is Run & { readonly waiting: Waiting } {
  return run.waiting !== null && cancelPoint(now) <= run.waiting.at;
}

function heldAcross(sequence: Sequence, at: Step): readonly Across[] {
  const here = position(at % sequence.length);

  return sequence.events.flatMap((event) => {
    const straight = straightOf(event);
    const across = comparePlaces(straight.start, here) < 0 && runsPast(straight, here);

    if (ringsOut(event.part) || !across) return [];

    return [
      {
        event,
        since: duration(here - straight.start),
        left: duration(straight.start + straight.length - here),
      },
    ];
  });
}

/** Whether two notes differ by the swing alone. */
function same(a: Across, b: Across): boolean {
  return (
    a.event.part === b.event.part &&
    a.event.sound === b.event.sound &&
    a.event.pitch === b.event.pitch &&
    a.event.velocity === b.event.velocity &&
    comparePlaces(a.since, b.since) === 0 &&
    comparePlaces(a.left, b.left) === 0
  );
}

/** The parts whose notes held across the eighth are the same in both loops. */
function unchangedParts(before: readonly Across[], after: readonly Across[]): readonly Part[] {
  return PARTS.filter((part) => {
    const was = before.filter(({ event }) => event.part === part);
    const is = after.filter(({ event }) => event.part === part);

    return was.length === is.length && was.every((a) => is.some((b) => same(a, b)));
  });
}

/** Leaves the loop of `run` sounding up to the next eighth, for a new one to be set in its place. */
export function waitForEighth(run: Run, now: Seconds): void {
  const until = nextEighth(run.timeline, now);
  const at = stepTime(run.timeline, until);
  const cut = isRetimed(run, now) ? firstStepAtOrAfter(run.timeline, run.rejoinAt) : null;
  const joining = run.joined.filter((note) => note.time >= cancelPoint(now));
  const before = joining.filter((note) => note.time < cancelPoint(at));
  const there = joining.filter((note) => !before.includes(note));

  run.tail = [...run.tail, ...before, ...restNotes(run, now, { until, cut })];
  run.waiting = {
    at,
    held: heldAcross(run.sequence, until).map((across) => ({
      ...across,
      sounds: !there.some(
        ({ channel, pitch }) => channel === across.event.part && pitch === across.event.pitch,
      ),
    })),
  };
}

/**
 * Hands over what sounds around the eighth `run` waits for, for the loop and the timeline it has
 * now. What sounds on ends where the new loop has it end; one that has begun only if that is
 * earlier, as an engine can move no end later. Every other note held across the eighth ends there,
 * and the new loop's join. What rings out is left alone.
 */
export function meetAtEighth(
  engine: SoundEngine,
  run: Run & { readonly waiting: Waiting },
  now: Seconds,
): void {
  const { waiting, timeline } = run;
  const next = firstStepAtOrAfter(timeline, waiting.at);
  const loopStart = next - (next % run.sequence.length);
  const after = heldAcross(run.sequence, next);
  const parts = unchangedParts(waiting.held, after);
  const held = waiting.held.filter(({ event }) => parts.includes(event.part));
  const isSounding = (note: Across) => held.some((h) => h.sounds && same(h, note));

  const noteFrom = ({ event }: Across) =>
    toNote({ event, channel: event.part, envelope: run.envelopeOf(event) }, timeline, {
      from: next,
      to: loopStart + event.start + event.length,
    });
  const onwards = after.filter(isSounding).map(noteFrom);

  run.nextStep = next;
  run.waiting = { ...waiting, held };
  run.tail = run.tail.map((note) => endedBy(note, waiting.at, onwards));
  run.joined = after.filter((note) => !isSounding(note)).map(noteFrom);

  cancelAhead(engine, run, now);

  for (const channel of HELD_CHANNELS) {
    engine.releaseAll(lastEnd(onwards, channel, waiting.at), channel);
  }

  for (const note of run.joined) engine.play(note);
}

/**
 * Lets steps of `stepLength` begin at the eighth `run` waits for: every note held then ends there,
 * and the rest of it joins from the new loop, at the new tempo.
 */
export function retimeAtEighth(
  engine: SoundEngine,
  run: Run & { readonly waiting: Waiting },
  now: Seconds,
  stepLength: Seconds,
): void {
  const { timeline, waiting } = run;

  run.timeline = retime(timeline, firstStepAtOrAfter(timeline, waiting.at), stepLength);
  run.waiting = { ...waiting, held: [] };
  meetAtEighth(engine, run, now);
}

/** A note still to come of the loop before: one held past the eighth ends with its like, or there. */
function endedBy(note: SoundNote, at: Seconds, onwards: readonly SoundNote[]): SoundNote {
  if (ringsOut(note.channel) || !outlasts(note, at)) return note;

  const like = onwards.find(
    ({ channel, pitch }) => channel === note.channel && pitch === note.pitch,
  );

  return endingAt(note, like === undefined ? at : endOf(like));
}

/** Where the last of a channel's notes that sound on ends; the eighth itself when none does. */
function lastEnd(onwards: readonly SoundNote[], channel: Channel, at: Seconds): Seconds {
  const ends = onwards.filter((note) => note.channel === channel).map(endOf);

  return seconds(Math.max(at, ...ends));
}

function endOf(note: SoundNote): Seconds {
  return seconds(note.time + note.duration);
}
