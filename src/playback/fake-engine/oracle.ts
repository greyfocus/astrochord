/**
 * What must sound of each part while loops are swapped and the tempo changes, worked out apart
 * from the player: it knows the loops, the tempo changes and when a part is silent after an edit
 * that changed it (ADR 0024, 0028).
 */
import { PARTS } from '$core/arrangement';
import type { NoteEvent, Part, PositionMap, Sequence } from '$core/arrangement';
import type { Midi } from '$core/theory';
import { step } from '$core/time';
import type { Bpm } from '$core/time';

import { TempoMap } from './tempo-map';

/** Within a nanosecond. */
const SAME_TIME = 1e-9;

/** In steps, far below the shortest note. */
const SAME_PLACE = 1e-6;

/** Enough to tell two ends apart, coarse enough that rounding errors print alike. */
const DECIMALS = 4;

/**
 * A part's notes that began before `before` are silent until `until`, but for the pitches that
 * ring on, which another loop may have starting elsewhere.
 */
interface Mute {
  readonly before: number;
  readonly until: number;
  readonly rings: ReadonlySet<Midi>;
}

/** From one edit to the next: the loop, where the timeline's steps fall in it, the silences. */
interface Epoch {
  readonly from: number;
  readonly loop: Sequence;
  readonly offset: number;
  readonly mutes: ReadonlyMap<Part, Mute>;
}

/** A place in a loop as an edit finds it, and what takes a start there to its absolute step. */
interface Place {
  readonly loop: Sequence;
  readonly at: number;
  readonly loopStart: number;
}

/** The notes of a part by pitch and by how much of each is left. */
const left = (events: readonly NoteEvent[], at: number) =>
  events
    .map((e) => `${String(e.pitch)}:${(e.start + e.length - at).toFixed(DECIMALS)}`)
    .sort()
    .join();

/**
 * The mute of a part an edit leaves alike: what rang on stays heard, and what was silent stays so
 * until its join. Null when nothing of it is silent any more.
 */
function keptMute(
  mute: Mute,
  time: number,
  was: readonly NoteEvent[],
  silenced: (e: NoteEvent) => boolean,
): Mute | null {
  if (was.every(silenced)) return { before: time, until: mute.until, rings: new Set() };

  if (time >= mute.until - SAME_TIME || !was.some(silenced)) return null;

  return { ...mute, rings: new Set(was.filter((e) => !silenced(e)).map((e) => e.pitch)) };
}

export class Oracle {
  private readonly tempos = new TempoMap();
  private readonly epochs: Epoch[];

  constructor(loop: Sequence) {
    this.epochs = [{ from: 0, loop, offset: 0, mutes: new Map() }];
  }

  timeOf(steps: number): number {
    return this.tempos.timeOf(steps);
  }

  stepAtOrAfter(time: number): number {
    return this.tempos.stepAtOrAfter(time);
  }

  /** The start of the next note of the loop after `time`, for edits that land on one. */
  noteAfter(time: number): number {
    const { loop, offset } = this.epochAt(time);
    const at = this.tempos.stepsAt(time) + offset;
    const loopStart = Math.floor(at / loop.length) * loop.length;
    const starts = loop.events.flatMap((e) => [loopStart + e.start, loopStart + loop.length]);

    return this.timeOf(Math.min(...starts.filter((s) => s > at + SAME_PLACE)) - offset);
  }

  changeTempo(time: number, tempo: number): void {
    this.tempos.change(time, tempo);
  }

  /**
   * From the next step on, `loop` sounds from its step 0 at `tempo`; until then the loop before
   * it does.
   */
  replace(time: number, loop: Sequence, tempo: Bpm): void {
    const next = this.stepAtOrAfter(time);

    if (this.waiting(time) !== null) this.epochs.pop();

    this.changeTempo(time, tempo);
    this.epochs.push({ from: this.timeOf(next), loop, offset: -next, mutes: new Map() });
  }

  /** While a loop waits to start, an edit changes that one. */
  edit(time: number, loop: Sequence, follow?: PositionMap): void {
    const waiting = this.waiting(time);

    if (waiting !== null) {
      this.epochs.splice(-1, 1, { ...waiting, loop });

      return;
    }

    const old = this.epochAt(time);
    const absolute = Math.floor(this.tempos.stepsAt(time) + SAME_PLACE);
    const within = Math.max(0, this.tempos.stepsAt(time) - absolute);
    const from = (absolute + old.offset) % old.loop.length;
    const to = (follow?.(step(from)) ?? from) % loop.length;
    const places = {
      was: { loop: old.loop, at: from + within, loopStart: absolute - from },
      is: { loop, at: to + within, loopStart: absolute - to },
    };
    const mutes = new Map(old.mutes);

    for (const part of PARTS) {
      const was = this.begun(places.was, part, time);
      const is = this.begun(places.is, part, time);
      const mute = mutes.get(part);
      const silenced = (e: NoteEvent) =>
        mute !== undefined && this.hushes(mute, places.was.loopStart, e);

      if (left(was, places.was.at) !== left(is, places.is.at)) {
        const until = this.timeOf(this.stepAtOrAfter(time));

        mutes.set(part, { before: time, until, rings: new Set() });
      } else if (mute !== undefined && was.length > 0) {
        const kept = keptMute(mute, time, was, silenced);

        if (kept === null) mutes.delete(part);
        else mutes.set(part, kept);
      }
    }

    this.epochs.push({ from: time, loop, offset: to - absolute, mutes });
  }

  /** The pitches of a part sounding at `time`, lowest first, a pitch twice if two notes have it. */
  pitchesAt(time: number, part: Part): string {
    const steps = this.tempos.stepsAt(time);

    if (steps < 0) return '';

    const { loop, offset, mutes } = this.epochAt(time);
    const at = steps + offset;
    const within = at % loop.length;
    const mute = mutes.get(part);
    const muted = (e: NoteEvent) =>
      mute !== undefined && time < mute.until && this.hushes(mute, at - within - offset, e);

    return loop.events
      .filter((e) => e.part === part && e.start <= within && within < e.start + e.length)
      .filter((e) => !muted(e))
      .map((e) => e.pitch)
      .sort((a, b) => a - b)
      .join();
  }

  /** Whether `mute` silences a note of the pass of its loop that started at the step `loopStart`. */
  private hushes(mute: Mute, loopStart: number, e: NoteEvent): boolean {
    return !mute.rings.has(e.pitch) && this.timeOf(loopStart + e.start) < mute.before - SAME_TIME;
  }

  /** The notes of a part covering a place that began before `time`. */
  private begun({ loop, at, loopStart }: Place, part: Part, time: number): readonly NoteEvent[] {
    const covered = at + SAME_PLACE;

    return loop.events.filter(
      (e) =>
        e.part === part &&
        e.start <= covered &&
        covered < e.start + e.length &&
        this.timeOf(loopStart + e.start) < time - SAME_TIME,
    );
  }

  /** The epoch of a loop that has not started at `time`; null when there is none. */
  private waiting(time: number): Epoch | null {
    const last = this.epochs.at(-1);

    return last !== undefined && last.from > time + SAME_TIME ? last : null;
  }

  private epochAt(time: number): Epoch {
    const begun = this.epochs.filter((e) => e.from <= time + SAME_TIME);
    const found = begun.at(-1) ?? this.epochs[0];

    if (found === undefined) throw new Error('No epoch');

    return found;
  }
}
