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
/** A seed for the app's randomness, so that the same ideas come every time. */
const SEED = 1;
/** More than the ideas it takes to draw both chord kinds and loops of two lengths. */
const MOST_IDEAS = 20;
const FEWEST_IDEAS = 6;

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

/** Every note the lanes draw. The drums' are drawn together, as a path for each strength. */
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

  const drums = await lane(page, 'drums')
    .locator('path[data-part]')
    .evaluateAll((paths) =>
      paths.map((path) => ['data-strength', 'd'].map((name) => path.getAttribute(name)).join(' ')),
    );

  notes.push(`drums: ${drums.join(', ')}`);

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

test('keeps New idea under the finger, idea after idea', async ({ page }) => {
  await page.addInitScript((seed) => {
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      (array as unknown as Uint32Array)[0] = seed;

      return array;
    };
  }, SEED);
  await page.goto('/');
  await firstIdea(page);

  const buttons = page.locator('#chord-buttons');
  const idea = buttons.getByRole('button', { name: 'New idea' });
  const kind = buttons
    .getByRole('group', { name: 'Chords', exact: true })
    .getByRole('button', { pressed: true });
  const kinds = new Set<string>();
  const lengths = new Set<number>();

  // Clear of the play bar, which lies over the foot of a phone's screen.
  await idea.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });

  const at = await idea.boundingBox();

  if (at === null) throw new Error('New idea is not shown');

  for (let taps = 0; taps < FEWEST_IDEAS || kinds.size < 2 || lengths.size < 2; taps += 1) {
    expect(taps).toBeLessThan(MOST_IDEAS);

    const lanes = await lanesShown(page);
    const line = await ideaLine(page).innerText();

    // One spot, as a finger that stays where it is.
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await expect(ideaLine(page)).not.toHaveText(line);
    // The lanes and the chord buttons are drawn a frame after the chords.
    await expect.poll(() => lanesShown(page)).not.toEqual(lanes);
    expect((await idea.boundingBox())?.y).toBeCloseTo(at.y, 0);
    kinds.add(await kind.innerText());
    lengths.add(await progressionChips(page).count());
  }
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
