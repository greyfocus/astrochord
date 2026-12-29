import { describe, expect, test } from 'vitest';
import { PRESETS } from '$core/presets';
import { level, soundId } from '$core/sound';
import { bpm } from '$core/time';
import { changeList, loadList, LOOPS_KEY, renaming } from '$state/loops';
import { DEFAULT_PARTS } from '$state/parts';

import { C_AND_G, memoryStore, minorRiff } from './app-fixtures';
import { BROWSER_KEEPER } from './keeper';
import { counting } from './keeper-fixtures';
import {
  backupOf,
  DAMAGED,
  found,
  full,
  holding,
  listText,
  names,
  NO_ROOM,
  shelfOn,
} from './loop-shelf-fixtures';

describe('the name', () => {
  test.each([true, false])('of a preset, with its style: %s', (styled) => {
    const { shelf, actions, reveal } = shelfOn();
    const preset = minorRiff();

    reveal.presetStyled = styled;
    actions.loadPreset(preset);

    expect(shelf.name).toBe(preset.name);
  });

  test('of a recipe, then Loop after Roll chords, and back after Undo', () => {
    const { shelf, studio, actions, reveal } = shelfOn();

    actions.newIdea();

    const recipe = found(studio.origin);

    expect(reveal.loaded?.text).toBe(`New idea: ${recipe}.`);
    expect(shelf.name).toBe(recipe);

    actions.rollProgression();
    expect(shelf.name).toBe('Loop');

    actions.undo();
    expect(shelf.name).toBe(recipe);
  });

  test('of an opened loop, numbered once it is changed, and of the kept one that is equal', () => {
    const { shelf, actions } = shelfOn();

    actions.loadPreset(found(PRESETS[0]));
    const id = found(shelf.save());

    shelf.rename(id, 'Slow ballad');
    actions.clear();
    expect(shelf.name).toBe('Loop');

    shelf.open(id);
    expect(shelf.name).toBe('Slow ballad');

    actions.changeLevel('arp', level(5));
    expect(shelf.name).toBe('Slow ballad 2');
  });
});

describe('saving', () => {
  test('keeps one loop for two saves, and makes it current', () => {
    const { shelf } = shelfOn();

    expect(shelf.canSave).toBe(true);
    expect(shelf.save()).toBe('id-1');
    expect(shelf.save()).toBe('id-1');

    expect(names(shelf)).toEqual(['Loop']);
    expect(shelf.current?.id).toBe('id-1');
    expect(shelf.canSave).toBe(false);
    expect(shelf.loops[0]?.savedAt).toBe('2026-12-29T12:01:00.000Z');
  });

  test.each([null, soundId('gone')])('is current with the sound %s', (sound) => {
    const chords = { ...DEFAULT_PARTS.chords, sound };
    const { shelf, studio } = shelfOn(memoryStore(), counting(), [C_AND_G, { chords }]);

    shelf.save();

    expect(shelf.current?.id).toBe('id-1');
    expect(shelf.loops[0]?.content.parts.chords.sound).toBe(studio.chordSound.id);
  });

  test('is not current once the loop is changed, and the next save numbers it', () => {
    const { shelf, actions } = shelfOn();

    shelf.save();
    actions.changeLevel('arp', level(5));

    expect(shelf.current).toBeNull();
    expect(shelf.canSave).toBe(true);
    shelf.save();
    expect(names(shelf)).toEqual(['Loop 2', 'Loop']);
  });

  test('takes no empty loop', () => {
    const { shelf } = shelfOn(memoryStore(), counting(), [[]]);

    expect(shelf.canSave).toBe(false);
    expect(shelf.save()).toBeNull();
    expect(shelf.loops).toEqual([]);
    expect(shelf.notice).toBeNull();
  });

  test.each([
    ['there is no storage', null],
    ['storage is full', full(memoryStore())],
  ])('says so when %s', (_case, store) => {
    const { shelf } = shelfOn(store);

    expect(shelf.save()).toBeNull();
    expect(shelf.notice).toBe(NO_ROOM);
    expect(shelf.loops).toEqual([]);
  });

  test('is off for a list that a newer version wrote, which is not written over', () => {
    const text = listText([], 2);
    const { shelf, store } = shelfOn(holding(text));

    expect(shelf.status).toBe('newer');
    expect(shelf.canSave).toBe(false);
    expect(shelf.save()).toBeNull();
    shelf.restore(backupOf(90));

    expect(shelf.notice).toBeNull();
    expect(store?.getItem(LOOPS_KEY)).toBe(text);
  });

  test('sets a damaged list aside and says so until Your loops closes', () => {
    const { shelf, actions } = shelfOn(holding('no list'));

    expect(shelf.status).toBe('damaged');
    shelf.save();
    expect(shelf.status).toBe('ready');
    expect(shelf.notice).toBe(DAMAGED);

    actions.changeLevel('arp', level(5));
    shelf.save();
    expect(shelf.notice).toBe(DAMAGED);

    shelf.leave();
    expect(shelf.notice).toBeNull();
  });
});

test('opening keeps a removed sound, so that the notice of it shows', () => {
  const store = memoryStore();
  const { shelf, studio, actions, reveal } = shelfOn(store);
  const id = found(shelf.save());
  const [kept] = loadList(store).records as [{ parts: { chords: object } }];

  expect(id).toBe('id-1');
  Object.assign(kept.parts.chords, { sound: 'gone' });
  store.setItem(LOOPS_KEY, listText([kept]));
  actions.clear();
  shelf.refresh();
  shelf.open(id);

  expect(studio.parts.chords.sound).toBe('gone');
  expect(studio.soundNoticeOf.chords).not.toBeNull();
  expect(reveal.loaded?.text).toBe('Opened "Loop".');
  expect(shelf.current?.id).toBe(id);
});

test('Undo after A opened, A deleted and B opened gives the loop before A', () => {
  const { shelf, studio, actions } = shelfOn();
  const a = found(shelf.save());

  actions.changeTempo(bpm(90));
  const b = found(shelf.save());

  actions.changeTempo(bpm(100));
  shelf.open(a);
  shelf.delete(a);
  shelf.open(b);
  actions.undo();

  expect(studio.settings.tempo).toBe(100);
});

test('another tab is seen after refresh', () => {
  const store = memoryStore();
  const { shelf } = shelfOn(store);
  const other = shelfOn(store).shelf;
  const id = found(other.save());

  expect(shelf.loops).toEqual([]);
  shelf.refresh();
  expect(names(shelf)).toEqual(['Loop']);

  changeList(store, renaming(id, 'Theirs'), new Date());
  shelf.refresh();
  expect(shelf.name).toBe('Theirs');
});

test('say sets the notice', () => {
  const { shelf } = shelfOn();

  shelf.say("Couldn't make the file. Try again.");

  expect(shelf.notice).toBe("Couldn't make the file. Try again.");
});

test('the browser keeper gives the time and 16 random bytes in hex', () => {
  const [a, b] = [BROWSER_KEEPER.newId(), BROWSER_KEEPER.newId()];

  expect(a).toMatch(/^[0-9a-f]{32}$/);
  expect(a).not.toBe(b);
  expect(BROWSER_KEEPER.now().getTime()).toBeGreaterThan(0);
});
