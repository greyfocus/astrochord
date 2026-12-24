import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { chip, memoryStore, openLane, renderApp, setup, tapChord } from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const squares = (screen: Screen) => screen.container.querySelectorAll('figure [data-kind]');

/** The large roll's lines of one bar, of every kind. */
const rollLines = () =>
  [...document.querySelectorAll('dialog path[data-line]')].flatMap(
    (path) => path.getAttribute('d')?.match(/M/g) ?? [],
  ).length;

async function tripletArp(): Promise<Screen> {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await openLane(screen, 'arp');
  await screen.getByRole('switch', { name: 'Arpeggiator' }).click();
  await screen.getByRole('combobox', { name: 'Rate' }).selectOptions('1/8T');

  return screen;
}

test('at 1/8T the arp’s grid has 12 cells and the chords’ 16', async () => {
  const screen = await tripletArp();

  await expect.poll(() => squares(screen).length).toBe(12);
  await expect.element(screen.getByText(/^One square per triplet note\./)).toBeVisible();
  await chip(screen, 'Chords · on').click();
  await expect.poll(() => squares(screen).length).toBe(16);
});

test('the large roll draws the arp by its rate and the chords in sixteenths', async () => {
  const screen = await tripletArp();

  // Wide, where the lanes stay in reach beside the sheet.
  await page.viewport(1280, 800);
  await screen.getByRole('button', { name: 'Larger arp notes' }).click();

  const dialog = screen.getByRole('dialog');

  await expect.poll(rollLines).toBe(12);
  await dialog.getByRole('button', { name: 'Chords', exact: true }).click();
  await expect.poll(rollLines).toBe(16);
  await dialog.getByRole('button', { name: 'Arp', exact: true }).click();
  await expect.poll(rollLines).toBe(12);
});
