import { expect, test } from '@playwright/test';
import {
  button,
  closeDetail,
  closeKey,
  expectSoundOnOnce,
  onOff,
  openKey,
  progressionChips,
  tap,
  watchPage,
} from './helpers.ts';

const UNDO = 'Undo: bring back what was replaced or cleared';

watchPage();

test('plays a preset in its style, takes it back, and rolls in that style', async ({ page }) => {
  await page.goto('/');

  for (const chord of ['C · I', 'F · IV']) await tap(page, chord);

  await tap(page, 'Presets');
  await expect(onOff(page, 'Play it in its style')).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('group', { name: 'Style' }).getByRole('button', { name: 'Jazz' }).click();
  await page.getByRole('button', { name: /^Turnaround/ }).click();
  await closeDetail(page);
  await openKey(page);
  await expect(page.getByText('136 BPM', { exact: true })).toBeVisible();
  await closeKey(page);
  await tap(page, UNDO);
  await expect(progressionChips(page)).toHaveText(['C · I', 'F · IV']);

  await tap(page, 'Presets');
  await tap(page, 'New Jazz idea');
  await expect(page.getByText(/^New idea: (Walking trio|Jazz waltz)\.$/).first()).toBeAttached();
  await expect(button(page, 'New Jazz idea')).toBeFocused();
  await expectSoundOnOnce(page);
});
