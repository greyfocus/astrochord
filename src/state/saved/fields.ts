import { isSeed } from '$core/random';
import { soundId } from '$core/sound';
import type { SoundId } from '$core/sound';

export type Fields = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function oneOf<T extends string | number>(
  options: readonly T[],
  value: unknown,
  fallback: T,
): T {
  return options.find((option) => option === value) ?? fallback;
}

/** A sound id of the right shape is kept; the page checks it against the catalogue. */
export function parseSound(value: unknown): SoundId | null {
  if (typeof value !== 'string') return null;

  try {
    return soundId(value);
  } catch {
    return null;
  }
}

export function parseSeed(value: unknown, fallback: number): number {
  return isSeed(value) ? value : fallback;
}
