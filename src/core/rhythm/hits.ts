/** How the rows of the rhythm table are written. */
import { velocity } from '$core/sound';
import type { Velocity } from '$core/sound';
import { step, stepCount } from '$core/time';
import type { Meter, Step } from '$core/time';

import type { Hit, HitVoices } from './types';

export const ALL: HitVoices = 'all';
export const BASS: HitVoices = 'bass';
export const UPPER: HitVoices = 'upper';
export const SECOND: HitVoices = { nth: 1 };
export const TOP: HitVoices = { nth: -1 };
export const OUTER: HitVoices = 'outer';

/** The most notes a voicing has: a seventh chord with its root on its own below. */
export const MOST_NOTES = 5;

/** How hard a bar's first strike is, and its later ones, unless a rhythm says otherwise. */
export const FIRST_STRIKE = velocity(0.8);
export const LATER_STRIKE = velocity(0.65);

interface Spot {
  readonly step: Step;
}

/** The template struck at each of these steps. */
export function at(hit: Omit<Hit, 'step'>, spots: readonly Spot[]): readonly Hit[] {
  return spots.map((spot) => ({ ...hit, step: spot.step }));
}

/** A strike as a row writes it: the step it starts on, from 0, and how many steps it lasts. */
export interface Strike {
  readonly on: number;
  readonly steps: number;
}

/** These notes struck at each of these places, each for its own length. */
export function strikes(
  voices: HitVoices,
  spots: readonly Strike[],
  loudness: Velocity = LATER_STRIKE,
): readonly Hit[] {
  return spots.map((spot) => ({
    step: step(spot.on),
    length: stepCount(spot.steps),
    velocity: loudness,
    voices,
  }));
}

export function byStep(...groups: (readonly Hit[])[]): readonly Hit[] {
  return groups.flat().sort((a, b) => a.step - b.step);
}

/** A bar's hits in order, the first of them struck harder. */
export function accented(...groups: (readonly Hit[])[]): readonly Hit[] {
  return byStep(...groups).map((hit, i) => (i === 0 ? { ...hit, velocity: FIRST_STRIKE } : hit));
}

export function everyMeter(
  make: (meter: Meter) => readonly Hit[],
): Readonly<Record<Meter, readonly Hit[]>> {
  return { '4/4': make('4/4'), '3/4': make('3/4'), '6/8': make('6/8') };
}
