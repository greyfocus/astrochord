/**
 * Long and fast arpeggios: a four-bar Invent in triplets (the longer arpeggios spec, section 10), and
 * Lift (its spec, section 6).
 */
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

/** The squares of a bar at 1/8, which is shown in sixteenths. */
const SIXTEENTHS = 16;

/** The same chord in every bar, on the first degree. */
const sameChord = (seventh: boolean) => ({
  version: 1,
  progression: Array.from({ length: BARS }, () => ({ degree: 1, borrowed: false, seventh })),
  parts: { chords: { on: true }, arp: { on: false } },
});

async function setUp(page: Page): Promise<void> {
  await openSaved(page, sameChord(false));
  await expect(progressionChips(page)).toHaveCount(BARS);
  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await page.getByRole('combobox', { name: 'More orders' }).selectOption({ label: 'Invent' });
  await tap(page, '4 bars');
  await page.getByRole('combobox', { name: 'Rate' }).selectOption('1/8T');
}

/** The squares of each bar's grid in turn: a bar is shown once its chord has been opened. */
async function bars(page: Page, chord = 'C · I', cells = CELLS): Promise<(string | null)[][]> {
  const shown: (string | null)[][] = [];

  for (let bar = 1; bar <= BARS; bar += 1) {
    const caption = `Arpeggiator, bar ${String(bar)} of ${String(BARS)}`;

    // The chords' sheet takes the card's place and keeps its bar; its row of parts keeps it too.
    await openChord(page, `${chord}, chord ${String(bar)}`);
    await openLane(page, 'chords');
    await switchPart(page, /^Arp/);
    await expect(grid(page, caption)).toHaveCount(cells);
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

test('Lift varies the bars of Up, and switches off while it plays, for good', async ({ page }) => {
  const seventhBars = () => bars(page, 'Cmaj7 · Imaj7', SIXTEENTHS);

  await openSaved(page, sameChord(true));
  await expect(progressionChips(page)).toHaveCount(BARS);
  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await expect(onOff(page, 'Lift')).toHaveCount(0);
  await tap(page, '4 bars');
  await expect(onOff(page, 'Lift')).toHaveAttribute('aria-checked', 'true');

  const [first, second, third, fourth] = await seventhBars();

  expect(second).not.toEqual(first);
  expect(third).not.toEqual(second);
  expect(third).not.toEqual(first);
  expect(fourth).toEqual(second);

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(BARS);
  await openLane(page, 'arp');
  await expect(onOff(page, 'Lift')).toHaveAttribute('aria-checked', 'true');
  expect(await seventhBars()).toEqual([first, second, third, second]);

  await tap(page, 'Play');
  await onOff(page, 'Lift').click();
  await tap(page, 'Stop');
  await expect(onOff(page, 'Lift')).toHaveAttribute('aria-checked', 'false');
  expect(await seventhBars()).toEqual([first, first, first, first]);

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(BARS);
  await openLane(page, 'arp');
  await expect(onOff(page, 'Lift')).toHaveAttribute('aria-checked', 'false');
  expect(await seventhBars()).toEqual([first, first, first, first]);
});
