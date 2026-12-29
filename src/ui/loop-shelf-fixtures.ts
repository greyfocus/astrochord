import { bpm } from '$core/time';
import { LOOPS_KEY } from '$state/loops';
import type { KeyValueStore } from '$state/saved';

import { C_AND_G, memoryStore } from './app-fixtures';
import { controls, stopped } from './conductor-fixtures';
import { LoopShelf } from './loop-shelf.svelte.js';
import type { Keeper } from './loop-shelf.svelte.js';
import { Reveal } from './reveal.svelte.js';

/** The value, which the test expects to be there. */
export function found<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('nothing there');

  return value;
}

export const NO_ROOM =
  "Couldn't save. This browser has no room for it, or doesn't let pages keep anything.";
export const DAMAGED = "Your loops couldn't be read. Restore them from a backup if you have one.";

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

export function shelfOn(
  store: KeyValueStore | null = memoryStore(),
  keeper = counting(),
  options: Parameters<typeof stopped> = [C_AND_G],
) {
  const page = stopped(...options);
  const reveal = new Reveal();
  const { actions } = controls(page.link, page.studio, page.conductor, reveal);
  const shelf = new LoopShelf(page.studio, store, keeper, actions.takeover);

  return { ...page, actions, reveal, shelf, store };
}

export const listText = (loops: readonly unknown[], version = 1) =>
  JSON.stringify({ kind: 'astrochord-loops', version, loops });

export const holding = (text: string) => {
  const store = memoryStore();

  store.setItem(LOOPS_KEY, text);

  return store;
};

export const full = (store: KeyValueStore): KeyValueStore => ({
  getItem: (key) => store.getItem(key),
  setItem: () => {
    throw new Error('full');
  },
});

export const names = (shelf: LoopShelf) => shelf.loops.map(({ name }) => name);

/** A backup of the given loops, made on a shelf of its own. */
export function backupOf(...tempos: number[]): string {
  const { shelf, actions } = shelfOn(memoryStore(), counting('2026-12-01T00:00:00.000Z'));

  for (const tempo of tempos) {
    actions.changeTempo(bpm(tempo));
    shelf.save();
  }

  return found(shelf.backup()).text;
}
