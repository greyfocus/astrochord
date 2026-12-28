import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  expectTouchTargets,
  horizontalOverflow,
  openLane,
  openSaved,
  PLAYING_WAIT,
  play,
  tap,
  watchPage,
} from './helpers.ts';

const UNDO = 'Undo: bring back what was replaced or cleared';
const PRESSES = 5;

watchPage();

/** Four chords and an arpeggio, saved before there were shapes. */
const LOOP = {
  version: 1,
  progression: [1, 5, 6, 4].map((degree) => ({ degree, borrowed: false, seventh: false })),
  parts: { arp: { on: true } },
};

function shape(page: Page, name: string): Locator {
  return page
    .getByRole('group', { name: 'Shape', exact: true })
    .getByRole('button', { name, exact: true });
}

function slider(page: Page, name: string): Locator {
  return page.getByRole('slider', { name, exact: true });
}

/** Which square of the step grid is marked as sounding; it moves on while the loop plays. */
function here(page: Page): Promise<number> {
  return page
    .locator('figure .cell')
    .evaluateAll((cells) => cells.findIndex((cell) => cell.hasAttribute('aria-current')));
}

async function expectMovesOn(page: Page): Promise<void> {
  await expect.poll(() => here(page), { timeout: PLAYING_WAIT }).toBeGreaterThanOrEqual(0);

  const before = await here(page);

  await expect.poll(() => here(page), { timeout: PLAYING_WAIT }).not.toBe(before);
}

test('a part is shaped by name and by hand while it plays, and keeps it', async ({ page }) => {
  await openSaved(page, LOOP);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await openLane(page, 'arp');
  await expect(shape(page, 'Natural')).toHaveAttribute('aria-pressed', 'true');

  await shape(page, 'Long tail').click();
  await expect(shape(page, 'Long tail')).toHaveAttribute('aria-pressed', 'true');
  await expect(slider(page, 'Release')).toHaveCount(0);

  await shape(page, 'Custom').click();

  const release = slider(page, 'Release');
  const longTail = await release.getAttribute('aria-valuetext');

  await release.focus();

  for (let i = 0; i < PRESSES; i += 1) await page.keyboard.press('ArrowRight');

  const changed = await release.getAttribute('aria-valuetext');

  expect(changed).not.toBe(longTail);
  await expectMovesOn(page);
  await expectTouchTargets(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await page.reload();
  await openLane(page, 'arp');
  await expect(shape(page, 'Custom')).toHaveAttribute('aria-pressed', 'true');
  await expect(release).toHaveAttribute('aria-valuetext', changed ?? '');

  await shape(page, 'Natural').click();
  await expect(release).toHaveCount(0);
});

test('a new idea makes a shaped part Natural, and Undo brings the shape back', async ({ page }) => {
  await openSaved(page, LOOP);
  await openLane(page, 'chords');
  await shape(page, 'Soft').click();
  await closeDetail(page);

  await page.getByRole('button', { name: 'New idea' }).first().click();
  await openLane(page, 'chords');
  await expect(shape(page, 'Natural')).toHaveAttribute('aria-pressed', 'true');
  await closeDetail(page);

  await tap(page, UNDO);
  await openLane(page, 'chords');
  await expect(shape(page, 'Soft')).toHaveAttribute('aria-pressed', 'true');
});
