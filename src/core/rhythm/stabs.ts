/** The rhythms of the group Stabs and pulses: every hit plays the whole voicing. */
import { velocity } from '$core/sound';
import { beatLength, step, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { ALL, accented, at, everyMeter, strikes } from './hits';
import type { Hit, PatternRow } from './types';

const PULSE_ACCENT = velocity(0.8);
const PULSE_SOFT = velocity(0.6);
const PULSE_LENGTH = stepCount(2);

/** Every second step plays the whole voicing; each beat's first step is accented. */
function pulse(meter: Meter): readonly Hit[] {
  const beat = beatLength(meter);
  const count = stepsPerBar(meter) / 2;

  return Array.from({ length: count }, (_, n) => {
    const start = n * 2;

    return {
      step: step(start),
      length: PULSE_LENGTH,
      velocity: start % beat === 0 ? PULSE_ACCENT : PULSE_SOFT,
      voices: ALL,
    };
  });
}

const STAB: Omit<Hit, 'step'> = { length: stepCount(1), velocity: velocity(0.75), voices: ALL };

/** Short stabs of the whole voicing, off the beat. */
const STABS: PatternRow['hits'] = {
  '4/4': at(STAB, [{ step: step(2) }, { step: step(6) }, { step: step(10) }, { step: step(14) }]),
  '3/4': at(STAB, [{ step: step(2) }, { step: step(6) }, { step: step(10) }]),
  '6/8': at(STAB, [{ step: step(2) }, { step: step(4) }, { step: step(8) }, { step: step(10) }]),
};

/** Stabs where the snare usually goes. */
const BACKBEAT: PatternRow['hits'] = {
  '4/4': at(STAB, [{ step: step(4) }, { step: step(12) }]),
  '3/4': at(STAB, [{ step: step(4) }, { step: step(8) }]),
  '6/8': at(STAB, [{ step: step(6) }]),
};

const CHARLESTON: PatternRow['hits'] = {
  '4/4': accented(
    strikes(ALL, [
      { on: 0, steps: 4 },
      { on: 6, steps: 2 },
    ]),
  ),
  '3/4': accented(
    strikes(ALL, [
      { on: 0, steps: 4 },
      { on: 10, steps: 2 },
    ]),
  ),
  '6/8': accented(
    strikes(ALL, [
      { on: 0, steps: 4 },
      { on: 4, steps: 2 },
    ]),
  ),
};

const PUSH_LATER = velocity(0.7);

/** Starts where the bass's Push does, each chord a step short of the next. */
const PUSH: PatternRow['hits'] = {
  '4/4': accented(
    strikes(
      ALL,
      [
        { on: 0, steps: 5 },
        { on: 6, steps: 5 },
        { on: 12, steps: 3 },
      ],
      PUSH_LATER,
    ),
  ),
  '3/4': accented(
    strikes(
      ALL,
      [
        { on: 0, steps: 5 },
        { on: 6, steps: 5 },
      ],
      PUSH_LATER,
    ),
  ),
  '6/8': accented(
    strikes(
      ALL,
      [
        { on: 0, steps: 3 },
        { on: 4, steps: 3 },
        { on: 8, steps: 3 },
      ],
      PUSH_LATER,
    ),
  ),
};

const FUNK_SHORT_BAR = accented(
  strikes(ALL, [
    { on: 0, steps: 1 },
    { on: 3, steps: 1 },
    { on: 7, steps: 2 },
    { on: 10, steps: 1 },
  ]),
);

const FUNK: PatternRow['hits'] = {
  '4/4': accented(FUNK_SHORT_BAR, strikes(ALL, [{ on: 14, steps: 1 }])),
  '3/4': FUNK_SHORT_BAR,
  '6/8': FUNK_SHORT_BAR,
};

export const STAB_ROWS = {
  pulse: { name: 'Pulse', hits: everyMeter(pulse) },
  stabs: { name: 'Offbeat stabs', hits: STABS },
  charleston: { name: 'Charleston', hits: CHARLESTON },
  push: { name: 'Push', hits: PUSH },
  backbeat: { name: 'Backbeat', hits: BACKBEAT },
  funk: { name: 'Funk', hits: FUNK },
} as const satisfies Record<string, PatternRow>;
