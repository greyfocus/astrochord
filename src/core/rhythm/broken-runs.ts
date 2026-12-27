/** The rhythms of the group Broken that run up, fall or bounce through the voicing. */
import { velocity } from '$core/sound';
import { step, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import {
  ALL,
  BASS,
  FIRST_STRIKE,
  LATER_STRIKE,
  TOP,
  UPPER,
  accented,
  byStep,
  everyMeter,
  strikes,
} from './hits';
import type { Hit, HitVoices, PatternRow } from './types';

const SECOND: HitVoices = { nth: 1 };

/** The most notes a voicing has: a seventh chord with its root on its own below. */
const MOST_NOTES = 5;

/** One hit for each note a voicing may have. */
const perNote = (make: (n: number) => Omit<Hit, 'velocity'>): readonly Hit[] =>
  Array.from({ length: MOST_NOTES }, (_, n) => ({ ...make(n), velocity: LATER_STRIKE }));

/** The notes enter from the bottom, every second step, and ring to the end of the bar. */
function buildUp(meter: Meter): readonly Hit[] {
  const bar = stepsPerBar(meter);

  return accented(
    perNote((n) => ({ step: step(n * 2), length: stepCount(bar - n * 2), voices: { nth: n } })),
  );
}

/** Twice a bar, the notes fall from the top, a step apart, and ring until the next fall. */
function cascade(meter: Meter): readonly Hit[] {
  const half = stepsPerBar(meter) / 2;
  const fall = (from: number) =>
    perNote((n) => ({
      step: step(from + n),
      length: stepCount(half - n),
      voices: { nth: -1 - n },
    }));

  return accented(fall(0), fall(half));
}

const BOUNCE: PatternRow['hits'] = {
  '4/4': accented(
    strikes(BASS, [
      { on: 0, steps: 2 },
      { on: 6, steps: 2 },
      { on: 10, steps: 2 },
    ]),
    strikes(UPPER, [
      { on: 3, steps: 1 },
      { on: 9, steps: 1 },
      { on: 13, steps: 2 },
    ]),
  ),
  '3/4': accented(
    strikes(BASS, [
      { on: 0, steps: 2 },
      { on: 6, steps: 2 },
    ]),
    strikes(UPPER, [
      { on: 3, steps: 1 },
      { on: 9, steps: 2 },
    ]),
  ),
  '6/8': accented(
    strikes(BASS, [
      { on: 0, steps: 2 },
      { on: 6, steps: 2 },
    ]),
    strikes(UPPER, [
      { on: 3, steps: 1 },
      { on: 5, steps: 1 },
      { on: 9, steps: 1 },
      { on: 11, steps: 1 },
    ]),
  ),
};

/** The run up, soft, to the chord it lands on, which is the strongest. */
const RUN_START = velocity(0.7);
const RUN_UP = velocity(0.6);
const LANDING = FIRST_STRIKE;
/** The low note that closes the bar, as soft as the run. */
const CLOSING_LOW = velocity(0.6);

/** Where Run and land's run and landing lie, and the low note that closes the bar. */
interface Run {
  readonly second: number;
  readonly top: { readonly on: number; readonly steps: number };
  readonly landing: number;
  readonly close: number;
}

const run = ({ second, top, landing, close }: Run): readonly Hit[] =>
  byStep(
    strikes(BASS, [{ on: 0, steps: 2 }], RUN_START),
    strikes(SECOND, [{ on: 2, steps: second }], RUN_UP),
    strikes(TOP, [top], RUN_UP),
    strikes(ALL, [{ on: 6, steps: landing }], LANDING),
    strikes(BASS, [{ on: close, steps: 2 }], CLOSING_LOW),
  );

const RUN_AND_LAND: PatternRow['hits'] = {
  '4/4': run({ second: 1, top: { on: 3, steps: 3 }, landing: 8, close: 14 }),
  '3/4': run({ second: 1, top: { on: 3, steps: 3 }, landing: 4, close: 10 }),
  '6/8': run({ second: 2, top: { on: 4, steps: 2 }, landing: 4, close: 10 }),
};

export const RUN_ROWS = {
  'build-up': { name: 'Build-up', hits: everyMeter(buildUp) },
  cascade: { name: 'Cascade', hits: everyMeter(cascade) },
  bounce: { name: 'Bounce', hits: BOUNCE },
  'run-and-land': { name: 'Run and land', hits: RUN_AND_LAND },
} as const satisfies Record<string, PatternRow>;
