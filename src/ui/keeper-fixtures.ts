import type { Keeper } from './loop-shelf.svelte.js';

const MINUTE = 60_000;

/** A clock that moves on a minute at each call, and counted identities. */
export function counting(start = '2026-12-29T12:00:00.000Z'): Keeper {
  let time = Date.parse(start);
  let count = 0;

  return {
    now: () => new Date((time += MINUTE)),
    newId: () => `id-${String((count += 1))}`,
  };
}
