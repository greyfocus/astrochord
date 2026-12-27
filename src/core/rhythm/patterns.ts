import type { Meter } from '$core/time';

import { PATTERN_TABLE } from './table';
import type { Hit } from './types';

/** The rhythms in the groups the menu shows them in. */
export const PATTERN_GROUPS = {
  held: ['block', 'ballad'],
  stabs: ['pulse', 'stabs', 'charleston', 'push', 'backbeat', 'funk'],
  broken: [
    'boom-chick',
    'broken',
    'rocking',
    'build-up',
    'outside-in',
    'dotted',
    'anchor',
    'cascade',
    'bounce',
    'run-and-land',
  ],
} as const;

export type PatternGroup = keyof typeof PATTERN_GROUPS;

export type PatternId = (typeof PATTERN_GROUPS)[PatternGroup][number];

/** Every rhythm: the groups in turn, which is the menu's order. */
export const PATTERN_IDS: readonly PatternId[] = Object.values(PATTERN_GROUPS).flat();

export const DEFAULT_PATTERN: PatternId = 'block';

/** A bar's rhythm in one meter. Every hit lies inside one bar of that meter. */
export interface Pattern {
  readonly id: PatternId;
  readonly name: string;
  readonly meter: Meter;
  readonly hits: readonly Hit[];
}

/** The pattern's name, which does not depend on the meter. */
export function patternName(id: PatternId): string {
  return PATTERN_TABLE[id].name;
}

/** The curated pattern with this id, written for this meter. */
export function pattern(id: PatternId, meter: Meter): Pattern {
  const row = PATTERN_TABLE[id];

  return { id, name: patternName(id), meter, hits: row.hits[meter] };
}
