/** Long and fast arpeggios: a four-bar Invent in triplets (the longer arpeggios spec, section 10). */
import { expect, test, type Page } from '@playwright/test';
import {
  grid,
  gridSquares,
  horizontalOverflow,
  onOff,
  openChord,
  openLane,
  openSaved,
  progressionChips,
  switchPart,
  tap,
  watchPage,
} from './helpers.ts';
import { closeRoll, dialog, inDialog, openRoll } from './roll-helpers.ts';

const BARS = 4;
/** The notes of a bar at 1/8T in 4/4. */
const CELLS = 12;
/** The narrowest phone the views are checked on. */
const SMALL_PHONE = { width: 360, height: 740 };

watchPage();

const SAME_CHORD_FOUR_TIMES = {
  version: 1,
  progression: Array.from({ length: BARS }, () => ({
    degree: 1,
    borrowed: false,
    seventh: false,
  })),
  parts: { chords: { on: true }, arp: { on: false } },
};

async function setUp(page: Page): Promise<void> {
  await openSaved(page, SAME_CHORD_FOUR_TIMES);
  await expect(progressionChips(page)).toHaveCount(BARS);
  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await page.getByRole('combobox', { name: 'More orders' }).selectOption({ label: 'Invent' });
  await tap(page, '4 bars');
  await page.getByRole('combobox', { name: 'Rate' }).selectOption('1/8T');
}

/** The squares of each bar's grid in turn: a bar is shown once its chord has been opened. */
async function bars(page: Page): Promise<(string | null)[][]> {
  const shown: (string | null)[][] = [];

  for (let bar = 1; bar <= BARS; bar += 1) {
    const caption = `Arpeggiator, bar ${String(bar)} of ${String(BARS)}`;

    // The chords' sheet takes the card's place and keeps its bar; its row of parts keeps it too.
    await openChord(page, `C · I, chord ${String(bar)}`);
    await openLane(page, 'chords');
    await switchPart(page, /^Arp/);
    await expect(grid(page, caption)).toHaveCount(CELLS);
    shown.push(await gridSquares(page, caption));
  }

  return shown;
}

test('a four-bar Invent in triplets varies by bar and is kept', async ({ page }) => {
  await setUp(page);

  const [first, second, , fourth] = await bars(page);

  expect(second).not.toEqual(first);
  expect(fourth).toEqual(second);

  const before = await bars(page);

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(BARS);
  await openLane(page, 'arp');
  expect(await bars(page)).toEqual(before);
});

test('its large notes open, play and close, and nothing overflows at 360 px', async ({ page }) => {
  await page.setViewportSize(SMALL_PHONE);
  await setUp(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await tap(page, 'Close sheet');
  await openRoll(page, 'arp');
  await expect(dialog(page).locator('[data-note]')).toHaveCount(CELLS * BARS);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await inDialog(page, 'Play').click();
  await expect(inDialog(page, 'Stop')).toBeVisible();
  await expect(dialog(page).locator('.playhead')).toBeVisible();
  await inDialog(page, 'Stop').click();
  await closeRoll(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
