import { expect, test, type Page } from '@playwright/test';
import {
  closeKey,
  expectSoundOnOnce,
  horizontalOverflow,
  isWide,
  lane,
  NARROW,
  openKey,
  play,
  progressionChips,
  tap,
  watchPage,
} from './helpers.ts';

const UNDO = 'Undo: bring back what was replaced or cleared';
/** Ideas are drawn at random: how often New idea is tapped again for another key and tempo. */
const MOST_TAPS = 3;

watchPage();

/** The key, scale, tempo and time signature as the page shows them. */
async function keyShown(page: Page): Promise<string> {
  if (!(await isWide(page)))
    return (await page.getByRole('button', { name: /▾$/ }).innerText()).trim();

  const chosen = (name: string) => page.getByRole('combobox', { name, exact: true }).inputValue();
  const meter = page
    .getByRole('group', { name: 'Time signature' })
    .getByRole('button', { pressed: true });

  return [
    await chosen('Key'),
    await chosen('Scale'),
    await page.getByText(/^\d+ BPM$/).innerText(),
    await meter.innerText(),
  ].join(' · ');
}

/** Every note the three lanes draw. */
async function lanesShown(page: Page): Promise<string[]> {
  const notes: string[] = [];

  for (const part of ['chords', 'arp', 'bass'] as const) {
    const drawn = await lane(page, part)
      .locator('rect')
      .evaluateAll((rects) =>
        rects.map((rect) =>
          ['data-pitch', 'x', 'data-length'].map((name) => rect.getAttribute(name)).join(' '),
        ),
      );

    notes.push(`${part}: ${drawn.join(', ')}`);
  }

  return notes;
}

/** The empty progression's New idea; the chord buttons have one of their own. */
async function firstIdea(page: Page): Promise<void> {
  await page
    .getByRole('region', { name: 'Your progression' })
    .getByRole('button', { name: 'New idea' })
    .click();
}

/** The stage's line about the idea last drawn. */
function ideaLine(page: Page) {
  return page.getByRole('status').filter({ hasText: /^New idea: / });
}

/** What the page shows of the loop. */
async function loopShown(page: Page) {
  return {
    key: await keyShown(page),
    chords: await progressionChips(page).allInnerTexts(),
    lanes: await lanesShown(page),
  };
}

/** Waits for the loop to sound its first bar, then its second. */
async function expectMovesOnFromBarOne(page: Page): Promise<void> {
  const tiles = progressionChips(page);
  // An idea's loop has at least two chords.
  const bars = await tiles.count();

  // On wide screens the idea's line stands where the position would, so the tile shows the place.
  for (const bar of [1, 2]) {
    if (await isWide(page)) {
      await expect(tiles.nth(bar - 1)).toHaveAttribute('aria-current', 'true');
    } else {
      const position = new RegExp(`^Bar ${String(bar)} of ${String(bars)} · `);

      await expect(page.locator('.play').getByText(position)).toBeVisible();
    }
  }
}

test('rolls another idea while one plays, takes it back and keeps that', async ({ page }) => {
  await page.goto('/');
  await firstIdea(page);
  await play(page);
  await expectMovesOnFromBarOne(page);

  let before;
  let line;
  let taps = 0;

  do {
    before = await loopShown(page);
    line = await ideaLine(page).innerText();
    await tap(page, 'New idea');
    taps += 1;
    // The lanes are drawn a frame after the chords.
    await expect.poll(() => lanesShown(page)).not.toEqual(before.lanes);
  } while (taps < MOST_TAPS && (await keyShown(page)) === before.key);

  expect(await keyShown(page)).not.toBe(before.key);
  // Never the same style twice running, so the line always differs.
  await expect(ideaLine(page)).not.toHaveText(line);
  await expectMovesOnFromBarOne(page);

  await tap(page, UNDO);
  await expect.poll(() => loopShown(page)).toEqual(before);
  await expectSoundOnOnce(page);

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(before.chords.length);
  expect(await loopShown(page)).toEqual(before);
});

test('fits a new idea on the narrowest phone', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await page.goto('/');
  await firstIdea(page);
  await expect(ideaLine(page)).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await openKey(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await closeKey(page);
});
