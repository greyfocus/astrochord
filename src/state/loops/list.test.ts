import { describe, expect, it, vi } from 'vitest';

import type { KeyValueStore } from '$state/saved';

import { loadList, LOOPS_KEY, loopsIn, recordIn } from './index';
import { loop, memoryStore, record, storeWith } from './test-fixtures';

/** A store holding this text as the list. */
function holding(text: string) {
  const store = memoryStore();

  store.setItem(LOOPS_KEY, text);

  return store;
}

const LIST = { kind: 'astrochord-loops', version: 1, loops: [] };
const EMPTY = { status: 'ready', records: [] };

describe('loadList', () => {
  it('has its own place in the storage', () => {
    expect(LOOPS_KEY).toBe('astrochord-loops');
  });

  it('gives the records as they are stored', () => {
    const records = [record('a', 2), 'rubbish', { id: 'b', version: 2 }];

    expect(loadList(storeWith(...records))).toEqual({ status: 'ready', records });
  });

  it('is ready and empty when nothing is stored', () => {
    expect(loadList(memoryStore())).toEqual(EMPTY);
    expect(loadList(null)).toEqual(EMPTY);
  });

  it('is ready and empty when the store throws', () => {
    const store: KeyValueStore = {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError');
      },
      setItem: vi.fn(),
    };

    expect(loadList(store)).toEqual(EMPTY);
  });

  it('calls a higher version newer, whatever it holds', () => {
    const text = JSON.stringify({ ...LIST, version: 2, loops: {} });

    expect(loadList(holding(text))).toEqual({ status: 'newer', records: [] });
  });

  it.each([
    ['bad JSON', '{"kind":'],
    ['null', 'null'],
    ['a list', '[]'],
    ['another kind', JSON.stringify({ ...LIST, kind: 'recipes' })],
    ['no version', JSON.stringify({ kind: 'astrochord-loops', loops: [] })],
    ['an old version', JSON.stringify({ ...LIST, version: 0 })],
    ['loops that are no array', JSON.stringify({ ...LIST, loops: { length: 0 } })],
  ])('calls %s damaged and writes nothing', (_, text) => {
    const store = holding(text);
    const setItem = vi.spyOn(store, 'setItem');

    expect(loadList(store)).toEqual({ status: 'damaged', records: [] });
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe('loopsIn', () => {
  it('gives each loop with its identity, name, date and content', () => {
    expect(loopsIn([record('a', 2, 'Slow ballad')])).toStrictEqual({
      loops: [loop('a', 2, 'Slow ballad')],
      unreadable: 0,
    });
  });

  it('shows an identity once', () => {
    const { loops, unreadable } = loopsIn([
      record('a', 3, 'first'),
      record('b', 2),
      record('a', 1, 'second'),
    ]);

    expect(loops.map(({ name }) => name)).toEqual(['first', 'b']);
    expect(unreadable).toBe(0);
  });

  it('gives the plain name and the oldest date to a record without them', () => {
    const { name, savedAt, ...bare } = record('a', 2);
    const [read] = loopsIn([bare]).loops;

    expect([name, savedAt]).not.toContain(undefined);
    expect(read?.name).toBe('Loop');
    expect(Date.parse(read?.savedAt ?? '')).toBe(new Date(-8_640_000_000_000_000).getTime());
  });

  it('shows a long name as it is', () => {
    const name = 'n'.repeat(90);

    expect(loopsIn([record('a', 2, name)]).loops[0]?.name).toBe(name);
  });

  const good = record('a', 2);

  it.each([
    ['is not a record', 'loop'],
    ['has no identity', { ...good, id: undefined }],
    ['has an empty identity', { ...good, id: '' }],
    ['has an identity that is a number', { ...good, id: 3 }],
    ['has a blank name', { ...good, name: '  ' }],
    ['has a name that is no string', { ...good, name: 3 }],
    ['has a date that is none', { ...good, savedAt: 'yesterday' }],
    ['has a date that is a number', { ...good, savedAt: 0 }],
    ['has a name for a date', { ...good, savedAt: 'Loop 2' }],
    ['has a digit for a date', { ...good, savedAt: '1' }],
    ['has a day that does not exist', { ...good, savedAt: '2026-02-31T00:00:00.000Z' }],
    ['has no chords', { ...good, progression: [] }],
    ['is from a newer version', { ...good, version: 2 }],
  ])('counts a record that %s', (_, bad) => {
    expect(loopsIn([bad, record('b', 1)])).toMatchObject({
      loops: [{ id: 'b' }],
      unreadable: 1,
    });
  });
});

describe('recordIn', () => {
  it('gives the record that loopsIn shows, past a damaged one before it', () => {
    const damaged = { ...record('a', 3), tempo: 'fast' };
    const shown = record('a', 2, 'Good');

    expect(recordIn([damaged, shown, record('a', 1, 'Copy')], 'a')).toBe(shown);
  });

  it('gives nothing for an identity that no readable record has', () => {
    expect(recordIn([{ ...record('a', 3), tempo: 'fast' }], 'a')).toBeUndefined();
    expect(recordIn([record('a', 2)], 'b')).toBeUndefined();
  });
});
