/** Where each tempo begins, in steps and on the clock, worked out apart from the player. */
import { DEFAULT_TEMPO, STEPS_PER_QUARTER } from '$core/time';

import { FIRST_STEP_AT } from './fixtures';

const SECONDS_PER_MINUTE = 60;

/** Within a nanosecond. */
const SAME_TIME = 1e-9;

/** A sixteenth at this tempo, in seconds. */
const stepSeconds = (tempo: number) => SECONDS_PER_MINUTE / tempo / STEPS_PER_QUARTER;

export class TempoMap {
  private segments = [{ step: 0, time: FIRST_STEP_AT, length: stepSeconds(DEFAULT_TEMPO) }];

  timeOf(steps: number): number {
    const found = this.segments.reduce((last, s) => (s.step <= steps ? s : last));

    return found.time + (steps - found.step) * found.length;
  }

  stepAtOrAfter(time: number): number {
    let next = 0;

    while (this.timeOf(next) < time - SAME_TIME) next += 1;

    return next;
  }

  /** The place in steps at `time`; -1 before the first step. */
  stepsAt(time: number): number {
    const found = this.segments.filter((s) => s.time <= time + SAME_TIME).at(-1);

    return found === undefined ? -1 : found.step + (time - found.time) / found.length;
  }

  /** How long a step is at the place `steps`. */
  lengthAt(steps: number): number {
    return this.segments.reduce((last, s) => (s.step <= steps ? s : last)).length;
  }

  /** A tempo change takes hold at the next step, or at the one given. */
  change(time: number, tempo: number, next = this.stepAtOrAfter(time)): void {
    const segment = { step: next, time: this.timeOf(next), length: stepSeconds(tempo) };

    this.segments = [...this.segments.filter((s) => s.step < next), segment];
  }
}
