/** A source of numbers from 0 (included) to 1 (excluded). */
export type Random = () => number;

const MULBERRY_INCREMENT = 0x6d2b79f5;
const MULBERRY_FIRST_SHIFT = 15;
const MULBERRY_SECOND_SHIFT = 7;
const MULBERRY_LAST_SHIFT = 14;
const MULBERRY_SECOND_MASK = 61;

/** The number of seeds: the integers from 0 to 2³² − 1. */
export const SEED_LIMIT = 4294967296;

/** Whether the value is a seed: an integer from 0 to 2³² − 1. */
export function isSeed(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < SEED_LIMIT;
}

/**
 * A seed drawn at random. The largest one is never drawn, which lets a caller skip one seed by
 * counting the draws above it one higher.
 */
export function randomSeed(random: Random): number {
  return Math.floor(random() * (SEED_LIMIT - 1));
}

/** Mulberry32: the same seed always gives the same numbers. */
export function seededRandom(seed: number): Random {
  if (!Number.isInteger(seed)) {
    throw new RangeError(`Not a seed (integer): ${String(seed)}`);
  }

  let state = seed >>> 0;

  return () => {
    state = (state + MULBERRY_INCREMENT) >>> 0;
    let t = state;

    t = Math.imul(t ^ (t >>> MULBERRY_FIRST_SHIFT), t | 1);
    t ^= t + Math.imul(t ^ (t >>> MULBERRY_SECOND_SHIFT), t | MULBERRY_SECOND_MASK);

    return ((t ^ (t >>> MULBERRY_LAST_SHIFT)) >>> 0) / SEED_LIMIT;
  };
}

/** One of the items, each equally likely. */
export function pick<T>(random: Random, items: readonly T[]): T {
  return weightedPick(random, items, () => 1);
}

/** One of the items, drawn with a chance proportional to its weight. */
export function weightedPick<T>(
  random: Random,
  items: readonly T[],
  weight: (item: T) => number,
): T {
  const weights = items.map(weight);

  if (weights.some((w) => !Number.isFinite(w) || w < 0)) {
    throw new RangeError('A weight is not a finite number of 0 or more');
  }

  const total = weights.reduce((sum, w) => sum + w, 0);

  if (total <= 0) {
    throw new RangeError('Nothing to pick from');
  }

  let remaining = random() * total;

  for (const [i, w] of weights.entries()) {
    remaining -= w;

    if (remaining < 0) return items[i] as T;
  }

  return items[weights.reduce((last, w, i) => (w > 0 ? i : last), -1)] as T;
}
