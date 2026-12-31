import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { LOOPS_KEY } from '$state/loops';

import { memoryStore } from './app-fixtures';
import { DAMAGED, found, full, listText, NO_ROOM, shelfOn } from './loop-shelf-fixtures';
import LoopsCard from './LoopsCard.svelte';
import {
  button,
  EMPTY_LIST,
  frames,
  KEPT,
  keptLoop,
  NEWER,
  rowNames,
  storeWith,
  timesSaid,
} from './loops-page-fixtures';
import type { KeyValueStore } from '$state/saved';

async function card(store: KeyValueStore = memoryStore(), degrees?: readonly (1 | 5)[]) {
  const page = shelfOn(store, undefined, degrees === undefined ? undefined : [degrees]);
  const screen = await render(LoopsCard, {
    shelf: page.shelf,
    empty: page.studio.progression.length === 0,
    onfocusheading: () => undefined,
  });

  return { ...page, screen };
}

const items = (store: KeyValueStore) => store.getItem(LOOPS_KEY);

test('an empty list says so, with the hint under it', async () => {
  const { screen } = await card();

  await expect.element(screen.getByText(EMPTY_LIST)).toBeVisible();
  await expect.element(screen.getByText(KEPT)).toBeVisible();
  await expect.element(button(screen, 'Save this loop')).toBeEnabled();
});

