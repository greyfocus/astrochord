import { describe, expect, test } from 'vitest';
import { level } from '$core/sound';
import { loadList, LOOPS_KEY } from '$state/loops';
import type { KeyValueStore } from '$state/saved';

import { memoryStore } from './app-fixtures';
import type { LoopShelf } from './loop-shelf.svelte.js';
import { backupOf, found, full, listText, names, NO_ROOM, shelfOn } from './loop-shelf-fixtures';

describe('renaming', () => {
  test('trims the name, and refuses an empty one', () => {
    const { shelf } = shelfOn();
    const id = found(shelf.save());

    expect(shelf.rename(id, '  Slow ballad ')).toBe(true);
    expect(shelf.rename(id, '  ')).toBe(false);
    expect(names(shelf)).toEqual(['Slow ballad']);
    expect(shelf.name).toBe('Slow ballad');
  });

  test('does nothing for a loop that another tab has deleted, and keeps the Undo', () => {
    const store = memoryStore();
    const { shelf, actions } = shelfOn(store);
    const first = found(shelf.save());

    actions.changeLevel('arp', level(5));
    const second = found(shelf.save());

    shelf.delete(first);
    shelfOn(store).shelf.delete(second);
    const stored = store.getItem(LOOPS_KEY);

    expect(shelf.rename(second, 'New')).toBe(false);
    expect(shelf.deleted).toBe('Loop');
    expect(names(shelf)).toEqual([]);
    expect(store.getItem(LOOPS_KEY)).toBe(stored);
  });

  test('says so when storage is full', () => {
    const store = memoryStore();
    const { shelf } = shelfOn(store);
    const id = found(shelf.save());
    const later = shelfOn(full(store)).shelf;

    expect(later.rename(id, 'New')).toBe(false);
    expect(later.notice).toBe(NO_ROOM);
    expect(names(later)).toEqual(['Loop']);
  });
});

describe('deleting', () => {
  test('takes the loop out, and Undo puts it back in its place', () => {
    const { shelf, actions } = shelfOn();
    const first = found(shelf.save());

    actions.changeLevel('arp', level(5));
    shelf.save();

    expect(shelf.delete(first)).toBe(true);
    expect(shelf.deleted).toBe('Loop');
    expect(names(shelf)).toEqual(['Loop 2']);

    expect(shelf.putBack()).toBe(first);
    expect(names(shelf)).toEqual(['Loop 2', 'Loop']);
    expect(shelf.deleted).toBeNull();
    expect(shelf.putBack()).toBeNull();
  });

  test('brings back only the last of two deleted', () => {
    const { shelf, actions } = shelfOn();
    const first = found(shelf.save());

    actions.changeLevel('arp', level(5));
    const second = found(shelf.save());

    shelf.delete(first);
    shelf.delete(second);

    expect(shelf.deleted).toBe('Loop 2');
    expect(shelf.putBack()).toBe(second);
    expect(names(shelf)).toEqual(['Loop 2']);
  });

  test('brings back the record that was shown, with what this version does not know', () => {
    const store = memoryStore();
    const { shelf } = shelfOn(store);
    const id = found(shelf.save());
    const [kept] = loadList(store).records as [object];
    const damaged = { ...kept, tempo: 'fast' };

    store.setItem(LOOPS_KEY, listText([damaged, { ...kept, mood: 'calm' }]));
    shelf.delete(id);
    shelf.putBack();

    expect(loadList(store).records).toContainEqual({ ...kept, mood: 'calm' });
  });

  test('does nothing for a loop that another tab has deleted', () => {
    const { shelf } = shelfOn();

    expect(shelf.delete('gone')).toBe(false);
    expect(shelf.deleted).toBeNull();
  });

  test('keeps the Undo when putting back fails', () => {
    const store = memoryStore();
    let room = true;
    const flaky: KeyValueStore = {
      getItem: (key) => store.getItem(key),
      setItem: (key, value) => {
        if (!room) throw new Error('full');

        store.setItem(key, value);
      },
    };
    const { shelf } = shelfOn(flaky);
    const id = found(shelf.save());

    room = false;
    expect(shelf.delete(id)).toBe(false);
    expect(shelf.deleted).toBeNull();
    room = true;
    shelf.delete(id);
    room = false;

    expect(shelf.putBack()).toBeNull();
    expect(shelf.notice).toBe(NO_ROOM);
    expect(shelf.deleted).toBe('Loop');
  });

  test.each([
    [
      'another save',
      (s: ReturnType<typeof shelfOn>) => {
        s.actions.changeLevel('bass', level(5));
        s.shelf.save();
      },
    ],
    [
      'a rename',
      (s: ReturnType<typeof shelfOn>) => s.shelf.rename(found(s.shelf.loops[0]).id, 'X'),
    ],
    [
      'a restore that adds a loop',
      (s: ReturnType<typeof shelfOn>) => {
        s.shelf.restore(backupOf(90));
      },
    ],
    [
      'closing',
      (s: ReturnType<typeof shelfOn>) => {
        s.shelf.leave();
      },
    ],
  ])('can no longer be undone after %s', (_case, change) => {
    const page = shelfOn();
    const first = found(page.shelf.save());

    page.actions.changeLevel('arp', level(5));
    page.shelf.save();
    page.shelf.delete(first);
    change(page);

    expect(page.shelf.deleted).toBeNull();
  });
});

test('opens a loop on show that another tab has deleted', () => {
  const store = memoryStore();
  const { shelf, studio, actions, reveal } = shelfOn(store);
  const id = found(shelf.save());

  shelfOn(store).shelf.delete(id);
  actions.clear();
  shelf.open(id);

  expect(studio.progression).toHaveLength(2);
  expect(reveal.loaded?.text).toBe('Opened "Loop".');
});

describe('a list that a newer version has since written', () => {
  test.each([
    ['save', (shelf: LoopShelf) => shelf.save()],
    ['rename', (shelf: LoopShelf) => shelf.rename('id-1', 'New')],
    ['delete', (shelf: LoopShelf) => shelf.delete('id-1')],
    ['the Undo', (shelf: LoopShelf) => shelf.putBack()],
    [
      'a restore',
      (shelf: LoopShelf) => {
        shelf.restore(listText([]));
      },
    ],
  ])('takes the old notice away on %s', (_case, change) => {
    const store = memoryStore();
    const { shelf, actions } = shelfOn(store);
    const id = found(shelf.save());

    actions.changeLevel('arp', level(5));
    shelf.save();
    shelf.delete(id);
    shelf.say('An old line.');
    store.setItem(LOOPS_KEY, listText([], 2));
    change(shelf);

    expect(shelf.notice).toBeNull();
    expect(store.getItem(LOOPS_KEY)).toBe(listText([], 2));
  });
});
