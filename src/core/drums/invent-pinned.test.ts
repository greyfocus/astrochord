/**
 * Pins the bars that Invent gives, since a saved loop keeps only its seed (ADR 0034): no later
 * change to the draw may give a seed another bar. The hashes are never written anew to make it pass.
 */
import { describe, expect, it } from 'vitest';

import type { Meter } from '$core/time';

import { DRUMS, inventedBar } from '.';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function hash(text: string): string {
  let sum = FNV_OFFSET;

  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), FNV_PRIME);

  return (sum >>> 0).toString(16).padStart(8, '0');
}

/** A bar as text, a line for each drum it strikes. */
function written(seed: number, meter: Meter): string {
  const { cells, rows } = inventedBar(seed, meter);
  const lines = DRUMS.flatMap((drum) => {
    const row = rows[drum];

    return row === undefined ? [] : [`${drum} ${row.map((hit) => hit ?? '.').join(' ')}`];
  });

  return [`${String(seed)} ${String(cells)}`, ...lines].join('\n');
}

describe('the invented bars', () => {
  it.each<[Meter, string]>([
    ['4/4', 'f64e52aa'],
    ['3/4', 'b694ca5c'],
    ['6/8', 'a854dbbc'],
  ])('of the first 200 seeds stay as they are in %s', (meter, pinned) => {
    expect(hash(SEEDS.map((seed) => written(seed, meter)).join('\n'))).toBe(pinned);
  });
});
