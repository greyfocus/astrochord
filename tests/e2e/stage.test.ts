import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  choose,
  closeDetail,
  closeKey,
  expectSoundOnOnce,
  expectTouchTargets,
  grid,
  horizontalOverflow,
  isWide,
  lane,
  onOff,
  openChord,
  openExplain,
  openKey,
  openLane,
  openSound,
  play,
  progressionChips,
  soundButton,
  tap,
  underSheet,
  watchPage,
} from './helpers.ts';

const AXIS = ['C · I', 'G · V', 'Am · vi', 'F · IV'];
/** The smallest phone the layout is made for. */
const SMALL = { width: 320, height: 568 };

type Opening = readonly [string, () => Promise<void>, 'chords'?];

watchPage();

/** Expects the element wholly on screen, clear of the sheet, with nothing over it. */
async function expectInReach(page: Page, element: Locator): Promise<void> {
  await expect(element).toBeInViewport({ ratio: 1 });
  await expect.poll(() => underSheet(page, element)).toBeLessThanOrEqual(0);
  await element.click({ trial: true });
}

async function addChords(page: Page, ...names: string[]): Promise<void> {
  for (const name of names) await tap(page, name);
}

/** The heading of the open part's notes. */
function partHeading(page: Page) {
  return page.getByRole('heading', { name: 'Arp notes', exact: true });
}

test('goes from the first visit to a playing loop in two taps', async ({ page }) => {
  await page.goto('/');

  const progression = page.getByRole('region', { name: 'Your progression' });

  await expect(progression.getByText('Start here')).toBeVisible();
  await progression.getByRole('button', { name: 'New idea' }).click();
  await expect(progressionChips(page).first()).toBeVisible();
  // An idea's loop has two, four or eight chords.
  const bars = await progressionChips(page).count();

  await expect(page.getByRole('heading', { name: 'Your progression' })).toBeFocused();
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();

  // On wide screens the idea's line stands where the position would, so the tile shows the place.
  if (await isWide(page)) {
    await expect(progressionChips(page).first()).toHaveAttribute('aria-current', 'true');
  } else {
    const position = new RegExp(`^Bar 1 of ${String(bars)} · `);

    await expect(page.locator('.play').getByText(position)).toBeVisible();
  }

  await expectSoundOnOnce(page);
});

test('adds a chord, adds where it can go next from its card and moves that', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'Am · vi', 'C · I');
  await openChord(page, 'Am · vi, chord 1');

  const suggestion = page
    .getByRole('list', { name: 'Strong' })
    .getByRole('button', { name: /^Add / })
    .first();
  const added = (await suggestion.textContent())?.trim() ?? '';

  await suggestion.click();
  await expect(progressionChips(page)).toHaveText(['Am · vi', added, 'C · I']);
  // The card follows the new chord.
  await tap(page, `Move ${added} later`);
  await expect(progressionChips(page)).toHaveText(['Am · vi', 'C · I', added]);
  await expectSoundOnOnce(page);
});

test('opens the arp lane, switches the arp on and changes its order', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');

  const notes = lane(page, 'arp').locator('rect');

  await openLane(page, 'arp');
  await expect(notes).toHaveCount(0);
  await onOff(page, 'Arpeggiator').click();
  await page
    .getByRole('group', { name: 'Order', exact: true })
    .getByRole('button', { name: 'Down', exact: true })
    .click();
  await expect(notes.first()).toBeVisible();

  const [first, second] = await notes.evaluateAll((rects) =>
    rects.map((rect) => Number(rect.getAttribute('data-pitch'))),
  );

  expect(first).toBeGreaterThan(second ?? Infinity);

  const squares = grid(page, 'Arpeggiator, bar 1 of 1').and(page.locator('[data-kind="start"]'));

  // One chord, one bar: the grid's notes are the lane's.
  await expect(squares).toHaveCount(await notes.count());
  await expectSoundOnOnce(page);
});

