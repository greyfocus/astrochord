import { describe, expect, it } from 'vitest';

import { backupText, deleting, loadList, loopsIn, mergeLists, readBackup, renaming } from './index';
import { changed, record, storeWith } from './test-fixtures';

const LATER = { colour: 'blue' };
const newer = { ...record('n', 4), version: 2 };
const damaged = { ...record('d', 2), scale: 'locrian' };
const ALL = [{ ...record('c', 3), ...LATER }, record('b', 2), record('a', 1)];

/** The records of a backup of these. */
function inFile(records: readonly unknown[]): readonly unknown[] {
  const reading = readBackup(backupText(records));

  if (reading.status !== 'read') throw new Error(`not read: ${reading.status}`);

  return reading.records;
}

const ids = (records: readonly unknown[]) => loopsIn(records).loops.map(({ id }) => id);

describe('backupText', () => {
  it('is indented JSON of the list', () => {
    const text = backupText(ALL);

    expect(text).toContain('\n  "kind": "astrochord-loops",\n  "version": 1,\n  "loops": [');
    expect(JSON.parse(text)).toEqual({ kind: 'astrochord-loops', version: 1, loops: ALL });
  });

  it('leaves out what cannot be read, which the list still counts', () => {
    const records = [newer, record('a', 1), damaged, 'rubbish'];

    expect(inFile(records)).toEqual([record('a', 1)]);
    expect(loopsIn(records).unreadable).toBe(3);
  });
});

describe('readBackup', () => {
  it.each([
    ['text that is no JSON', 'hello'],
    ['another kind of file', '{"kind":"other","version":1,"loops":[]}'],
    ['loops that are no list', '{"kind":"astrochord-loops","version":1,"loops":3}'],
  ])('says %s has no loops', (_, text) => {
    expect(readBackup(text)).toEqual({ status: 'not-loops' });
  });

  it('calls a file of a higher version newer', () => {
    expect(readBackup('{"kind":"astrochord-loops","version":2,"loops":[]}')).toEqual({
      status: 'newer',
    });
  });
});

describe('mergeLists', () => {
  it('gives back equal records in equal order', () => {
    expect(mergeLists([], inFile(ALL))).toEqual({
      records: ALL,
      added: 3,
      here: 0,
      unreadable: 0,
    });
  });

  it('adds nothing the second time', () => {
    const once = mergeLists([], inFile(ALL));

    expect(mergeLists(once.records, inFile(ALL))).toEqual({
      records: ALL,
      added: 0,
      here: 3,
      unreadable: 0,
    });
  });

  it('leaves a renamed loop and brings a deleted one back', () => {
    const file = inFile(ALL);
    const store = storeWith(...ALL);

    changed(store, renaming('c', 'New'));
    changed(store, deleting('b'));

    const merged = mergeLists(loadList(store).records, file);

    expect(merged).toMatchObject({ added: 1, here: 2, unreadable: 0 });
    expect(ids(merged.records)).toEqual(['c', 'b', 'a']);
    expect(merged.records[0]).toEqual({ ...ALL[0], name: 'New' });
  });

  it('adds each loop in its place by the date it was saved', () => {
    const merged = mergeLists(
      [record('d', 4), record('b', 2)],
      [record('a', 1), record('e', 5), record('c', 3)],
    );

    expect(ids(merged.records)).toEqual(['e', 'd', 'c', 'b', 'a']);
  });

  it('counts a loop of the file that cannot be read and leaves it out', () => {
    const records = [record('a', 1)];
    const merged = mergeLists(records, [newer, damaged, record('b', 2)]);

    expect(merged).toMatchObject({ added: 1, here: 0, unreadable: 2 });
    expect(ids(merged.records)).toEqual(['b', 'a']);
    expect(merged.records).toHaveLength(2);
  });

  it('puts a good copy in the place of a damaged one', () => {
    const merged = mergeLists([record('a', 1), damaged], [record('d', 2)]);

    expect(merged).toEqual({
      records: [record('a', 1), record('d', 2)],
      added: 1,
      here: 0,
      unreadable: 0,
    });
  });

  it('does not replace a newer one', () => {
    const merged = mergeLists([newer], [record('n', 4)]);

    expect(merged).toEqual({ records: [newer], added: 0, here: 1, unreadable: 0 });
  });

  it('leaves a damaged copy beside a readable one', () => {
    const records = [damaged, record('d', 2)];

    expect(mergeLists(records, [record('d', 2)])).toMatchObject({ records, added: 0, here: 1 });
  });

  it('replaces the first of two damaged copies and counts the other', () => {
    const second = { ...record('d', 1), tempo: 300 };
    const merged = mergeLists([damaged, second], [record('d', 2)]);

    expect(merged).toMatchObject({ added: 1, here: 0 });
    expect(merged.records).toEqual([record('d', 2), second]);
    expect(loopsIn(merged.records)).toMatchObject({ loops: [{ id: 'd' }], unreadable: 1 });
  });

  it('adds once what a list with one identity twice backed up', () => {
    const merged = mergeLists([], inFile([record('a', 2), record('a', 1)]));

    expect(merged).toMatchObject({ added: 1, here: 1, unreadable: 0 });
    expect(merged.records).toEqual([record('a', 2)]);
  });

  it('takes the first of two different copies in a file', () => {
    const merged = mergeLists([], [record('a', 1, 'first'), record('a', 2, 'second')]);

    expect(merged).toMatchObject({ added: 1, here: 1 });
    expect(merged.records).toEqual([record('a', 1, 'first')]);
  });

  it('adds a loop that is in the file twice once', () => {
    const merged = mergeLists([], [record('a', 1), record('a', 1)]);

    expect(merged).toEqual({ records: [record('a', 1)], added: 1, here: 1, unreadable: 0 });
  });
});
