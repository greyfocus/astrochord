/**
 * What must sound of each part while loops are swapped and the tempo changes, worked out apart
 * from the player: it knows the loops, the tempo changes and when a part is silent after an edit
 * that changed it (ADR 0024, 0028).
 */
import { PARTS } from '$core/arrangement';
import type { NoteEvent, Part, PositionMap, Sequence } from '$core/arrangement';
import { DEFAULT_TEMPO, STEPS_PER_QUARTER, step } from '$core/time';

import { FIRST_STEP_AT } from './fixtures';

const SECONDS_PER_MINUTE = 60;

/** Within a nanosecond. */
const SAME_TIME = 1e-9;

/** In steps, far below the shortest note. */
const SAME_PLACE = 1e-6;

/** Enough to tell two ends apart, coarse enough that rounding errors print alike. */
const DECIMALS = 4;

/** A sixteenth at this tempo, in seconds. */
const stepSeconds = (tempo: number) => SECONDS_PER_MINUTE / tempo / STEPS_PER_QUARTER;

/** A part's notes that began before `before` are silent until `until`. */
interface Mute {
  readonly before: number;
  readonly until: number;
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

export class Oracle {
  private tempos = [{ step: 0, time: FIRST_STEP_AT, length: stepSeconds(DEFAULT_TEMPO) }];
  private readonly epochs: Epoch[];

  constructor(loop: Sequence) {
    this.epochs = [{ from: 0, loop, offset: 0, mutes: new Map() }];
  }

  timeOf(steps: number): number {
    const found = this.tempos.filter((s) => s.step <= steps).at(-1) ?? this.tempos[0];

    return found === undefined ? 0 : found.time + (steps - found.step) * found.length;
  }

  stepAtOrAfter(time: number): number {
    let next = 0;

    while (this.timeOf(next) < time - SAME_TIME) next += 1;

    return next;
  }

  /** The start of the next note of the loop after `time`, for edits that land on one. */
  noteAfter(time: number): number {
    const { loop, offset } = this.epochAt(time);
    const at = this.stepsAt(time) + offset;
    const loopStart = Math.floor(at / loop.length) * loop.length;
    const starts = loop.events.flatMap((e) => [loopStart + e.start, loopStart + loop.length]);

    return this.timeOf(Math.min(...starts.filter((s) => s > at + SAME_PLACE)) - offset);
  }

  changeTempo(time: number, tempo: number): void {
    const next = this.stepAtOrAfter(time);
    const segment = { step: next, time: this.timeOf(next), length: stepSeconds(tempo) };

    this.tempos = [...this.tempos.filter((s) => s.step < next), segment];
  }

  edit(time: number, loop: Sequence, follow?: PositionMap): void {
    const old = this.epochAt(time);
    const absolute = Math.floor(this.stepsAt(time) + SAME_PLACE);
    const within = Math.max(0, this.stepsAt(time) - absolute);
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
        mute !== undefined && this.timeOf(places.was.loopStart + e.start) < mute.before - SAME_TIME;

      if (left(was, places.was.at) !== left(is, places.is.at)) {
        mutes.set(part, { before: time, until: this.timeOf(this.stepAtOrAfter(time)) });
      } else if (mute !== undefined && was.length > 0) {
        // What rang on stays heard, and what was silent stays so until its join.
        if (was.every(silenced)) mutes.set(part, { before: time, until: mute.until });
        else mutes.delete(part);
      }
    }

    this.epochs.push({ from: time, loop, offset: to - absolute, mutes });
  }

  /** The pitches of a part sounding at `time`, lowest first, a pitch twice if two notes have it. */
  pitchesAt(time: number, part: Part): string {
    const steps = this.stepsAt(time);

    if (steps < 0) return '';

    const { loop, offset, mutes } = this.epochAt(time);
    const at = steps + offset;
    const within = at % loop.length;
    const mute = mutes.get(part);
    const muted = (start: number) =>
      mute !== undefined &&
      time < mute.until &&
      this.timeOf(at - within + start - offset) < mute.before - SAME_TIME;

    return loop.events
      .filter((e) => e.part === part && e.start <= within && within < e.start + e.length)
      .filter((e) => !muted(e.start))
      .map((e) => e.pitch)
      .sort((a, b) => a - b)
      .join();
  }

  private stepsAt(time: number): number {
    const found = this.tempos.filter((s) => s.time <= time + SAME_TIME).at(-1);

    return found === undefined ? -1 : found.step + (time - found.time) / found.length;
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

  private epochAt(time: number): Epoch {
    const found = this.epochs.filter((e) => e.from <= time).at(-1) ?? this.epochs[0];

    if (found === undefined) throw new Error('No epoch');

    return found;
  }
}
