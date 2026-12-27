/**
 * The rhythms of the group Broken, hits that play some of the voicing's notes at a time, but for
 * those in `broken-runs.ts`.
 */
import { velocity } from '$core/sound';
import { step, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { BASS, TOP, UPPER, accented, at, byStep, everyMeter, strikes } from './hits';
import type { Hit, HitVoices, PatternRow } from './types';

const BOOM: Omit<Hit, 'step'> = { length: stepCount(4), velocity: velocity(0.85), voices: BASS };
const BOOM_SHORT: Omit<Hit, 'step'> = { ...BOOM, length: stepCount(2) };
const CHICK: Omit<Hit, 'step'> = { length: stepCount(2), velocity: velocity(0.65), voices: UPPER };

const BOOM_CHICK: PatternRow['hits'] = {
  '4/4': byStep(
    at(BOOM, [{ step: step(0) }, { step: step(8) }]),
    at(CHICK, [{ step: step(4) }, { step: step(12) }]),
  ),
  '3/4': byStep(at(BOOM, [{ step: step(0) }]), at(CHICK, [{ step: step(4) }, { step: step(8) }])),
  '6/8': byStep(
    at(BOOM_SHORT, [{ step: step(0) }, { step: step(6) }]),
    at(CHICK, [{ step: step(2) }, { step: step(4) }, { step: step(8) }, { step: step(10) }]),
  ),
};

const BROKEN_VELOCITY = velocity(0.7);

/** One note of the voicing every second step, from the lowest up. */
function broken(meter: Meter): readonly Hit[] {
  const count = stepsPerBar(meter) / 2;

  return Array.from({ length: count }, (_, n) => ({
    step: step(n * 2),
    length: stepCount(2),
    velocity: BROKEN_VELOCITY,
    voices: { index: n },
  }));
}

const ROCK_LOW = velocity(0.7);
const ROCK_REST = velocity(0.6);

/** The low note and the rest in turn, a strike every second step. */
function rockEvenly(meter: Meter): readonly Hit[] {
  const count = stepsPerBar(meter) / 2;
  const turns = Array.from({ length: count }, (_, n) => {
    const spot = [{ on: n * 2, steps: 2 }];

    return n % 2 === 0 ? strikes(BASS, spot, ROCK_LOW) : strikes(UPPER, spot, ROCK_REST);
  });

  return accented(...turns);
}

/** In 6/8 long, short, long, short: a turn on every eighth note would work against the beat. */
const ROCK_SIX_EIGHT = accented(
  strikes(
    BASS,
    [
      { on: 0, steps: 4 },
      { on: 6, steps: 4 },
    ],
    ROCK_LOW,
  ),
  strikes(
    UPPER,
    [
      { on: 4, steps: 2 },
      { on: 10, steps: 2 },
    ],
    ROCK_REST,
  ),
);

const ROCKING: PatternRow['hits'] = {
  '4/4': rockEvenly('4/4'),
  '3/4': rockEvenly('3/4'),
  '6/8': ROCK_SIX_EIGHT,
};

const OUTER: HitVoices = 'outer';
const INNER: HitVoices = 'inner';

const OUTSIDE_IN: PatternRow['hits'] = {
  '4/4': accented(
    strikes(OUTER, [
      { on: 0, steps: 2 },
      { on: 8, steps: 2 },
    ]),
    strikes(INNER, [
      { on: 2, steps: 4 },
      { on: 6, steps: 2 },
      { on: 10, steps: 4 },
      { on: 14, steps: 2 },
    ]),
  ),
  '3/4': accented(
    strikes(OUTER, [
      { on: 0, steps: 2 },
      { on: 8, steps: 2 },
    ]),
    strikes(INNER, [
      { on: 2, steps: 4 },
      { on: 6, steps: 2 },
      { on: 10, steps: 2 },
    ]),
  ),
  '6/8': accented(
    strikes(OUTER, [
      { on: 0, steps: 2 },
      { on: 6, steps: 2 },
    ]),
    strikes(INNER, [
      { on: 2, steps: 4 },
      { on: 8, steps: 4 },
    ]),
  ),
};

/** Strikes every three steps against a beat of four, or every four against a beat of six. */
const DOTTED: PatternRow['hits'] = {
  '4/4': accented(
    strikes(BASS, [{ on: 0, steps: 3 }]),
    strikes(TOP, [
      { on: 3, steps: 3 },
      { on: 9, steps: 3 },
    ]),
    strikes(INNER, [
      { on: 6, steps: 3 },
      { on: 12, steps: 4 },
    ]),
  ),
  '3/4': accented(
    strikes(BASS, [{ on: 0, steps: 3 }]),
    strikes(TOP, [
      { on: 3, steps: 3 },
      { on: 9, steps: 3 },
    ]),
    strikes(INNER, [{ on: 6, steps: 3 }]),
  ),
  '6/8': accented(
    strikes(BASS, [{ on: 0, steps: 4 }]),
    strikes(TOP, [{ on: 4, steps: 4 }]),
    strikes(INNER, [{ on: 8, steps: 4 }]),
  ),
};

/** The low note held all bar, with the others above it. */
const ANCHOR: PatternRow['hits'] = {
  '4/4': accented(
    strikes(BASS, [{ on: 0, steps: 16 }]),
    strikes(TOP, [
      { on: 3, steps: 3 },
      { on: 10, steps: 4 },
    ]),
    strikes(INNER, [
      { on: 6, steps: 4 },
      { on: 14, steps: 2 },
    ]),
  ),
  '3/4': accented(
    strikes(BASS, [{ on: 0, steps: 12 }]),
    strikes(TOP, [
      { on: 3, steps: 3 },
      { on: 10, steps: 2 },
    ]),
    strikes(INNER, [{ on: 6, steps: 4 }]),
  ),
  '6/8': accented(
    strikes(BASS, [{ on: 0, steps: 12 }]),
    strikes(TOP, [
      { on: 2, steps: 2 },
      { on: 8, steps: 2 },
    ]),
    strikes(INNER, [
      { on: 4, steps: 4 },
      { on: 10, steps: 2 },
    ]),
  ),
};

export const BROKEN_ROWS = {
  'boom-chick': { name: 'Boom-chick', hits: BOOM_CHICK },
  broken: { name: 'Broken chord', hits: everyMeter(broken) },
  rocking: { name: 'Rocking', hits: ROCKING },
  'outside-in': { name: 'Outside in', hits: OUTSIDE_IN },
  dotted: { name: 'Dotted', hits: DOTTED },
  anchor: { name: 'Anchor', hits: ANCHOR },
} as const satisfies Record<string, PatternRow>;
