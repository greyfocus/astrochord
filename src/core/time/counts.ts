import { beatLength, stepCount, stepsPerBar } from './time';
import type { Meter, Step, StepCount } from './time';

/** Steps in a count: how DAWs number a bar, by the note value the signature names. */
const COUNT_LENGTH_BY_METER: Record<Meter, StepCount> = {
  '4/4': beatLength('4/4'),
  '3/4': beatLength('3/4'),
  '6/8': stepCount(2),
};

export function countLength(meter: Meter): StepCount {
  return COUNT_LENGTH_BY_METER[meter];
}

/** How many of the `cells` a bar is shown in make up one beat. */
export function cellsPerBeat(cells: StepCount, meter: Meter): StepCount {
  return stepCount((cells * beatLength(meter)) / stepsPerBar(meter));
}

/** How many of the `cells` a bar is shown in make up one count. */
export function cellsPerCount(cells: StepCount, meter: Meter): StepCount {
  return stepCount((cells * countLength(meter)) / stepsPerBar(meter));
}

/** A place as a DAW writes it, `2.1.3`: bar, count and sixteenth, each from 1. */
export interface Count {
  readonly bar: number;
  readonly count: number;
  readonly sixteenth: number;
}

export function countAt(at: Step, meter: Meter): Count {
  const barSteps = stepsPerBar(meter);
  const countSteps = countLength(meter);
  const within = at % barSteps;

  return {
    bar: Math.floor(at / barSteps) + 1,
    count: Math.floor(within / countSteps) + 1,
    sixteenth: (within % countSteps) + 1,
  };
}
