/** Swing in every browser (the drum spec, section 12). */
import { expect, test, type Page } from '@playwright/test';
import {
  button,
  choose,
  closeDetail,
  closeKey,
  expectChosen,
  onOff,
  openKey,
  openLane,
  play,
  tap,
  watchPage,
} from './helpers.ts';
import { expectMovesOn } from './playhead-helpers.ts';

watchPage();

const CHORDS = ['C · I', 'Am · vi', 'F · IV', 'G · V'];
const UNDER_GRID =
  'Swing 62%: the even steps play late. Enter the notes as shown and set the same swing.';
const ON_PAPER = 'Swing 62%: enter these on a straight grid and set the same swing.';

/** Four chords and Boom bap, whose kick and snare have notes between two eighths. */
async function addBoomBap(page: Page): Promise<void> {
  await page.goto('/');

  for (const chord of CHORDS) await tap(page, chord);

  await openLane(page, 'drums');
  await onOff(page, 'Drums').click();
  await page.getByRole('combobox', { name: 'Beat' }).selectOption({ label: 'Boom bap' });
  await closeDetail(page);
}

async function setSwing(page: Page, option: string): Promise<void> {
  await openKey(page);
  await choose(page, 'Swing', option);
  await expectChosen(page, 'Swing', option);
  await closeKey(page);
}

test('keeps the swing through a reload and says it under the drum grid', async ({ page }) => {
  await addBoomBap(page);
  await setSwing(page, '62%');
  await page.reload();
  await openKey(page);
  await expectChosen(page, 'Swing', '62%');
  await closeKey(page);
  await openLane(page, 'drums');
  await expect(page.getByText(UNDER_GRID)).toBeVisible();
});

test('saves, opens and prints a swung loop', async ({ page }) => {
  await addBoomBap(page);
  await setSwing(page, '62%');
  await tap(page, 'Menu');
  await tap(page, 'Save this loop');
  await expect(page.locator('li', { hasText: 'Swing 62%' })).toBeVisible();
  await closeDetail(page);
  await setSwing(page, 'Off');
  await tap(page, 'Menu');
  await page.getByRole('button', { name: /^Your loops/ }).click();
  await tap(page, 'Open Loop');
  await expect(page.getByText('Opened "Loop".')).toBeVisible();
  await closeDetail(page);
  await openKey(page);
  await expectChosen(page, 'Swing', '62%');
  await closeKey(page);
  await tap(page, 'Menu');
  await tap(page, 'Export');

  const opening = page.context().waitForEvent('page');

  await page.getByRole('link', { name: 'Open the page' }).click();

  const sheet = await opening;

  await expect(sheet.getByText('· Swing 62% ·')).toBeVisible();
  await expect(sheet.getByText(ON_PAPER)).toBeVisible();
});

test('plays on when the swing changes', async ({ page }) => {
  await addBoomBap(page);
  await play(page);
  await expectMovesOn(page, 'drums');

  for (const option of ['62%', '54%', 'Off']) {
    await setSwing(page, option);
    await expectMovesOn(page, 'drums');
  }

  await expect(button(page, 'Stop')).toBeVisible();
});
