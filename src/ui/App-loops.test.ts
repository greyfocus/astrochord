import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { seededRandom } from '$core/random';
import { LOOPS_KEY } from '$state/loops';

import App from './App.svelte';
import { lane, memoryStore, tapChord, widenLetters } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { BIG_SOUND, DOWNLOAD_CATALOGUE, gatedSetup } from './conductor-fixtures';
import { counting } from './keeper-fixtures';
import { DAMAGED, found, full, holding, listText, NO_ROOM } from './loop-shelf-fixtures';
import {
  button,
  EMPTY_LIST,
  heading,
  keptLoop,
  loopsPage,
  NEWER,
  openLoops,
  openMenu,
  rowNames,
  saveFromMenu,
  storeWith,
  timesSaid,
} from './loops-page-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const UNDO = 'Undo';

test('the menu starts with Save this loop, Your loops with their number and Export', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('A'), keptLoop('B', 2)));
  const names = () =>
    [...screen.container.querySelectorAll('.sheet .body button')].map((each) =>
      each.textContent.trim(),
    );

  await openMenu(screen);
  await expect.element(button(screen, 'Your loops · 2')).toBeVisible();
  expect(names().slice(0, 4)).toEqual([
    'Save this loop',
    'Your loops · 2',
    'Export',
    'Sounds and credits ▸',
  ]);
  await expect.element(button(screen, 'Save this loop')).toBeEnabled();
  expect(screen.getByText('Add a chord first.').elements()).toHaveLength(0);
});

test('with no chords the menu cannot save, and says what to do', async () => {
  const { screen } = await loopsPage(memoryStore(), 0);

  await openMenu(screen);
  await expect.element(button(screen, 'Save this loop')).toBeDisabled();
  await expect.element(screen.getByText('Add a chord first.')).toBeVisible();
  await expect.element(button(screen, 'Your loops · 0')).toBeEnabled();
});

test('Save this loop in the menu opens Your loops with the new loop', async () => {
  const { screen } = await loopsPage();

  await saveFromMenu(screen);
  await expect.element(heading(screen, 'Your loops')).toBeVisible();
  await expect.element(screen.getByText('Saved as "Loop".')).toBeVisible();
  expect(rowNames(screen)).toEqual(['Loop']);
  await expect
    .element(screen.getByText('C major · 96 BPM · 4/4 · Chords', { exact: true }))
    .toBeVisible();
  await expect.element(screen.getByText('C · Am · F · G', { exact: true })).toBeVisible();
});

test('the list says which parts are on', async () => {
  const { screen } = await loopsPage();

  await lane(screen, 'bass').click();
  await screen.getByRole('switch', { name: 'Bass lane' }).click();
  await button(screen, 'Close panel').click();
  await saveFromMenu(screen);
  await expect
    .element(screen.getByText('C major · 96 BPM · 4/4 · Chords, Bass', { exact: true }))
    .toBeVisible();
});

test('Open now follows the working loop, and opening keeps the card with an Undo', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other', 1, [5])));

  await saveFromMenu(screen);
  await expect.element(button(screen, 'Open now Loop')).toBeVisible();

  const open = button(screen, 'Open Other');

  await open.click();
  await expect.element(button(screen, 'Open now Other')).toHaveFocus();
  await expect.element(button(screen, 'Open Loop')).toBeVisible();
  await expect.element(screen.getByText('Opened "Other".')).toBeVisible();
  await expect.element(button(screen, UNDO)).toBeVisible();
  await expect.element(heading(screen, 'Your loops')).toBeVisible();
  await button(screen, UNDO).click();
  await expect.element(button(screen, 'Open now Loop')).toBeVisible();
});

test('a loop opened from an empty page, then Undo with the card open, leaves nothing to save', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')), 0);

  await openLoops(screen);
  await button(screen, 'Open Other').click();
  await button(screen, UNDO).click();
  await expect.element(screen.getByText('Add a chord first.')).toBeVisible();
  await expect.element(button(screen, 'Save this loop')).toBeDisabled();
});

for (const viewport of [
  [568, 320],
  [667, 375],
] as const) {
  test(`a short window keeps the line and its Undo in view at ${viewport.join('×')}`, async () => {
    const { screen } = await loopsPage(storeWith(keptLoop('Other')), 4, ...viewport);

    await openLoops(screen);
    await button(screen, 'Open Other').click();
    await expect.element(screen.getByText('Opened "Other".')).toBeVisible();
    await expect.element(button(screen, UNDO)).toBeInViewport();
  });
}

test('opening while playing hands the player one replacement', async () => {
  const { s, screen } = await loopsPage(storeWith(keptLoop('Other', 1, [5])));
  const replace = vi.spyOn(s.player, 'replace');
  const update = vi.spyOn(s.player, 'setSequence');

  await button(screen, 'Play').click();
  await expect.element(button(screen, 'Stop')).toBeVisible();
  await openLoops(screen);
  update.mockClear();
  await button(screen, 'Open Other').click();
  await vi.waitFor(() => {
    expect(replace).toHaveBeenCalledOnce();
  });
  expect(update).not.toHaveBeenCalled();
});

