/** The rates a meter offers, and how a bar is divided at each. */
import { STEPS_PER_QUARTER, stepCount, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

import { ARP_RATES } from './types';
import type { ArpRate } from './types';

export const NOTES_PER_QUARTER: Readonly<Record<ArpRate, number>> = {
  '1/4': 1,
  '1/8': 2,
  '1/8T': 3,
  '1/16': 4,
  '1/16T': 6,
  '1/32': 8,
};

const TRIPLET_RATES: ReadonlySet<ArpRate> = new Set(['1/8T', '1/16T']);

/** The straight rates that 6/8, whose beat is divided in three already, plays for the triplets. */
const WITHOUT_TRIPLETS: Partial<Record<ArpRate, ArpRate>> = { '1/8T': '1/8', '1/16T': '1/16' };

/** The rate in effect: a triplet rate plays as its straight one in 6/8. */
export function fittedRate(rate: ArpRate, meter: Meter): ArpRate {
  return meter === '6/8' ? (WITHOUT_TRIPLETS[rate] ?? rate) : rate;
}

/** Whether the arpeggio is in triplets: by the rate it plays, so never in 6/8. */
export function inTriplets(rate: ArpRate, meter: Meter): boolean {
  return TRIPLET_RATES.has(fittedRate(rate, meter));
}

/** The rates a meter offers, in menu order. */
export function arpRates(meter: Meter): readonly ArpRate[] {
  return ARP_RATES.filter((rate) => fittedRate(rate, meter) === rate);
}

/** How many notes a bar has room for at the rate: the slots the arpeggiator may play. */
export function arpSteps(meter: Meter, rate: ArpRate): StepCount {
  const notes = NOTES_PER_QUARTER[fittedRate(rate, meter)];

  return stepCount((stepsPerBar(meter) * notes) / STEPS_PER_QUARTER);
}

/** Cells in a bar of the arpeggio's own views: its slots for triplets and 1/32, else sixteenths. */
export function arpCells(meter: Meter, rate: ArpRate): StepCount {
  const onSixteenths = STEPS_PER_QUARTER % NOTES_PER_QUARTER[fittedRate(rate, meter)] === 0;

  return onSixteenths ? stepsPerBar(meter) : arpSteps(meter, rate);
}
