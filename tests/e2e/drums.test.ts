/** The drums in every browser (the drum spec, section 12). */
import { expect, test, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  horizontalOverflow,
  lane,
  NARROW,
  onOff,
  openLane,
  play,
  PLAYING_WAIT,
  progressionChips,
  tap,
  watchPage,
} from './helpers.ts';
import { expectMovesOn } from './playhead-helpers.ts';

watchPage();

const CHORDS = ['C · I', 'Am · vi', 'F · IV', 'G · V'];
const OFF_NOTE = 'Off · tap to add drums';
/** Kick 5 of 16 as the grid strikes it: a letter to a cell, loud or normal. */
const BENT_KICK = 'l...l..n..n..n..';

const drums = (page: Page) => onOff(page, 'Drums lane');
const beat = (page: Page) => page.getByRole('combobox', { name: 'Beat' });
const more = (page: Page) => page.getByRole('button', { name: /^More/ });
const drumGrid = (page: Page) => page.locator('figure[data-part="drums"]');

/** The kick's row of the grid, a letter to a cell. */
function kickRow(page: Page): Promise<string> {
  return drumGrid(page)
    .locator('[data-drum="kick"] .cell')
    .evaluateAll((cells) =>
      cells.map((cell) => (cell.getAttribute('data-strength') ?? '.').charAt(0)).join(''),
    );
}

/** Which cell of the kick's row is marked as sounding; -1 with none. */
function markedCell(page: Page): Promise<number> {
  return drumGrid(page)
    .locator('[data-drum="kick"] .cell')
    .evaluateAll((cells) => cells.findIndex((cell) => cell.hasAttribute('aria-current')));
}

async function expectCellMovesOn(page: Page): Promise<void> {
  await expect.poll(() => markedCell(page), { timeout: PLAYING_WAIT }).toBeGreaterThanOrEqual(0);

  const before = await markedCell(page);

  await expect
    .poll(
      async () => {
        const now = await markedCell(page);

        return now >= 0 && now !== before;
      },
      { timeout: PLAYING_WAIT },
    )
    .toBe(true);
}

/** Four chords, and the drums switched on from their lane with Bossa and the kick bent. */
async function addBentBossa(page: Page): Promise<void> {
  await page.goto('/');

  for (const chord of CHORDS) await tap(page, chord);

  await expect(drums(page)).toHaveAttribute('aria-checked', 'false');
  await expect(lane(page, 'drums')).toContainText(OFF_NOTE);
  await openLane(page, 'drums');
  await onOff(page, 'Drums').click();
  await beat(page).selectOption({ label: 'Bossa' });
  await more(page).click();
  await page
    .getByRole('group', { name: 'Kick', exact: true })
    .getByRole('combobox', { name: 'Hits' })
    .selectOption({ label: '5 of 16' });
  await expect.poll(() => kickRow(page)).toBe(BENT_KICK);
}

/** The bent Bossa, in the open panel, as after a reload or an Undo. */
async function expectBentBossa(page: Page): Promise<void> {
  await expect(drums(page)).toHaveAttribute('aria-checked', 'true');
  await openLane(page, 'drums');
  await expect(beat(page).locator('option:checked')).toHaveText('Bossa');
  await expect(more(page)).toContainText('Kick 5 of 16');
  await expect.poll(() => kickRow(page)).toBe(BENT_KICK);
}

test('switches the drums on, bends the kick, plays, and finds it all after a reload', async ({
  page,
}) => {
  await addBentBossa(page);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await expectCellMovesOn(page);
  await closeDetail(page);
  await expectMovesOn(page, 'drums');
  await tap(page, 'Stop');
  await page.reload();
  await expect(progressionChips(page)).toHaveCount(CHORDS.length);
  await expectBentBossa(page);
});

test('New idea brings drums, and Undo takes them away', async ({ page }) => {
  await addBentBossa(page);
  await onOff(page, 'Drums').click();
  await closeDetail(page);
  await expect(drums(page)).toHaveAttribute('aria-checked', 'false');
  await page.locator('#chord-buttons').getByRole('button', { name: 'New idea' }).click();
  await expect(drums(page)).toHaveAttribute('aria-checked', 'true');
  await expect(lane(page, 'drums').locator('path[data-part]').first()).toBeAttached();
  await tap(page, 'Undo: bring back what was replaced or cleared');
  await expect(drums(page)).toHaveAttribute('aria-checked', 'false');
  await expect(lane(page, 'drums')).toContainText(OFF_NOTE);
  await drums(page).click();
  await expectBentBossa(page);
});

test('saves, opens and prints a loop with drums', async ({ page }) => {
  await addBentBossa(page);
  await closeDetail(page);
  await tap(page, 'Menu');
  await tap(page, 'Save this loop');
  await closeDetail(page);
  await drums(page).click();
  await expect(drums(page)).toHaveAttribute('aria-checked', 'false');
  await tap(page, 'Menu');
  await page.getByRole('button', { name: /^Your loops/ }).click();
  await tap(page, 'Open Loop');
  await expect(page.getByText('Opened "Loop".')).toBeVisible();
  await closeDetail(page);
  await expectBentBossa(page);
  await closeDetail(page);
  await tap(page, 'Menu');
  await tap(page, 'Export');

  const opening = page.context().waitForEvent('page');

  await page.getByRole('link', { name: 'Open the page' }).click();

  const sheet = await opening;
  const roll = sheet.locator('svg[data-part="drums"]');

  await expect(roll).toBeVisible();
  await expect(roll.locator('[data-note]').first()).toBeAttached();
});

test('the drums’ panel fits the narrowest phone', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising panel: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await addBentBossa(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
