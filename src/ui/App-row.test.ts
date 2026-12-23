import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { START_DELAY } from '$playback/player';
import { MAX_CHORDS } from '$state/progression';

import { BAR, INTO_BAR, LOOP, chip, mountLoop, settle, tapChord } from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const SMALL = [320, 640] as const;

/** A full row on the smallest phone: wider than the stage, so it scrolls sideways. */
async function longRow(chords = MAX_CHORDS) {
  const mounted = await mountLoop(...SMALL);

  for (let i = LOOP.length; i < chords; i += 1) await tapChord(mounted.screen, 'C · I');

  return mounted;
}

const rowTile = (screen: Screen, position: number) =>
  screen.getByRole('button', { name: new RegExp(`^(?!Remove).*, chord ${String(position)}$`) });

const scroller = (screen: Screen) => screen.container.querySelector('.scroll') as HTMLElement;

/** How far the tile of the chord at `position` (from 1) sticks out of the row's view. */
function outside(screen: Screen, position: number): number {
  const view = scroller(screen).getBoundingClientRect();
  const box = rowTile(screen, position).element().getBoundingClientRect();

  return Math.max(view.left - box.left, box.right - view.right, 0);
}

test('Move keeps the moved chord’s tile in the row’s view, without moving the page', async () => {
  const { screen } = await longRow();

  await rowTile(screen, 6).click();
  const at = window.scrollY;

  scroller(screen).scrollLeft = 0;
  await chip(screen, 'Move C · I later').click();
  await expect.poll(() => outside(screen, 7)).toBe(0);
  expect(scroller(screen).scrollLeft).toBeGreaterThan(0);
  expect(window.scrollY).toBe(at);
});

test('a chord added from Where next is brought into the row’s view', async () => {
  const { screen } = await longRow(7);

  await rowTile(screen, 6).click();
  scroller(screen).scrollLeft = 0;
  await screen
    .getByRole('button', { name: /^Add .* after C · I$/ })
    .first()
    .click();
  await expect.element(rowTile(screen, 7)).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => outside(screen, 7)).toBe(0);
});

test('a chord added from the palette is brought into the row’s view', async () => {
  const { screen } = await longRow(7);

  scroller(screen).scrollLeft = 0;
  await tapChord(screen, 'G · V');
  await expect.poll(() => outside(screen, 8)).toBe(0);
});

test('the playing chord’s tile is brought into the row’s view', async () => {
  const { s, screen } = await longRow();

  scroller(screen).scrollLeft = 0;
  expect(outside(screen, MAX_CHORDS)).toBeGreaterThan(0);
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.at(START_DELAY + (MAX_CHORDS - 1) * BAR + INTO_BAR);
  await expect.poll(() => outside(screen, MAX_CHORDS)).toBe(0);
});

test('compact: + does not move the page while the chord buttons are in view', async () => {
  const { screen } = await mountLoop(834, 1194);

  window.scrollTo(0, 0);
  await chip(screen, 'Add a chord').click();
  await settle();
  expect(window.scrollY).toBe(0);
});

test('compact: + brings chord buttons below the screen up clear of the play bar', async () => {
  const { screen } = await mountLoop(414, 420);
  const buttons = () => document.getElementById('chord-buttons') as HTMLElement;
  const bar = () => screen.container.querySelector('.bottom') as HTMLElement;

  window.scrollTo(0, 0);
  await chip(screen, 'Add a chord').click();
  await expect.poll(() => window.scrollY).toBeGreaterThan(0);
  const box = buttons().getBoundingClientRect();
  const room = bar().getBoundingClientRect().top;

  // Either the whole section shows above the bar, or, taller than that room, it fills it.
  expect(box.bottom <= room + 1 || box.top <= 1).toBe(true);
});
