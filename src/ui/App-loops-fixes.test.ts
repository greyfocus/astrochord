import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { LOOPS_KEY } from '$state/loops';

import { backupOf, found, full, listText, NO_ROOM } from './loop-shelf-fixtures';
import { memoryStore } from './app-fixtures';
import {
  button,
  heading,
  keptLoop,
  loopsPage,
  NEWER,
  openLoops,
  openMenu,
  rowNames,
  saveFromMenu,
  storeWith,
} from './loops-page-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  vi.restoreAllMocks();
  await page.viewport(414, 896);
});

const field = (screen: Screen) => screen.getByRole('textbox');

test('the heading of a card has no space of its own under it', async () => {
  const { screen } = await loopsPage();

  await openMenu(screen);
  await expect.element(heading(screen, 'Menu')).toBeVisible();
  expect(getComputedStyle(heading(screen, 'Menu').element()).marginBottom).toBe('0px');
});

const several = () =>
  storeWith(...[1, 2, 3, 4, 5, 6].map((day) => keptLoop(`L${String(day)}`, day)));

test.each([
  ['Delete', async (screen: Screen) => button(screen, 'Delete L1').click()],
  [
    'Rename',
    async (screen: Screen) => {
      await button(screen, 'Rename L1').click();
      await userEvent.keyboard('New{Enter}');
    },
  ],
])('a %s that fails brings its notice into view', async (_case, act) => {
  const { screen } = await loopsPage(full(several()), 4, 568, 320);

  await openLoops(screen);
  await act(screen);
  await expect.element(screen.getByText(NO_ROOM)).toBeInViewport({ ratio: 1 });
  expect(screen.container.contains(document.activeElement)).toBe(true);
  expect(document.activeElement).not.toBe(heading(screen, 'Your loops').element());
});

/** As Safari sends the key that has just ended a composition. */
function composedEscape(): KeyboardEvent {
  const init = { key: 'Escape', bubbles: true, cancelable: true, ['keyCode']: 229 };

  return new KeyboardEvent('keydown', init);
}

test('Escape with the key code of a composition cancels nothing and closes nothing', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Rename Other').click();

  const escape = composedEscape();

  field(screen).element().dispatchEvent(escape);
  expect(escape.defaultPrevented).toBe(false);
  window.dispatchEvent(composedEscape());
  await expect.element(field(screen)).toBeVisible();
  await expect.element(heading(screen, 'Your loops')).toBeVisible();
});

test('a save that finds a newer list focuses the heading and announces it', async () => {
  const { screen, store } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);

  const regions = screen.getByRole('status').elements();

  store.setItem(LOOPS_KEY, listText([], 2));
  await button(screen, 'Save this loop').click();
  await expect.element(heading(screen, 'Your loops')).toHaveFocus();
  await expect.element(screen.getByText(NEWER)).toBeVisible();
  expect(regions).toContain(screen.getByText(NEWER).element());
});

test('a half-typed name is still there after the tablet turns', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Rename Other').click();
  await userEvent.keyboard('Half');
  await page.viewport(1280, 800);
  await expect.element(screen.getByRole('button', { name: 'Close pane' })).toBeVisible();
  await expect.element(field(screen)).toHaveValue('Half');
  await button(screen, 'Save name Other').click();
  await expect.element(button(screen, 'Rename Half')).toHaveFocus();
  expect(rowNames(screen)).toEqual(['Half']);
});

test.each(['cancel', 'close'])('a rename ended by %s does not come back', async (how) => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Rename Other').click();
  await button(screen, how === 'cancel' ? 'Cancel Other' : 'Close sheet').click();

  if (how === 'cancel') await button(screen, 'Close sheet').click();

  await openLoops(screen);
  await expect.element(button(screen, 'Rename Other')).toBeVisible();
  expect(field(screen).elements()).toHaveLength(0);
});

test('only one loop is renamed at a time: another Rename closes the first field', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('A', 2), keptLoop('B', 1)));

  await openLoops(screen);
  await button(screen, 'Rename A').click();
  await userEvent.keyboard('Half');
  await button(screen, 'Rename B').click();
  await expect.element(field(screen)).toHaveValue('B');
  await expect.element(field(screen)).toHaveFocus();
  expect(field(screen).elements()).toHaveLength(1);
  await expect.element(button(screen, 'Rename A')).toBeVisible();
  expect(rowNames(screen)).toEqual(['A']);
});

test('a tablet turned with focus on Play leaves it there, not in the rename field', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Rename Other').click();
  (button(screen, 'Play').element() as HTMLElement).focus();
  await page.viewport(1280, 800);
  await expect.element(screen.getByRole('button', { name: 'Close pane' })).toBeVisible();
  await expect.element(field(screen)).toHaveValue('Other');
  await expect.element(button(screen, 'Play')).toHaveFocus();
});

test('a tablet turned with focus on a chord button leaves it there', async () => {
  const { screen } = await loopsPage(storeWith(keptLoop('Other')));

  await openLoops(screen);
  await button(screen, 'Rename Other').click();

  const chord = button(screen, 'C · I').element() as HTMLElement;

  chord.focus({ preventScroll: true });
  await page.viewport(1280, 800);
  await expect.element(screen.getByRole('button', { name: 'Close pane' })).toBeVisible();
  await expect.element(field(screen)).toHaveValue('Other');
  expect(document.activeElement).toBe(chord);
});

test('a result that comes after Your loops closed is not said at the next opening', async () => {
  let read: (text: string) => void = () => undefined;

  vi.spyOn(Blob.prototype, 'text').mockReturnValue(
    new Promise<string>((resolve) => (read = resolve)),
  );

  const { screen, store } = await loopsPage(memoryStore());

  await openLoops(screen);

  const input = found(screen.container.querySelector<HTMLInputElement>('input[type="file"]'));

  await userEvent.upload(input, new File(['{}'], 'loops.json'));
  await button(screen, 'Close sheet').click();
  read(backupOf(80));
  await expect.poll(() => store.getItem(LOOPS_KEY)).not.toBeNull();
  await openLoops(screen);
  await expect.element(button(screen, 'Open Loop')).toBeVisible();
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(screen.getByText(/^Added/).elements()).toHaveLength(0);
});

test('a save from the menu that fails says so in the list', async () => {
  const { screen } = await loopsPage(full(memoryStore()));

  await saveFromMenu(screen);
  await expect.element(screen.getByText(NO_ROOM)).toBeVisible();
});