test('loads the Axis preset and undoes it', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'F · IV');
  await tap(page, 'Presets');
  await page.getByRole('button', { name: /^Axis/ }).click();
  await expect(page.getByText('Loaded "Axis".')).toBeVisible();
  await expect(progressionChips(page)).toHaveText(AXIS);
  await tap(page, 'Undo');
  await expect(progressionChips(page)).toHaveText(['C · I', 'F · IV']);
  await expect(page.getByText('Loaded "Axis".')).toHaveCount(0);
  await expectSoundOnOnce(page);
});

test('changes the key and the tiles follow', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'F · IV');
  await openKey(page);
  await choose(page, 'Key', 'D');
  await closeKey(page);
  await expect(progressionChips(page)).toHaveText(['D · I', 'G · IV']);
  await expectSoundOnOnce(page);
});

test("keeps the arp's notes open when an iPad turns", async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('ipad'), 'only the iPad turns into the wide layout');
  await page.goto('/');
  await tap(page, 'C · I');
  await openLane(page, 'arp');

  const main = page.locator('main');
  const portrait = page.viewportSize() ?? { width: 0, height: 0 };

  await expect(main).toHaveAttribute('data-layout', 'compact');
  await page.setViewportSize({ width: portrait.height, height: portrait.width });
  await expect(main).toHaveAttribute('data-layout', 'wide');
  await expect(page.locator('.part-panel')).toHaveCount(0);
  await expect(page.locator('[data-pane="right"]').locator(partHeading(page))).toBeVisible();
  await expect(onOff(page, 'Arpeggiator')).toBeVisible();
  await expect(lane(page, 'arp')).toHaveAttribute('aria-expanded', 'true');

  await page.setViewportSize(portrait);
  await expect(main).toHaveAttribute('data-layout', 'compact');
  await expect(page.locator('.part-panel').locator(partHeading(page))).toBeVisible();
  await expectSoundOnOnce(page);
});

test('keeps the row in reach with each detail open on the smallest phone', async ({ page }) => {
  await page.setViewportSize(SMALL);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await addChords(page, 'C · I', 'Am · vi', 'F · IV', 'G · V');

  /** Each detail, how to open it and the lane it concerns, which stays under the row. */
  const details: readonly Opening[] = [
    ['chord', () => openChord(page, 'C · I, chord 1'), 'chords'],
    ['progression', () => openExplain(page), 'chords'],
    ['key', () => openKey(page)],
    ['presets', () => tap(page, 'Presets')],
    ['menu', () => tap(page, 'Menu')],
  ];

  for (const [name, open, concerned] of details) {
    await test.step(name, async () => {
      await open();

      for (const chip of await progressionChips(page).all())
        await expectInReach(page, chip.getByRole('button'));

      if (concerned !== undefined) await expectInReach(page, lane(page, concerned));

      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await expectTouchTargets(page);
      await closeDetail(page);
    });
  }

  await expectSoundOnOnce(page);
});

test("a part's panels lie under its lane on the smallest phone", async ({ page }) => {
  await page.setViewportSize(SMALL);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await addChords(page, 'C · I', 'Am · vi', 'F · IV', 'G · V');

  for (const part of ['chords', 'arp', 'bass'] as const)
    for (const open of [openSound, openLane]) {
      // A click scrolls to what it is on first.
      await soundButton(page, part).scrollIntoViewIfNeeded();
      await lane(page, part).scrollIntoViewIfNeeded();

      const before = await page.evaluate(() => window.scrollY);

      await open(page, part);
      await expectInReach(page, lane(page, part));
      await expectInReach(page, soundButton(page, part));
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await expectTouchTargets(page);
      await tap(page, 'Back to the page');
      await expect(page.locator('.part-panel')).toHaveCount(0);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    }
});

test('closes a detail on Escape and returns focus to its tile or lane', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');

  const tile = button(page, 'C · I, chord 1');

  await openChord(page, 'C · I, chord 1');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await expect(tile).toHaveAttribute('aria-expanded', 'false');
  await expect(tile).toBeFocused();

  await openLane(page, 'arp');
  await expect(partHeading(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(partHeading(page)).toHaveCount(0);
  await expect(lane(page, 'arp')).toHaveAttribute('aria-expanded', 'false');
  await expect(lane(page, 'arp')).toBeFocused();
  await expectSoundOnOnce(page);
});
