import type { Meter } from '$core/time';

import { CHORD_SEED, inventHits } from './invent';
import { PATTERN_TABLE } from './table';
import type { Hit } from './types';

/** The rhythms in the groups the menu shows them in. */
export const PATTERN_GROUPS = {
  held: ['block', 'tied', 'ballad'],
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
    'invent',
  ],
} as const;

export type PatternGroup = keyof typeof PATTERN_GROUPS;

export type PatternId = (typeof PATTERN_GROUPS)[PatternGroup][number];

/** A rhythm with its hits written in the table; Invent makes its own. */
export type WrittenPatternId = Exclude<PatternId, 'invent'>;

const INVENT_NAME = 'Invent';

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
  return id === 'invent' ? INVENT_NAME : PATTERN_TABLE[id].name;
}

/** The pattern with this id in this meter; only Invent's depends on the seed. */
export function pattern(id: PatternId, meter: Meter, seed: number = CHORD_SEED): Pattern {
  const hits = id === 'invent' ? inventHits(seed, meter) : PATTERN_TABLE[id].hits[meter];

  return { id, name: patternName(id), meter, hits };
}