test('opening a loop drops a download of a part’s sound', async () => {
  const s = gatedSetup();
  const screen: Screen = await render(App, {
    catalogue: DOWNLOAD_CATALOGUE,
    random: seededRandom(1),
    keeper: counting(),
    connectAudio: s.connectAudio,
    store: storeWith(keptLoop('Other')),
  });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: /^Chord sound/ }).click();
  await screen.getByRole('button', { name: /^Sound:/ }).click();
  await screen.getByRole('button', { name: /^Big sound/ }).click();
  await vi.waitFor(() => {
    expect(s.engine.gates).toHaveLength(1);
  });
  await button(screen, 'Close panel').click();
  await openLoops(screen);
  await button(screen, 'Open Other').click();
  expect(s.engine.gate.signal?.aborted).toBe(true);
  s.engine.gate.finish();
  await expect.element(screen.getByText('Opened "Other".')).toBeVisible();
  await button(screen, 'Close sheet').click();
  await lane(screen, 'chords').click();
  expect(screen.getByRole('button', { name: `Sound: ${BIG_SOUND.name}` }).elements()).toHaveLength(
    0,
  );
});

test.each([
  ['a newer list', listText([], 2), NEWER],
  ['a damaged list', 'no list', DAMAGED],
])('%s is said once on opening the card', async (_case, text, message) => {
  const { screen } = await loopsPage(holding(text));

  await openLoops(screen);
  await expect.element(screen.getByText(message)).toBeVisible();
  expect(timesSaid(screen, message)).toBe(1);
  expect(screen.getByText(EMPTY_LIST).elements()).toHaveLength(0);
});

test.each([
  ['a newer list', listText([], 2), NEWER],
  ['a damaged list', 'no list', DAMAGED],
])('%s is said once after Save this loop in the menu', async (_case, text, message) => {
  const { screen } = await loopsPage(holding(text));

  await saveFromMenu(screen);
  await expect.element(screen.getByText(message)).toBeVisible();
  expect(timesSaid(screen, message)).toBe(1);
});

test('a save from the menu that fails opens the list with the notice', async () => {
  const { screen } = await loopsPage(full(memoryStore()));

  await saveFromMenu(screen);
  await expect.element(heading(screen, 'Your loops')).toHaveFocus();
  await expect.element(screen.getByText(NO_ROOM)).toBeVisible();
});

test('a loop kept already, saved from the menu, only opens the list, on it', async () => {
  const { screen } = await loopsPage();

  await saveFromMenu(screen);
  await button(screen, 'Close sheet').click();
  await saveFromMenu(screen);
  await expect.element(heading(screen, 'Loop')).toHaveFocus();
  expect(rowNames(screen)).toEqual(['Loop']);
});

test('another tab’s changes show when the menu or the list opens', async () => {
  const { screen, store } = await loopsPage();

  store.setItem(LOOPS_KEY, found(storeWith(keptLoop('Theirs')).getItem(LOOPS_KEY)));
  await openMenu(screen);
  await expect.element(button(screen, 'Your loops · 1')).toBeVisible();
  await button(screen, 'Your loops · 1').click();
  expect(rowNames(screen)).toEqual(['Theirs']);
});

test('the deleted line goes when the list closes', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Delete Other').click();
  await expect.element(screen.getByText('Deleted "Other".')).toBeVisible();
  await button(screen, 'Close sheet').click();
  await openLoops(screen);
  expect(screen.getByText('Deleted "Other".').elements()).toHaveLength(0);
});

/** No control that shows is smaller than 44 by 44, and nothing makes the page or a sheet scroll sideways. */
function expectRoom(screen: Screen): void {
  const body = screen.container.querySelector<HTMLElement>('.sheet .body') as HTMLElement;

  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth);

  for (const control of body.querySelectorAll('button, input:not([hidden])')) {
    const { width, height } = control.getBoundingClientRect();

    expect(width, control.textContent).toBeGreaterThanOrEqual(44);
    expect(height, control.textContent).toBeGreaterThanOrEqual(44);
  }
}

test('at 320px, names of 60 wide characters fit in the menu, the list and a rename', async () => {
  widenLetters();

  const long = 'W'.repeat(60);
  const loops = [keptLoop(long, 1, [1, 6, 4, 5, 1, 6, 4, 5]), keptLoop('M'.repeat(60), 2)];
  const { screen } = await loopsPage(storeWith(...loops), 4, 320, 568);

  await openMenu(screen);
  expectRoom(screen);
  await button(screen, 'Your loops · 2').click();
  expectRoom(screen);
  await button(screen, `Delete ${'M'.repeat(60)}`).click();
  expectRoom(screen);
  await button(screen, `Rename ${long}`).click();
  expectRoom(screen);
});
