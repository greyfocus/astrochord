/** Strum: how the notes a chord strikes together may start one just after another (ADR 0029). */
import { comparePlaces, duration } from '$core/time';
import type { Duration } from '$core/time';

import type { PatternId } from './patterns';

export const STRUMS = ['off', 'fast', 'slow'] as const;

export type Strum = (typeof STRUMS)[number];

export type StrumPace = Exclude<Strum, 'off'>;

export const DEFAULT_STRUM: Strum = 'off';

/** From one note's start to the next's: a 1/128 note for Fast, a 1/32 note for Slow. */
export const STRUM_GAPS: Readonly<Record<StrumPace, Duration>> = {
  fast: duration(0.125),
  slow: duration(0.5),
};

/** The rhythms that never start two notes together. */
const ONE_AT_A_TIME: ReadonlySet<PatternId> = new Set(['broken', 'build-up', 'cascade']);

/** The pace a strike takes: Slow becomes Fast when its last note would start after the middle of its shortest. */
export function strikePace(pace: StrumPace, notes: number, shortest: Duration): StrumPace {
  const lastStart = duration((notes - 1) * STRUM_GAPS.slow);
  const middle = duration(shortest / 2);

  return pace === 'slow' && comparePlaces(lastStart, middle) <= 0 ? 'slow' : 'fast';
}

/** False for Broken chord, Build-up and Cascade, which never start two notes together. */
export function canStrum(id: PatternId): boolean {
  return !ONE_AT_A_TIME.has(id);
}
