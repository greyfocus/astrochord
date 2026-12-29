import { describe, expect, it, vi } from 'vitest';

import type { KeyValueStore } from '$state/saved';

import { adding, changeList, loadList, LOOPS_KEY } from './index';
import { loop, memoryStore, NOW, record, storeWith } from './test-fixtures';

const ADD = adding(loop('new', 9));
const LATER_NOW = new Date('2026-12-30T08:00:00.000Z');
const DAMAGED = '{"kind":';

function full(): never {
  throw new DOMException('full', 'QuotaExceededError');
}

/** A store whose writes to the keys that start so fail. */
function failingAt(start: string, store = memoryStore()) {
  const write = store.setItem.bind(store);

  store.setItem = (key, value) => {
    if (key.startsWith(start)) full();

    write(key, value);
  };

  return store;
}

describe('changeList', () => {
  it('has no room without a store', () => {
    expect(changeList(null, ADD, NOW)).toBe('no-room');
  });

  it('has no room when reading throws, and writes nothing', () => {
    const setItem = vi.fn();
    const store: KeyValueStore = { getItem: full, setItem };

    expect(changeList(store, ADD, NOW)).toBe('no-room');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('leaves the list as it was when the quota is used up', () => {
    const store = storeWith(record('a', 1));
    const before = new Map(store.items);

    failingAt('', store);

    expect(changeList(store, ADD, NOW)).toBe('no-room');
    expect(store.items).toEqual(before);
  });

  it('never writes over a newer list', () => {
    const store = memoryStore();
    const text = JSON.stringify({ kind: 'astrochord-loops', version: 2, loops: [] });

    store.setItem(LOOPS_KEY, text);

    expect(changeList(store, ADD, NOW)).toBe('newer');
    expect([...store.items]).toEqual([[LOOPS_KEY, text]]);
  });

  it('sets a damaged list aside as it is and starts a new one', () => {
    const store = memoryStore();

    store.setItem(LOOPS_KEY, DAMAGED);

    expect(changeList(store, ADD, NOW)).toBe('done');
    expect(store.getItem('astrochord-loops-damaged-2026-12-29T12:00:00.000Z')).toBe(DAMAGED);
    expect(loadList(store).records).toHaveLength(1);
  });

  it('sets a second damaged list aside beside the first', () => {
    const store = memoryStore();

    store.setItem(LOOPS_KEY, DAMAGED);
    changeList(store, ADD, NOW);
    store.setItem(LOOPS_KEY, 'again');
    changeList(store, ADD, LATER_NOW);

    expect(store.getItem('astrochord-loops-damaged-2026-12-29T12:00:00.000Z')).toBe(DAMAGED);
    expect(store.getItem('astrochord-loops-damaged-2026-12-30T08:00:00.000Z')).toBe('again');
    expect(store.items.size).toBe(3);
  });

  it('leaves no copy behind when the new list cannot be written, however often', () => {
    const store = memoryStore();

    store.setItem(LOOPS_KEY, DAMAGED);

    const write = store.setItem.bind(store);

    store.setItem = (key, value) => {
      if (key === LOOPS_KEY) full();

      write(key, value);
    };

    for (const now of [NOW, LATER_NOW]) {
      expect(changeList(store, ADD, now)).toBe('no-room');
      expect([...store.items]).toEqual([[LOOPS_KEY, DAMAGED]]);
    }
  });

  it('keeps a damaged list that cannot be set aside', () => {
    const store = memoryStore();

    store.setItem(LOOPS_KEY, DAMAGED);
    failingAt('astrochord-loops-damaged', store);

    expect(changeList(store, ADD, NOW)).toBe('no-room');
    expect([...store.items]).toEqual([[LOOPS_KEY, DAMAGED]]);
  });
});
