import { describe, expect, it } from 'vitest';

import { recordOf } from '$state/saved';

import { adding, deleting, loadList, loopsIn, puttingBack, renaming } from './index';
import { changed, loop, record, storeWith } from './test-fixtures';

/** A field that a newer version wrote. */
const LATER = { colour: 'blue' };

const names = (records: readonly unknown[]) => loopsIn(records).loops.map(({ name }) => name);

describe('adding', () => {
  it('writes the record of the loop with its identity, name and date', () => {
    const [stored] = changed(storeWith(), adding(loop('a', 2, 'Slow ballad')));

    expect(stored).toEqual({
      ...recordOf(loop('a', 2).content),
      id: 'a',
      name: 'Slow ballad',
      savedAt: '2026-12-02T00:00:00.000Z',
    });
  });

  it('puts the loop first and keeps the others as stored', () => {
    const other = { ...record('a', 1), ...LATER };
    const records = changed(storeWith(other), adding(loop('b', 2)));

    expect(names(records)).toEqual(['b', 'a']);
    expect(records[1]).toEqual(other);
  });

  it('holds changes made one after the other on one store', () => {
    const store = storeWith();

    changed(store, adding(loop('a', 1)));
    changed(store, adding(loop('b', 2)));

    expect(names(loadList(store).records)).toEqual(['b', 'a']);
  });
});

describe('renaming', () => {
  it('keeps the other fields of its record and the other records', () => {
    const mine = { ...record('a', 2), ...LATER };
    const other = { ...record('b', 1), ...LATER };
    const records = changed(storeWith(mine, other), renaming('a', 'New'));

    expect(records).toEqual([{ ...mine, name: 'New' }, other]);
  });

  it('renames every record with the identity', () => {
    const records = changed(storeWith(record('a', 2), record('a', 1)), renaming('a', 'New'));

    expect(records).toMatchObject([{ name: 'New' }, { name: 'New' }]);
  });

  it('passes the records it does not touch through', () => {
    const records = [record('a', 2), record('b', 1), 'rubbish'];
    const after = renaming('a', 'New')(records);

    expect(after[1]).toBe(records[1]);
    expect(after[2]).toBe(records[2]);
  });
});

describe('deleting', () => {
  it('takes every record with the identity out', () => {
    const other = { ...record('b', 2), ...LATER };
    const records = changed(storeWith(record('a', 3), other, record('a', 1)), deleting('a'));

    expect(records).toEqual([other]);
  });
});

describe('puttingBack', () => {
  it('brings a deleted record back to its place, with every field', () => {
    const mine = { ...record('b', 2), ...LATER };
    const all = [{ ...record('c', 3), ...LATER }, mine, record('a', 1)];
    const store = storeWith(...all);

    changed(store, deleting('b'));

    expect(changed(store, puttingBack(mine))).toEqual(all);
  });

  it('puts the oldest at the end, after records it cannot read', () => {
    const records = puttingBack(record('a', 1))([record('b', 2), 'rubbish']);

    expect(records[2]).toEqual(record('a', 1));
  });

  it('goes by the next record that it can read', () => {
    const records = puttingBack(record('b', 2))(['rubbish', record('a', 1)]);

    expect(records).toEqual(['rubbish', record('b', 2), record('a', 1)]);
  });

  it('goes after a record saved at the same time', () => {
    const records = puttingBack(record('b', 2))([record('a', 2), record('c', 1)]);

    expect(names(records)).toEqual(['a', 'b', 'c']);
  });

  it('puts a record with no date after the dated ones', () => {
    const { savedAt, ...undated } = record('b', 2);

    expect(savedAt).toBeDefined();
    expect(puttingBack(undated)([record('a', 1)])[1]).toBe(undated);
  });

  it('does nothing when a readable record has the identity', () => {
    const records = [record('a', 2)];

    expect(puttingBack(record('a', 1))(records)).toBe(records);
  });
});

describe('records that cannot be read and share an identity', () => {
  const damaged = { ...record('a', 3), scale: 'locrian' };
  const newer = { ...record('a', 2), version: 2 };
  const readable = record('a', 1);
  const records = [damaged, newer, readable];

  const untouched = (after: readonly unknown[]) => {
    expect(after[0]).toBe(damaged);
    expect(after[1]).toBe(newer);
  };

  it('are not renamed', () => {
    const after = renaming('a', 'New')(records);

    untouched(after);
    expect(after[2]).toEqual({ ...readable, name: 'New' });
  });

  it('are not deleted', () => {
    const after = deleting('a')(records);

    untouched(after);
    expect(after).toHaveLength(2);
  });

  it('do not stop the loop being put back', () => {
    const after = puttingBack(readable)(deleting('a')(records));

    untouched(after);
    expect(after[2]).toBe(readable);
    expect(after).toHaveLength(3);
  });
});
