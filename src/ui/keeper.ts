import type { Keeper } from './loop-shelf.svelte.js';

/** How many random bytes make a loop's identity. */
const ID_BYTES = 16;

const HEX = 16;

export const BROWSER_KEEPER: Keeper = {
  now: () => new Date(),
  // `randomUUID` needs https, `getRandomValues` does not.
  newId: () =>
    Array.from(crypto.getRandomValues(new Uint8Array(ID_BYTES)), (byte) =>
      byte.toString(HEX).padStart(2, '0'),
    ).join(''),
};