test('each row has its name, chords, summary and buttons that end with its name', async () => {
  const loops = [keptLoop('Old', 1, [1, 6, 4, 5]), keptLoop('New', 2)];
  const { screen } = await card(storeWith(...loops));

  expect(rowNames(screen)).toEqual(['New', 'Old']);
  await expect.element(screen.getByText('C · Am · F · G', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('C major · 78 BPM · 4/4 · Chords').first()).toBeVisible();

  for (const name of ['Open Old', 'Rename Old', 'Delete Old', 'Open New']) {
    await expect.element(button(screen, name)).toBeVisible();
  }
});

test('a row names the drums among the parts that are on', async () => {
  const loop = keptLoop('Beat', 1);
  const parts = { ...loop.content.parts, drums: { ...loop.content.parts.drums, on: true } };
  const { screen } = await card(storeWith({ ...loop, content: { ...loop.content, parts } }));

  await expect.element(screen.getByText('C major · 78 BPM · 4/4 · Chords, Drums')).toBeVisible();
});

test('a name of markup shows as text', async () => {
  const name = '<img src=x onerror=alert(1)>';
  const { screen } = await card(storeWith(keptLoop(name, 1, [1], 'm')));

  await expect.element(screen.getByRole('heading', { name })).toBeVisible();
  expect(screen.container.querySelector('img')).toBeNull();
});

test('two equal loops both say Open now, and a tap on it does nothing', async () => {
  const first = shelfOn(memoryStore(), undefined, [[1]]);

  first.shelf.save();

  const [loop] = first.shelf.loops;
  const twin = { ...keptLoop('Twin'), content: found(loop).content };
  const { screen, reveal } = await card(storeWith(found(loop), twin), [1]);

  await expect.element(button(screen, 'Open now Twin')).toBeVisible();
  await expect.element(button(screen, 'Open now Loop')).toBeVisible();
  await button(screen, 'Open now Twin').click({ force: true });
  expect(reveal.loaded).toBeNull();
});

test('a loop saved already is said so beside the disabled button', async () => {
  const { screen, shelf } = await card(memoryStore(), [1, 5]);

  await button(screen, 'Save this loop').click();
  await expect.element(screen.getByRole('status').first()).toHaveTextContent('Saved as "Loop".');
  await expect.element(button(screen, 'Save this loop')).toBeDisabled();
  expect(shelf.loops).toHaveLength(1);
});

test('with no chords the button is disabled and says what to do', async () => {
  const { screen } = await card(memoryStore(), []);

  await expect.element(button(screen, 'Save this loop')).toBeDisabled();
  await expect.element(screen.getByText('Add a chord first.')).toBeVisible();
});

test('a newer list is said in place of the empty text, and saving is off', async () => {
  const store = memoryStore();

  store.setItem(LOOPS_KEY, listText([], 2));

  const { screen } = await card(store);

  await expect.element(screen.getByText(NEWER)).toBeVisible();
  expect(timesSaid(screen, NEWER)).toBe(1);
  expect(screen.getByText(EMPTY_LIST).elements()).toHaveLength(0);
  await expect.element(button(screen, 'Save this loop')).toBeDisabled();
  expect(items(store)).toBe(listText([], 2));
});

test('a damaged list is said in place of the empty text, and saving works', async () => {
  const store = memoryStore();

  store.setItem(LOOPS_KEY, 'no list');

  const { screen } = await card(store);

  await expect.element(screen.getByText(DAMAGED)).toBeVisible();
  expect(screen.getByText(EMPTY_LIST).elements()).toHaveLength(0);
  await button(screen, 'Save this loop').click();
  await expect.element(screen.getByText(DAMAGED)).toBeVisible();
  expect(timesSaid(screen, DAMAGED)).toBe(1);
  expect(rowNames(screen)).toEqual(['Loop']);
});

test('a save that fails says so, and the list stays', async () => {
  const { screen } = await card(full(memoryStore()));

  await button(screen, 'Save this loop').click();
  await expect.element(screen.getByText(NO_ROOM)).toBeVisible();
  await expect.element(screen.getByText(EMPTY_LIST)).toBeVisible();
});

test('loops that cannot be read are counted under the others', async () => {
  const store = storeWith(keptLoop('Good'));
  const stored = JSON.parse(found(items(store))) as { loops: unknown[] };

  store.setItem(LOOPS_KEY, listText([...stored.loops, { id: 'x' }]));

  const { screen } = await card(store);

  expect(rowNames(screen)).toEqual(['Good']);
  await expect.element(screen.getByText("1 loop can't be read by this version.")).toBeVisible();
});

test('a loop whose identity has quotes can be renamed, with focus on Rename after', async () => {
  const { screen } = await card(storeWith(keptLoop('Odd', 1, [1], 'a"b\\c]')));

  await button(screen, 'Rename Odd').click();
  await userEvent.keyboard('Even{Enter}');
  await expect.element(button(screen, 'Rename Even')).toHaveFocus();
});

test('a rename that fails keeps the field and what was typed', async () => {
  const { screen } = await card(full(storeWith(keptLoop('Kept'))));

  await button(screen, 'Rename Kept').click();
  await userEvent.keyboard('New{Enter}');
  await expect.element(screen.getByText(NO_ROOM)).toBeVisible();
  await expect.element(screen.getByRole('textbox')).toHaveValue('New');
});

/** A store that keeps what is saved until the room runs out. */
function filling(store: KeyValueStore) {
  let room = true;

  return {
    fill: () => {
      room = false;
    },
    getItem: (key: string) => store.getItem(key),
    setItem: (key: string, value: string) => {
      if (!room) throw new Error('full');

      store.setItem(key, value);
    },
  };
}

test.each([
  ['Save', ['Save this loop'], 'Save this loop'],
  ['Delete', ['Delete Kept'], 'Delete Kept'],
  ['Save name', ['Rename Kept', 'Save name Kept'], 'Save name Kept'],
  ['Undo', ['Delete Other', 'Undo'], 'Undo'],
])('a second %s with no room is announced again', async (_case, first, again) => {
  const store = filling(storeWith(keptLoop('Kept', 2), keptLoop('Other')));
  const { screen } = await card(store, [1, 5]);
  const press = (name: string) => button(screen, name).click();
  const [before, ...rest] = first;

  if (again !== 'Undo') store.fill();

  await press(found(before));

  if (again === 'Undo') store.fill();

  for (const name of rest) await press(name);

  await expect.element(screen.getByText(NO_ROOM)).toBeVisible();

  const seen = frames(screen.container);

  await press(again);
  await expect.poll(() => seen.includes('')).toBe(true);
  await expect.poll(() => seen.at(-1)).toBe(NO_ROOM);
});

test('a row names the swing after the tempo', async () => {
  const loop = keptLoop('Late', 1);
  const settings = { ...loop.content.settings, swing: 58 as const };
  const { screen } = await card(storeWith({ ...loop, content: { ...loop.content, settings } }));

  await expect
    .element(screen.getByText('C major · 78 BPM · Swing 58% · 4/4 · Chords'))
    .toBeVisible();
});
