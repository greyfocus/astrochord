import type { Brand } from '$core/brand';

/** How loud a part is against the others, in percent of full. */
export type Level = Brand<number, 'Level'>;

/** A level is a multiple of this, so that a saved one always has a place on the slider. */
export const LEVEL_STEP = 5;

const MOST = 100;

export function isLevel(value: unknown): value is Level {
  return typeof value === 'number' && value >= 0 && value <= MOST && value % LEVEL_STEP === 0;
}

export function level(n: number): Level {
  if (!isLevel(n)) throw new RangeError(`Not a level: ${String(n)}`);

  return n;
}

export const SILENT_LEVEL = level(0);
export const FULL_LEVEL = level(MOST);
