import { beatLength, step, stepCount, stepsPerBar } from '$core/time';
import type { Meter, Step, StepCount } from '$core/time';

import type { BassPattern, BassRhythm } from './types';

/** The patterns that follow a rhythm; Walking brings its own. */
export type SteadyPattern = Exclude<BassPattern, 'walking'>;

export type BassTone = 'root' | 'fifth' | 'octave';

/** One note-on within a bar: when it starts, how long it lasts and which tone of the chord. */
export interface BassHit {
  readonly step: Step;
  readonly length: StepCount;
  readonly tone: BassTone;
}

/** A note's place in the bar, before it has a tone. */
export type Spot = Omit<BassHit, 'tone'>;

const TWO_STEPS = stepCount(2);
const FOUR_STEPS = stepCount(4);
const SIX_STEPS = stepCount(6);

/** Where Held starts its second note, for the patterns that have two. */
const HELD_SPLIT: Readonly<Record<Meter, Step>> = {
  '4/4': step(8),
  '3/4': step(8),
  '6/8': step(10),
};

/** The groups of Push, one after the other from the start of the bar. */
const PUSH_GROUPS: Readonly<Record<Meter, readonly StepCount[]>> = {
  '4/4': [SIX_STEPS, SIX_STEPS, FOUR_STEPS],
  '3/4': [SIX_STEPS, SIX_STEPS],
  '6/8': [FOUR_STEPS, FOUR_STEPS, FOUR_STEPS],
};

/** From this step on, Root-5th plays the fifth. */
const FIFTH_FROM: Readonly<Record<Meter, Step>> = {
  '4/4': step(8),
  '3/4': step(8),
  '6/8': step(6),
};

/** Push in 3/4 has only two hits, so its second one, earlier in the bar, takes the fifth. */
const PUSH_WALTZ_FIFTH_FROM = step(6);

/** A note at every `gap` steps of the bar, each lasting until the next. */
function every(gap: StepCount, meter: Meter): readonly Spot[] {
  return Array.from({ length: stepsPerBar(meter) / gap }, (_, n) => ({
    step: step(n * gap),
    length: gap,
  }));
}

function held(pattern: SteadyPattern, meter: Meter): readonly Spot[] {
  const bar = stepsPerBar(meter);

  if (pattern === 'root') return [{ step: step(0), length: bar }];

  const split = HELD_SPLIT[meter];

  return [
    { step: step(0), length: stepCount(split) },
    { step: split, length: stepCount(bar - split) },
  ];
}

function push(meter: Meter): readonly Spot[] {
  let at = 0;

  return PUSH_GROUPS[meter].map((length) => {
    const spot = { step: step(at), length };

    at += length;

    return spot;
  });
}

function spots(pattern: SteadyPattern, rhythm: BassRhythm, meter: Meter): readonly Spot[] {
  switch (rhythm) {
    case 'held':
      return held(pattern, meter);
    case 'beat':
      return every(beatLength(meter), meter);
    case 'eighths':
      return every(TWO_STEPS, meter);
    case 'offbeat':
      return every(TWO_STEPS, meter).filter((spot) => spot.step % beatLength(meter) !== 0);
    case 'push':
      return push(meter);
  }
}

/** When a bar's notes start and which tone each one is. */
export function bassHits(
  pattern: SteadyPattern,
  rhythm: BassRhythm,
  meter: Meter,
): readonly BassHit[] {
  const fifthFrom =
    rhythm === 'push' && meter === '3/4' ? PUSH_WALTZ_FIFTH_FROM : FIFTH_FROM[meter];

  return spots(pattern, rhythm, meter).map((spot, place) => {
    const tones: Record<SteadyPattern, BassTone> = {
      root: 'root',
      'root-fifth': spot.step >= fifthFrom ? 'fifth' : 'root',
      octaves: place % 2 === 0 ? 'root' : 'octave',
    };

    return { ...spot, tone: tones[pattern] };
  });
}
