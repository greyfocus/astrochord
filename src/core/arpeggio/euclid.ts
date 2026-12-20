import type { StepCount } from '$core/time';

import type { ArpHits } from './types';

/** The number of steps that play: every step for `all`, otherwise at most all of them. */
export function fittedHits(hits: ArpHits, steps: StepCount): number {
  return hits === 'all' ? steps : Math.min(hits, steps);
}

/** The rotation that counts, within the steps of a bar. */
export function fittedRotate(rotate: number, steps: StepCount): number {
  return wrap(rotate, steps);
}

/** A non-negative remainder. */
function wrap(value: number, steps: number): number {
  return ((value % steps) + steps) % steps;
}

/**
 * The Euclidean rhythm of `hits` steps spread as evenly as possible over `steps`, starting
 * on step 0 and moved later by `rotate`. Takes fitted values: `hits <= steps`.
 */
export function euclid(hits: number, steps: StepCount, rotate: number): readonly boolean[] {
  return Array.from({ length: steps }, (_, at) => (wrap(at - rotate, steps) * hits) % steps < hits);
}
