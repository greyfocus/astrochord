import type { Brand } from '$core/brand';

/** A position in a bar: an integer 0 or more, counted in sixteenth notes. */
export type Step = Brand<number, 'Step'>;

/** A length in steps: an integer 0 or more. */
export type StepCount = Brand<number, 'StepCount'>;

/** Tempo in beats per minute, 40 to 200. */
export type Bpm = Brand<number, 'Bpm'>;

/** A time in seconds: finite, 0 or more. */
export type Seconds = Brand<number, 'Seconds'>;

/** A length in steps: finite and more than 0, possibly a fraction. */
export type Duration = Brand<number, 'Duration'>;

/** A place in the loop in steps: finite and 0 or more, possibly a fraction. */
export type Position = Brand<number, 'Position'>;

function checkCount(n: number, what: string): void {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError(`Not a ${what} (integer, 0 or more): ${String(n)}`);
  }
}

export function step(n: number): Step {
  checkCount(n, 'step');

  return n as Step;
}

export function stepCount(n: number): StepCount {
  checkCount(n, 'step count');

  return n as StepCount;
}

export const SLOWEST_TEMPO = 40;

export const FASTEST_TEMPO = 200;

/** The tempo slider moves one beat per minute at a time. */
export const TEMPO_STEP = 1;

export function bpm(n: number): Bpm {
  if (!Number.isFinite(n) || n < SLOWEST_TEMPO || n > FASTEST_TEMPO) {
    throw new RangeError(
      `Not a tempo (${String(SLOWEST_TEMPO)} to ${String(FASTEST_TEMPO)} BPM): ${String(n)}`,
    );
  }

  return n as Bpm;
}

export function seconds(n: number): Seconds {
  if (!Number.isFinite(n) || n < 0) {
    throw new RangeError(`Not a time in seconds (finite, 0 or more): ${String(n)}`);
  }

  return n as Seconds;
}

export function duration(n: number): Duration {
  if (!Number.isFinite(n) || n <= 0) {
    throw new RangeError(`Not a duration (finite, more than 0): ${String(n)}`);
  }

  return n as Duration;
}

export function position(n: number): Position {
  if (!Number.isFinite(n) || n < 0) {
    throw new RangeError(`Not a position (finite, 0 or more): ${String(n)}`);
  }

  return n as Position;
}

/** Steps in a quarter note; tempo counts quarter notes. */
export const STEPS_PER_QUARTER = stepCount(4);

/** A pair of sixteenths, in every time signature; no swing moves a start on one (ADR 0039). */
export const STEPS_PER_EIGHTH = stepCount(2);

/** A time signature: how many notes per bar, over which note value is counted. */
export type Meter = '4/4' | '3/4' | '6/8';

export const METERS: readonly Meter[] = ['4/4', '3/4', '6/8'];

export const DEFAULT_METER: Meter = '4/4';

const STEPS_PER_BAR_BY_METER: Record<Meter, StepCount> = {
  '4/4': stepCount(16),
  '3/4': stepCount(12),
  '6/8': stepCount(12),
};

export function stepsPerBar(meter: Meter): StepCount {
  return STEPS_PER_BAR_BY_METER[meter];
}

/** Steps in a beat: a quarter note in 4/4 and 3/4, a dotted quarter in 6/8. */
const BEAT_LENGTH_BY_METER: Record<Meter, StepCount> = {
  '4/4': STEPS_PER_QUARTER,
  '3/4': STEPS_PER_QUARTER,
  '6/8': stepCount(6),
};

export function beatLength(meter: Meter): StepCount {
  return BEAT_LENGTH_BY_METER[meter];
}

export const DEFAULT_TEMPO = bpm(96);

const SECONDS_PER_MINUTE = 60;

export function secondsPerStep(tempo: Bpm): Seconds {
  return seconds(SECONDS_PER_MINUTE / tempo / STEPS_PER_QUARTER);
}

/** Milliseconds in a second, for timers that count in milliseconds. */
export const MS_PER_SECOND = 1000;
