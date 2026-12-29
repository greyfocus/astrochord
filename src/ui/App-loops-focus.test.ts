import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { LOOPS_KEY } from '$state/loops';

import type { Screen } from './app-fixtures';
import { listText } from './loop-shelf-fixtures';

import {
  button,
  heading,
  keptLoop,
  loopsPage,
  openLoops,
  rowNames,
  saveFromMenu,
  storeWith,
} from './loops-page-fixtures';
import { lane } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const field = (screen: Awaited<ReturnType<typeof loopsPage>>['screen']) =>
  screen.getByRole('textbox');

async function renaming(...size: [width?: number, height?: number]) {
  const found = await loopsPage(storeWith(keptLoop('Other')), undefined, ...size);

  await openLoops(found.screen);
  await button(found.screen, 'Rename Other').click();

  return found;
}

test('focus goes to the saved loop, from the menu and from the card', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await saveFromMenu(screen);
  await expect.element(heading(screen, 'Loop')).toHaveFocus();
  await button(screen, 'Close sheet').click();
  await expect.element(button(screen, 'Menu')).toHaveFocus();
  await openLoops(screen);
  await button(screen, 'Delete Loop').click();
  await button(screen, 'Save this loop').click();
  await expect.element(heading(screen, 'Loop')).toHaveFocus();
});

test('opening the list focuses its heading, and closing it the menu button', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await expect.element(heading(screen, 'Your loops')).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.element(button(screen, 'Menu')).toHaveFocus();
});

test('Delete focuses its Undo, and Undo the loop brought back', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other'), keptLoop('More', 2)));

  await openLoops(screen);
  await button(screen, 'Delete Other').click();
  await expect.element(screen.getByText('Deleted "Other".')).toBeVisible();
  await expect.element(button(screen, 'Undo')).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(heading(screen, 'Other')).toHaveFocus();
  expect(rowNames(screen)).toEqual(['More', 'Other']);
  expect(screen.getByText('Deleted "Other".').elements()).toHaveLength(0);
});

test('renaming selects the name, and Enter saves it, with focus back on Rename', async () => {
  const { screen } = await renaming();

  await expect.element(field(screen)).toHaveFocus();
  await userEvent.keyboard('  Fine  {Enter}');
  await expect.element(button(screen, 'Rename Fine')).toHaveFocus();
  expect(rowNames(screen)).toEqual(['Fine']);
});

test('Save name and Cancel both end renaming with focus on Rename', async () => {
  const { screen } = await renaming();

  await userEvent.keyboard('Fine');
  await button(screen, 'Save name Other').click();
  await expect.element(button(screen, 'Rename Fine')).toHaveFocus();
  await button(screen, 'Rename Fine').click();
  await userEvent.keyboard('Gone');
  await button(screen, 'Cancel Fine').click();
  await expect.element(button(screen, 'Rename Fine')).toHaveFocus();
});

test('an empty name cannot be saved', async () => {
  const { screen } = await renaming();

  await userEvent.keyboard('{Backspace}   ');
  await expect.element(button(screen, 'Save name Other')).toBeDisabled();
  await userEvent.keyboard('{Enter}');
  await expect.element(field(screen)).toBeVisible();
});

test.each([false, true])(
  'Escape cancels renaming and leaves the sheet open, wide: %s',
  async (wide) => {
    const { screen } = await renaming(...(wide ? ([1280, 800] as const) : ([] as const)));

    await userEvent.keyboard('Gone{Escape}');
    await expect.element(button(screen, 'Rename Other')).toHaveFocus();
    await expect.element(heading(screen, 'Your loops')).toBeVisible();
  },
);

test('Escape from the buttons of the form cancels too', async () => {
  const { screen } = await renaming();

  await userEvent.tab();
  await userEvent.keyboard('{Escape}');
  await expect.element(button(screen, 'Rename Other')).toHaveFocus();
  await expect.element(heading(screen, 'Your loops')).toBeVisible();
});

test('while a word is composed, Escape is left to the input method', async () => {
  const { screen } = await renaming();

  const escape = new KeyboardEvent('keydown', {
    key: 'Escape',
    isComposing: true,
    bubbles: true,
    cancelable: true,
  });

  field(screen).element().dispatchEvent(escape);
  expect(escape.defaultPrevented).toBe(false);
  await expect.element(field(screen)).toBeVisible();
  await expect.element(heading(screen, 'Your loops')).toBeVisible();
});

test('turned from compact to wide with a deleted loop, its Undo is still there', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Delete Other').click();
  await page.viewport(1280, 800);
  await expect.element(screen.getByText('Deleted "Other".')).toBeVisible();
  await button(screen, 'Undo').click();
  await expect.element(heading(screen, 'Other')).toHaveFocus();
  expect(rowNames(screen)).toEqual(['Other']);
});

test('opening a part closes the list, which ends its Undo', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')), undefined, 1280, 800);

  await openLoops(screen);
  await button(screen, 'Delete Other').click();
  await expect.element(screen.getByText('Deleted "Other".')).toBeVisible();
  await lane(screen, 'chords').click();
  await expect.element(heading(screen, 'Your loops')).not.toBeInTheDocument();
  await openLoops(screen);
  await expect.element(heading(screen, 'Your loops')).toBeVisible();
  expect(screen.getByText('Deleted "Other".').elements()).toHaveLength(0);
});

test.each([
  ['Delete', async (screen: Screen) => button(screen, 'Delete Other').click()],
  [
    'Rename',
    async (screen: Screen) => {
      await button(screen, 'Rename Other').click();
      await userEvent.keyboard('New{Enter}');
    },
  ],
])('%s of a loop another tab deleted focuses the heading', async (_case, act) => {
  const { screen, store } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  store.setItem(LOOPS_KEY, listText([]));
  await act(screen);

  await expect.element(heading(screen, 'Your loops')).toHaveFocus();
  expect(rowNames(screen)).toEqual([]);
});
