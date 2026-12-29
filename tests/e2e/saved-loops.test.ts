/** Saved loops and their backup (the saved loops spec, section 9). */
import { expect, test, type Page } from '@playwright/test';
import {
  button,
  choose,
  closeDetail,
  closeKey,
  expectChosen,
  expectTouchTargets,
  horizontalOverflow,
  lane,
  NARROW,
  onOff,
  openKey,
  openSound,
  progressionChips,
  tap,
  watchPage,
} from './helpers.ts';

watchPage();

const CHORDS = ['C · I', 'Am · vi', 'F · IV', 'G · V'];

async function openWithChords(page: Page): Promise<void> {
  await page.goto('/');

  for (const chord of CHORDS) await tap(page, chord);
}

async function openLoops(page: Page): Promise<void> {
  await tap(page, 'Menu');
  await page.getByRole('button', { name: /^Your loops/ }).click();
  await expect(page.getByRole('heading', { name: 'Your loops', exact: true })).toBeVisible();
}

/** Saves from the menu, which opens Your loops, and closes it. */
async function save(page: Page, name: string): Promise<void> {
  await tap(page, 'Menu');
  await tap(page, 'Save this loop');
  await expect(page.getByText(`Saved as "${name}".`)).toBeVisible();
  await closeDetail(page);
}

const rowNames = (page: Page) => page.locator('li h3');

/** The pitches drawn on the chords' lane. */
function chordPitches(page: Page): Promise<(string | null)[]> {
  return lane(page, 'chords')
    .locator('rect')
    .evaluateAll((rects) => rects.map((rect) => rect.getAttribute('data-pitch')));
}

/** What the test changes and the saved loop brings back: the key, the lanes and a level. */
async function expectLoop(
  page: Page,
  loop: { key: string; level: string; bass: boolean; pitches: (string | null)[] },
): Promise<void> {
  await openKey(page);
  await expectChosen(page, 'Key', loop.key);
  await closeKey(page);
  await expect(onOff(page, 'Bass lane')).toHaveAttribute('aria-checked', String(loop.bass));
  await expect.poll(() => chordPitches(page)).toEqual(loop.pitches);
  await openSound(page, 'chords');
  await expect(page.getByRole('slider', { name: 'Level' })).toHaveValue(loop.level);
  await closeDetail(page);
}

test('a saved loop comes back after a reload, and Undo brings the change back', async ({
  page,
}) => {
  await openWithChords(page);
  await save(page, 'Loop');

  const pitches = await chordPitches(page);

  await openSound(page, 'chords');

  const level = await page.getByRole('slider', { name: 'Level' }).inputValue();

  await page.getByRole('slider', { name: 'Level' }).fill('40');
  await closeDetail(page);
  await openKey(page);
  await choose(page, 'Key', 'D');
  await closeKey(page);
  await onOff(page, 'Bass lane').click();
  await expect.poll(() => chordPitches(page)).not.toEqual(pitches);

  const changed = { key: 'D', level: '40', bass: true, pitches: await chordPitches(page) };

  expect(level).not.toBe(changed.level);
  await page.reload();
  await expect(progressionChips(page)).toHaveCount(CHORDS.length);
  await openLoops(page);
  await tap(page, 'Open Loop');
  await expect(page.getByText('Opened "Loop".')).toBeVisible();
  await closeDetail(page);
  await expectLoop(page, { key: 'C', level, bass: false, pitches });
  await tap(page, 'Undo');
  await expectLoop(page, changed);
});

test('a backup restores the loops to an empty browser', async ({ page }) => {
  // A browser that can share files shares the backup on a touch device, and nothing downloads.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'canShare', {
      configurable: true,
      value: undefined,
    });
  });
  await openWithChords(page);
  await save(page, 'Loop');
  await tap(page, 'C · I');
  await save(page, 'Loop 2');
  await openLoops(page);
  await expect(rowNames(page)).toHaveText(['Loop 2', 'Loop']);

  const downloading = page.waitForEvent('download');

  await tap(page, 'Back up to a file');

  const backup = await (await downloading).path();

  await expect(page.getByText('Backed up 2 loops.')).toBeVisible();
  await page.evaluate(() => {
    window.localStorage.clear();
  });
  await page.reload();
  await openLoops(page);
  await expect(rowNames(page)).toHaveCount(0);

  const choosing = page.waitForEvent('filechooser');

  await tap(page, 'Restore from a file');
  await (await choosing).setFiles(backup);
  await expect(page.getByText('Added 2 loops.')).toBeVisible();
  await expect(rowNames(page)).toHaveText(['Loop 2', 'Loop']);
});

test('the menu and Your loops fit a narrow phone', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWithChords(page);

  const expectFits = async (): Promise<void> => {
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await expectTouchTargets(page);
  };

  await tap(page, 'Menu');

  for (const entry of [/^Save this loop$/, /^Your loops/, /^Export$/]) {
    await expect(page.getByRole('button', { name: entry })).toBeVisible();
  }

  await expectFits();
  await tap(page, 'Save this loop');
  await expect(page.getByText('Saved as "Loop".')).toBeVisible();
  await expectFits();
  await tap(page, 'Rename Loop');
  await expect(button(page, 'Save name Loop')).toBeVisible();
  await expectFits();
});

test('the Enter that an input method takes saves no name', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can be given a composition, through CDP');

  await openWithChords(page);
  await tap(page, 'Menu');
  await tap(page, 'Save this loop');
  await tap(page, 'Rename Loop');

  const field = page.getByRole('textbox', { name: 'New name for Loop' });

  await expect(field).toBeFocused();

  const input = await page.context().newCDPSession(page);

  await input.send('Input.imeSetComposition', {
    text: 'ねこ',
    selectionStart: 2,
    selectionEnd: 2,
  });
  await expect(field).toHaveValue('ねこ');
  await input.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: 'Process',
    code: 'Enter',
    windowsVirtualKeyCode: 229,
  });
  await input.send('Input.insertText', { text: '猫' });
  await expect(field).toHaveValue('猫');
  await expect(rowNames(page)).toHaveCount(0);

  await page.keyboard.press('Enter');
  await expect(field).toHaveCount(0);
  await expect(rowNames(page)).toHaveText(['猫']);
});
