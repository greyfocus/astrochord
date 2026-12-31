import { expect, test, type Page } from '@playwright/test';
import { button, collectErrors, isWide, lane, play, progressionChips, tap } from './helpers.ts';
import { loopShown } from './loop-helpers.ts';

const UNDO = 'Undo: bring back what was replaced or cleared';
const OFF_PARTS = ['arp', 'bass', 'drums'] as const;

/** The home note, tempo and time signature of a first visit, where each layout shows them. */
async function expectFirstVisit(page: Page): Promise<void> {
  await expect(progressionChips(page)).toHaveCount(0);

  if (await isWide(page)) {
    await expect(page.getByRole('combobox', { name: 'Key', exact: true })).toHaveValue('C');
    await expect(page.getByText('96 BPM', { exact: true })).toBeVisible();
  } else {
    await expect(button(page, 'C major · 96 · 4/4 ▾')).toBeVisible();
  }

  await expect(lane(page, 'chords')).not.toContainText('Off');

  for (const part of OFF_PARTS) await expect(lane(page, part)).toContainText('Off');

  await expect(button(page, 'Clear all')).toBeDisabled();
}

test('clears a playing idea to a first visit, after a reload too', async ({ page }) => {
  const errors = collectErrors(page);

  await page.goto('/');
  await expectFirstVisit(page);
  await page.locator('#chord-buttons').getByRole('button', { name: 'New idea' }).click();
  await play(page);
  await tap(page, 'Clear all');
  await expect(button(page, 'Play')).toBeDisabled();
  await expectFirstVisit(page);
  await page.reload();
  await expectFirstVisit(page);
  expect(errors).toEqual([]);
});

test('Undo brings the idea back, its key, tempo and every part', async ({ page }) => {
  await page.goto('/');
  await page.locator('#chord-buttons').getByRole('button', { name: 'New idea' }).click();
  await expect(progressionChips(page)).not.toHaveCount(0);

  const idea = await loopShown(page);

  await tap(page, 'Clear all');
  await expectFirstVisit(page);
  await tap(page, UNDO);
  await expect.poll(() => loopShown(page)).toEqual(idea);
});
