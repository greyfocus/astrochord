/** Tied, strummed and invented chord rhythms (the chord rhythms spec, section 9). */
import { expect, test, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  grid,
  gridSquares,
  horizontalOverflow,
  openLane,
  openSaved,
  play,
  progressionChips,
  tap,
  watchPage,
} from './helpers.ts';
import { closeRoll, dialog, openRoll } from './roll-helpers.ts';

/** The narrowest phone the views are checked on. */
const SMALL_PHONE = { width: 360, height: 740 };

watchPage();

const chord = (degree: number, seventh = false) => ({ degree, borrowed: false, seventh });

const loopOf = (degrees: readonly number[], change: object = {}) => ({
  version: 1,
  progression: degrees.map((degree) => chord(degree)),
  parts: { chords: { on: true, ...change }, arp: { on: false } },
});

/** Three sevenths of B major with sharp names, the longest the line under the grid gets. */
const SHARPS = {
  version: 1,
  tonic: 11,
  scale: 'major',
  chordKind: 'seventh',
  progression: [chord(3, true), chord(3, true), chord(5, true)],
  parts: { chords: { on: true, voicing: 'spread', pattern: 'tied', strum: 'slow' } },
};

const CAPTION = 'Chord part, bar 1 of 1';

async function setUp(page: Page, saved: object, bars: number): Promise<void> {
  await openSaved(page, saved);
  await expect(progressionChips(page)).toHaveCount(bars);
  await openLane(page, 'chords');
}

const rhythm = (page: Page) => page.getByRole('combobox', { name: 'Rhythm' });

const strum = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Strum', exact: true }).getByRole('button', { name });

/** The squares of the one chord's bar, once the rhythm is shown. */
async function squares(page: Page): Promise<(string | null)[]> {
  await expect(grid(page, CAPTION).first()).toBeVisible();

  return gridSquares(page, CAPTION);
}

test('Tied over C and Am holds a note across the bar line in the large notes', async ({ page }) => {
  await setUp(page, loopOf([1, 6]), 2);
  await rhythm(page).selectOption({ label: 'Tied' });
  await closeDetail(page);
  await openRoll(page, 'chords');

  // C3, which C and Am share, struck once and as long as both bars.
  const held = dialog(page).locator('[data-note][data-pitch="60"]');

  await expect(held).toHaveCount(1);

  const note = await held.boundingBox();
  const notes = await dialog(page).locator('.notes[data-part="chords"]').boundingBox();

  expect((note?.x ?? 0) + (note?.width ?? 0)).toBeGreaterThan(
    (notes?.x ?? 0) + (notes?.width ?? 0) / 2,
  );
  await closeRoll(page);
});

test('Charleston with a Slow strum plays and is found again', async ({ page }) => {
  await setUp(page, loopOf([1]), 1);

  const block = await squares(page);

  await rhythm(page).selectOption({ label: 'Charleston' });
  await strum(page, 'Slow').click();

  const chosen = await squares(page);

  expect(chosen).not.toEqual(block);
  await closeDetail(page);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await tap(page, 'Stop');
  await page.reload();
  await expect(progressionChips(page)).toHaveCount(1);
  await openLane(page, 'chords');
  await expect(rhythm(page).locator('option:checked')).toHaveText('Charleston');
  await expect(strum(page, 'Slow')).toHaveAttribute('aria-pressed', 'true');
  expect(await squares(page)).toEqual(chosen);
});

test('Invent another is found again', async ({ page }) => {
  await setUp(page, loopOf([1]), 1);
  await rhythm(page).selectOption({ label: 'Invent' });

  const first = await squares(page);

  await tap(page, 'Invent another');
  await expect.poll(() => squares(page)).not.toEqual(first);

  const second = await squares(page);

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(1);
  await openLane(page, 'chords');
  await expect(rhythm(page).locator('option:checked')).toHaveText('Invent');
  expect(await squares(page)).toEqual(second);
});

test('nothing overflows sideways at 360 px', async ({ page }) => {
  await page.setViewportSize(SMALL_PHONE);
  await setUp(page, SHARPS, 3);
  await expect(strum(page, 'Slow')).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await closeDetail(page);
  await openRoll(page, 'chords');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await closeRoll(page);
  await openLane(page, 'chords');
  await rhythm(page).selectOption({ label: 'Invent' });
  await page.getByRole('button', { name: /^More/ }).click();
  await expect(page.getByRole('textbox')).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
