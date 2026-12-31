/** Swing: the second sixteenth of each pair starts late (ADR 0039). */
import { STEPS_PER_EIGHTH, cellOf, comparePlaces, position } from '$core/time';
import type { Position, StepCount } from '$core/time';

/** Where the second sixteenth of a pair starts, in percent of the pair; 50 is off. */
export const NO_SWING = 50;

export const SLIGHT_SWING = 54;

export const LIGHT_SWING = 58;

export const FULL_SWING = 62;

export const HEAVY_SWING = 66;

export const SWINGS = [NO_SWING, SLIGHT_SWING, LIGHT_SWING, FULL_SWING, HEAVY_SWING] as const;

export type Swing = (typeof SWINGS)[number];

const PERCENT = 100;

/**
 * Where a place sounds with the swing. The pair's own start stays, the second sixteenth moves,
 * and the places between are stretched evenly to each side of it.
 */
export function swung(at: Position, swing: Swing): Position {
  if (swing === NO_SWING) return at;

  const pair = Math.floor(at / STEPS_PER_EIGHTH) * STEPS_PER_EIGHTH;
  const within = at - pair;
  const middle = (STEPS_PER_EIGHTH * swing) / PERCENT;

  // Counted from the nearer end of the pair, so that a place on an eighth stays exact.
  return position(
    within < 1
      ? pair + within * middle
      : pair + STEPS_PER_EIGHTH - (STEPS_PER_EIGHTH - within) * (STEPS_PER_EIGHTH - middle),
  );
}

/**
 * The cell of the loop that sounds at a place, when a bar of `size` steps has `cells`: a cell
 * starts where a note on it sounds. No swing is as much as a cell late.
 */
export function swungCellOf(at: Position, size: StepCount, cells: StepCount, swing: Swing): number {
  const cell = cellOf(at, size, cells);
  const start = swung(position((cell * size) / cells), swing);

  return comparePlaces(at, start) < 0 ? cell - 1 : cell;
}
