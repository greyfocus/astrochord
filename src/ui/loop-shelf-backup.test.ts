import { describe, expect, test } from 'vitest';
import { level } from '$core/sound';
import { loadList, LOOPS_KEY, loopsIn, readBackup } from '$state/loops';

import { memoryStore } from './app-fixtures';
import {
  backupOf,
  DAMAGED,
  found,
  full,
  holding,
  listText,
  NO_ROOM,
  shelfOn,
} from './loop-shelf-fixtures';
import { deletedLine, savedAs, unreadableLine } from './loops-copy';

describe('backup', () => {
  test('gives nothing for an empty list', () => {
    expect(shelfOn().shelf.backup()).toBeNull();
  });

  test('holds the readable loops and says how many', () => {
    const { shelf, store, actions } = shelfOn();

    shelf.save();
    expect(shelf.backup()?.done).toBe('Backed up 1 loop.');

    actions.changeLevel('arp', level(5));
    shelf.save();
    expect(shelf.backup()?.done).toBe('Backed up 2 loops.');

    const records = loadList(store).records;

    store?.setItem(LOOPS_KEY, listText([...records, records[0], { id: 'x' }]));

    const backup = found(shelf.backup());
    const read = readBackup(backup.text);

    expect(shelf.unreadable).toBe(1);
    expect(backup.done).toBe(
      "Backed up 2 loops. 1 can't be read by this version and is not in the file.",
    );
    expect(read.status === 'read' && loopsIn(read.records).unreadable).toBe(0);

    store?.setItem(LOOPS_KEY, listText([...records, { id: 'x' }, { id: 'y' }]));
    expect(shelf.backup()?.done).toBe(
      "Backed up 2 loops. 2 can't be read by this version and are not in the file.",
    );
  });

  test.each([
    ['2026-12-31T23:30:00.000Z', [2027, 0, 1], '2027-01-01'],
    ['2027-01-01T00:30:00.000Z', [2026, 11, 31], '2026-12-31'],
  ] as const)('names the file of %s after the local day', (utc, [year, month, day], local) => {
    class Local extends Date {
      override getFullYear = () => year;
      override getMonth = () => month;
      override getDate = () => day;
    }

    const { shelf } = shelfOn(memoryStore(), { now: () => new Local(utc), newId: () => 'a' });

    shelf.save();

    expect(shelf.backup()?.name).toBe(`astrochord-loops-${local}.json`);
  });
});

describe('restoring', () => {
  test('adds what is not here and says how many', () => {
    const { shelf } = shelfOn();

    shelf.restore(backupOf(90));
    expect(shelf.notice).toBe('Added 1 loop.');

    shelf.restore(backupOf(90, 100, 110));
    expect(shelf.notice).toBe('Added 2 loops. 1 was here already.');

    shelf.restore(backupOf(90, 100));
    expect(shelf.notice).toBe('Added 0 loops. 2 were here already.');
    expect(shelf.loops).toHaveLength(3);
  });

  test('says only how many were added for a file with no loops', () => {
    const { shelf } = shelfOn();

    shelf.restore(listText([]));

    expect(shelf.notice).toBe('Added 0 loops.');
  });

  test('keeps the Undo of a delete when it adds nothing', () => {
    const { shelf } = shelfOn();

    shelf.restore(backupOf(90, 100));
    shelf.delete('id-2');
    shelf.restore(backupOf(90));

    expect(shelf.notice).toBe('Added 0 loops. 1 was here already.');
    expect(shelf.deleted).toBe('Loop 2');
  });

  test('counts what it could not read', () => {
    const { shelf } = shelfOn();

    shelf.restore(listText([{ id: 'x' }]));

    expect(shelf.notice).toBe("Added 0 loops. 1 couldn't be read.");
  });

  test.each([
    ['nonsense', 'That file has no Astrochord loops.'],
    [listText([], 2), 'That file is from a newer Astrochord. Reload the page and try again.'],
  ])('refuses %s', (text, message) => {
    const { shelf } = shelfOn();
    const id = found(shelf.save());

    shelf.delete(id);
    shelf.restore(text);

    expect(shelf.notice).toBe(message);
    expect(shelf.deleted).toBe('Loop');
  });

  test('says so when there is no room', () => {
    const { shelf } = shelfOn(full(memoryStore()));

    shelf.restore(backupOf(90));

    expect(shelf.notice).toBe(NO_ROOM);
    expect(shelf.loops).toEqual([]);
  });

  test('says the damaged list was set aside, before the counts', () => {
    const { shelf } = shelfOn(holding('no list'));

    shelf.restore(backupOf(90));

    expect(shelf.notice).toBe(`${DAMAGED} Added 1 loop.`);
  });
});

test('the lines the card says, with a name and a count', () => {
  expect(savedAs('Slow ballad')).toBe('Saved as "Slow ballad".');
  expect(deletedLine('Loop 2')).toBe('Deleted "Loop 2".');
  expect(unreadableLine(1)).toBe("1 loop can't be read by this version.");
  expect(unreadableLine(2)).toBe("2 loops can't be read by this version.");
});
