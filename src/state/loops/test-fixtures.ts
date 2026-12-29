import { expect } from 'vitest';

import { level } from '$core/sound';
import { DEFAULT_PARTS } from '$state/parts';
import type { KeyValueStore } from '$state/saved';
import { DEFAULT_SETTINGS } from '$state/settings';

import { adding, changeList, loadList, LOOPS_KEY } from './index';
import type { Change, KeptLoop } from './index';

export const NOW = new Date('2026-12-29T12:00:00.000Z');

const DECEMBER = '2026-12';

/** A store in memory, whose contents a test can look at. */
export function memoryStore(): KeyValueStore & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();

  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

/** A loop saved on the given day of December. */
export function loop(id: string, day: number, name = id): KeptLoop {
  return {
    id,
    name,
    savedAt: `${DECEMBER}-${String(day).padStart(2, '0')}T00:00:00.000Z`,
    content: {
      settings: DEFAULT_SETTINGS,
      progression: [{ degree: 1, borrowed: false, seventh: false }],
      parts: { ...DEFAULT_PARTS, levels: { ...DEFAULT_PARTS.levels, arp: level(5) } },
    },
  };
}

/** A loop's record, as the store holds it. */
export function record(id: string, day: number, name = id): Record<string, unknown> {
  const store = memoryStore();

  changeList(store, adding(loop(id, day, name)), NOW);

  return loadList(store).records[0] as Record<string, unknown>;
}

/** A store holding these records. */
export function storeWith(...records: readonly unknown[]) {
  const store = memoryStore();

  store.setItem(
    LOOPS_KEY,
    JSON.stringify({ kind: 'astrochord-loops', version: 1, loops: records }),
  );

  return store;
}

/** Makes the change and reads the list again. */
export function changed(store: KeyValueStore, change: Change): readonly unknown[] {
  expect(changeList(store, change, NOW)).toBe('done');

  return loadList(store).records;
}
