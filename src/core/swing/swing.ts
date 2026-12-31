/** Swing: the second sixteenth of each pair starts late (ADR 0039). */
import { position } from '$core/time';
import type { Position } from '$core/time';

/** Where the second sixteenth of a pair starts, in percent of the pair; 50 is off. */
export const NO_SWING = 50;

export const SLIGHT_SWING = 54;

export const LIGHT_SWING = 58;

export const FULL_SWING = 62;

export const HEAVY_SWING = 66;

export const SWINGS = [NO_SWING, SLIGHT_SWING, LIGHT_SWING, FULL_SWING, HEAVY_SWING] as const;

export type Swing = (typeof SWINGS)[number];

/** A pair of sixteenths fills an eighth note: two steps, in every time signature. */
const PAIR_STEPS = 2;

const PERCENT = 100;

/**
 * Where a place sounds with the swing. The pair's own start stays, the second sixteenth moves,
 * and the places between are stretched evenly to each side of it.
 */
export function swung(at: Position, swing: Swing): Position {
  if (swing === NO_SWING) return at;

  const pair = Math.floor(at / PAIR_STEPS) * PAIR_STEPS;
  const within = at - pair;
  const middle = (PAIR_STEPS * swing) / PERCENT;

  // Counted from the nearer end of the pair, so that a place on an eighth stays exact.
  return position(
    within < 1
      ? pair + within * middle
      : pair + PAIR_STEPS - (PAIR_STEPS - within) * (PAIR_STEPS - middle),
  );
}
