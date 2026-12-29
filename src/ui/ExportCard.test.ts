import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { readAddress } from '$state/address';

import { memoryStore, tapChord, widenLetters } from './app-fixtures';
import type { Screen } from './app-fixtures';
import {
  button,
  heading,
  keptLoop,
  loopsPage,
  openMenu,
  saveFromMenu,
  storeWith,
} from './loops-page-fixtures';

const HINT = 'Every note, to read and enter in your DAW by hand. Print it, or save it as a PDF.';

afterEach(async () => {
  await page.viewport(414, 896);
});

async function openExport(screen: Screen): Promise<void> {
  await openMenu(screen);
  await button(screen, 'Export').click();
}

const link = (screen: Screen) => screen.getByRole('link', { name: 'Open the page' });

/** What the link's address carries. */
function carried(screen: Screen) {
  const href = link(screen).element().getAttribute('href') ?? '';

  expect(href.startsWith('./print.html#')).toBe(true);

  const reading = readAddress(href.slice(href.indexOf('#')));

  if (reading.status !== 'read') throw new Error('no loop in the address');

  return reading;
}

const degrees = (screen: Screen) => carried(screen).content.progression.map((ref) => ref.degree);

test('Export opens a card with the page to print, in a tab of its own', async () => {
  const { screen } = await loopsPage();

  await openExport(screen);

  await expect.element(heading(screen, 'Export')).toHaveFocus();
  await expect.element(screen.getByText('Page to print')).toBeVisible();
  await expect.element(screen.getByText(HINT)).toBeVisible();
  await expect.element(link(screen)).toHaveAttribute('target', '_blank');
  expect(degrees(screen)).toEqual([1, 6, 4, 5]);
  expect(carried(screen).name).toBe('Loop');

  const { width, height } = link(screen).element().getBoundingClientRect();

  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
});

test('the address follows the loop', async () => {
  const { screen } = await loopsPage(memoryStore(), 2, 1280, 800);

  await openExport(screen);
  expect(degrees(screen)).toEqual([1, 6]);

  await tapChord(screen, 'F · IV');

  await expect.poll(() => degrees(screen)).toEqual([1, 6, 4]);
});

test('a kept loop goes under its name, any other under the suggested one', async () => {
  const kept = keptLoop('Kept', 1, [1]);
  const { screen } = await loopsPage(storeWith(kept), 0, 1280, 800);

  await openMenu(screen);
  await screen.getByRole('button', { name: /^Your loops/ }).click();
  await button(screen, 'Open Kept').click();
  await openExport(screen);
  expect(carried(screen).name).toBe('Kept');

  await tapChord(screen, 'F · IV');

  await expect.poll(() => carried(screen).name).toBe('Kept 2');
});

test('saving from the menu names the address after the kept loop', async () => {
  const { screen } = await loopsPage(memoryStore(), 4, 1280, 800);

  await saveFromMenu(screen);
  await openExport(screen);

  expect(carried(screen).name).toBe('Loop');
});

test('with every part off a disabled button says so, until one is on again', async () => {
  const { screen } = await loopsPage(memoryStore(), 4, 1280, 800);
  const lane = screen.getByRole('switch', { name: 'Chords lane' });

  await openExport(screen);
  await lane.click();

  await expect.element(button(screen, 'Open the page')).toBeDisabled();
  await expect.element(screen.getByText('Every part is off.')).toBeVisible();
  expect(link(screen).elements()).toEqual([]);

  await lane.click();

  await expect.element(link(screen)).toBeVisible();
  expect(screen.getByText('Every part is off.').elements()).toEqual([]);
});

test('Undo of a loop rolled on an empty page leaves Add a chord first', async () => {
  const { screen } = await loopsPage(memoryStore(), 0, 1280, 800);

  await button(screen, 'Roll chords').click();
  await openExport(screen);
  await expect.element(link(screen)).toBeVisible();

  await screen.getByRole('button', { name: /^Undo/ }).click();

  await expect.element(button(screen, 'Open the page')).toBeDisabled();
  await expect.element(screen.getByText('Add a chord first.')).toBeVisible();
});

test('closing it gives focus back to the menu button', async () => {
  const { screen } = await loopsPage();

  await openExport(screen);
  await button(screen, 'Close sheet').click();

  await expect.element(button(screen, 'Menu')).toHaveFocus();
});

test('the menu’s Export is disabled with no chords', async () => {
  const { screen } = await loopsPage(memoryStore(), 0);

  await openMenu(screen);

  await expect.element(button(screen, 'Export')).toBeDisabled();
});

test('at 320px the card does not scroll sideways', async () => {
  widenLetters();

  const { screen } = await loopsPage(memoryStore(), 4, 320, 640);

  await openExport(screen);

  const body = link(screen).element().closest('.body') as HTMLElement;

  expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth);
});
