/** The page to print, opened from the app (the saved loops spec, section 9). */
import { expect, test, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  collectErrors,
  contextCount,
  countAudioContexts,
  onOff,
  play,
  tap,
  watchPage,
} from './helpers.ts';
import { expectMovesOn } from './playhead-helpers.ts';

watchPage();

/** Each roll's part and the notes on it. */
function rolls(page: Page): Promise<{ part: string | null; notes: string[] }[]> {
  return page.locator('svg[data-part]').evaluateAll((drawings) =>
    drawings.map((drawing) => ({
      part: drawing.getAttribute('data-part'),
      notes: [...drawing.querySelectorAll('[data-note]')].map(
        (note) =>
          `${String(note.getAttribute('data-from'))}: ${String(note.getAttribute('data-pitch'))}`,
      ),
    })),
  );
}

test('the page shows the loop while the app plays on', async ({ page }) => {
  await page.goto('/');

  for (const chord of ['C · I', 'Am · vi', 'F · IV', 'G · V']) await tap(page, chord);

  await onOff(page, 'Arp lane').click();
  await onOff(page, 'Bass lane').click();
  await tap(page, 'Menu');
  await tap(page, 'Save this loop');
  await closeDetail(page);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await tap(page, 'Menu');
  await tap(page, 'Export');

  const opening = page.context().waitForEvent('page');

  await page.getByRole('link', { name: 'Open the page' }).click();

  const sheet = await opening;
  const errors = collectErrors(sheet);

  await expect(sheet).toHaveTitle('Loop');
  await expect(sheet.getByRole('heading', { name: 'Loop', exact: true })).toBeVisible();

  const shown = await rolls(sheet);

  expect(shown.map(({ part }) => part)).toEqual(['chords', 'arp', 'bass']);

  for (const { part, notes } of shown) expect(notes.length, String(part)).toBeGreaterThan(0);

  // From here on the page's contexts are counted, over a whole load.
  await countAudioContexts(sheet);
  await sheet.reload();
  await expect(sheet).toHaveTitle('Loop');
  await expect.poll(() => rolls(sheet)).toEqual(shown);
  expect(await contextCount(sheet)).toBe(0);
  expect(errors).toEqual([]);

  await page.bringToFront();
  await expect(button(page, 'Stop')).toBeVisible();
  await expectMovesOn(page, 'chords');
  expect(await contextCount(page)).toBe(1);
});
