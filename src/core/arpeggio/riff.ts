import { pick, weightedPick } from '$core/random';
import type { Random } from '$core/random';

import { bounce } from './orders';

/** Positions on an unbounded line, the first 0; they reflect off the lowest and highest tone. */
export type Riff = readonly number[];

/** The riff lengths, in notes. */
const SHORT_RIFF = 4;
const MIDDLE_RIFF = 6;
const LONG_RIFF = 8;

const RIFF_LENGTHS: readonly number[] = [SHORT_RIFF, MIDDLE_RIFF, LONG_RIFF];

/** The moves between the notes of the longest riff; shorter riffs use the first ones. */
const MOVE_COUNT = LONG_RIFF - 1;

/** How far a riff may step, and how likely: small steps are more likely than leaps. */
const MOVES = [
  { move: -2, weight: 1 },
  { move: -1, weight: 3 },
  { move: 0, weight: 1 },
  { move: 1, weight: 3 },
  { move: 2, weight: 1 },
];

/** The lengths that divide the bar's notes so the riff fits, or all of them when none does. */
function fittingLengths(notesPerBar: number): readonly number[] {
  const fitting = RIFF_LENGTHS.filter((length) => notesPerBar % length === 0);

  return fitting.length > 0 ? fitting : RIFF_LENGTHS;
}

/** One move of a riff. */
export function drawMove(random: Random): number {
  return weightedPick(random, MOVES, (m) => m.weight).move;
}

/**
 * A riff drawn from the generator: the moves first, then the length, so the moves depend on
 * the seed alone and the riffs of one seed are prefixes of each other.
 */
export function inventRiff(random: Random, notesPerBar: number): Riff {
  const moves = Array.from({ length: MOVE_COUNT }, () => drawMove(random));
  const length = pick(random, fittingLengths(notesPerBar));
  const positions = [0];
  let at = 0;

  for (const move of moves.slice(0, length - 1)) {
    at += move;
    positions.push(at);
  }

  return positions;
}

/** The tone a note plays: the riff repeats and its positions fold back inside the tones. */
export function riffTone(riff: Riff, count: number, note: number): number {
  return bounce(riff[note % riff.length] ?? 0, count);
}
