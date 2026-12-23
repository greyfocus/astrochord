import { expect, test, type Page } from '@playwright/test';
import {
  button,
  choose,
  closeDetail,
  closeKey,
  contextCount,
  expectChosen,
  expectSoundOnOnce,
  expectTouchTargets,
  horizontalOverflow,
  MAX_CHORDS,
  NARROW,
  openChord,
  openLane,
  switchPart,
  openKey,
  showBorrowed,
  play,
  progressionChips,
  STORAGE_KEY,
  tap,
  watchPage,
} from './helpers.ts';

watchPage();

async function setTempo(page: Page, tempo: number): Promise<void> {
  await page.getByRole('slider').fill(String(tempo));
}

test('picks a key and a scale', async ({ page }) => {
  await page.goto('/');
  await openKey(page);
  await choose(page, 'Key', 'B♭');
  await expect(button(page, 'B♭ · I')).toBeVisible();
  await expect(button(page, 'E♭ · IV')).toBeVisible();
  await choose(page, 'Scale', 'Natural minor');
  // The keys are spelled for the scale: the same pitch is A♭ in major, G♯ in natural minor.
  await expect(
    page.getByLabel('Key', { exact: true }).getByText('G♯', { exact: true }),
  ).toHaveCount(1);
  await expect(button(page, 'B♭m · i')).toBeVisible();
  await closeKey(page);
  await showBorrowed(page);
  await expect(button(page, 'B♭ · I')).toBeVisible();
  expect(await contextCount(page)).toBe(0);
});

test('plays sevenths and borrowed chords', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'Sevenths');
  await tap(page, 'G7 · V7');
  await showBorrowed(page);
  await tap(page, 'Fm7 · iv7');
  await expect(button(page, 'G7 · V7, chord 1')).toBeVisible();
  await expect(button(page, 'Fm7 · iv7, chord 2')).toBeVisible();
  await expect(progressionChips(page)).toHaveCount(2);
  await expectSoundOnOnce(page);
});

test('follows the meter and the tempo', async ({ page }) => {
  await page.goto('/');
  await openKey(page);
  await tap(page, '3/4');
  await expect(button(page, '3/4')).toHaveAttribute('aria-pressed', 'true');
  await closeKey(page);
  await tap(page, 'C · I');
  await tap(page, 'F · IV');
  await play(page);

  const chips = progressionChips(page);

  await expect(chips.nth(0)).toHaveAttribute('aria-current', 'true', { timeout: 1000 });
  await expect(chips.nth(1)).toHaveAttribute('aria-current', 'true', { timeout: 3000 });
  await openKey(page);
  await setTempo(page, 120);
  await expect(page.getByText('120 BPM', { exact: true })).toBeVisible();
  await expectSoundOnOnce(page);
});

test('reorders the progression', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await tap(page, 'F · IV');
  await tap(page, 'G · V');
  await openChord(page, 'G · V, chord 3');
  await tap(page, 'Move G · V earlier');
  await tap(page, 'Move G · V earlier');
  await expect(progressionChips(page)).toHaveText(['G · V', 'C · I', 'F · IV']);
  await expectSoundOnOnce(page);
});

test('finds everything again on the next visit', async ({ page }) => {
  await page.goto('/');
  await openKey(page);
  await choose(page, 'Key', 'B♭');
  await choose(page, 'Scale', 'Natural minor');
  await tap(page, '6/8');
  await setTempo(page, 120);
  await closeKey(page);
  await tap(page, 'Sevenths');
  await tap(page, 'B♭m7 · i7');
  await showBorrowed(page);
  await tap(page, 'G♭maj7 · ♭VImaj7');
  await expectSoundOnOnce(page);

  await page.reload();
  await openKey(page);
  await expectChosen(page, 'Key', 'B♭');
  await expectChosen(page, 'Scale', 'Natural minor');
  await expect(button(page, '6/8')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('120 BPM', { exact: true })).toBeVisible();
  await closeKey(page);
  await expect(button(page, 'Sevenths')).toHaveAttribute('aria-pressed', 'true');
  await expect(progressionChips(page)).toHaveCount(2);
  await expect(button(page, 'B♭m7 · i7, chord 1')).toBeVisible();
  await expect(button(page, 'G♭maj7 · ♭VImaj7, chord 2')).toBeVisible();
  expect(await contextCount(page)).toBe(0);
});

test('opens on the defaults when the save is broken', async ({ page }) => {
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, '{oops');
  }, STORAGE_KEY);
  await page.goto('/');
  await openKey(page);
  await expectChosen(page, 'Key', 'C');
  await expectChosen(page, 'Scale', 'Major');
  await closeKey(page);
  await expect(button(page, 'C · I')).toBeVisible();
  await expect(page.getByText('Start here')).toBeVisible();
});

test('fits a narrow phone with sevenths, sixteen chords and borrowed chords', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await tap(page, 'Sevenths');

  for (let i = 0; i < MAX_CHORDS; i += 1) await tap(page, 'Cmaj7 · Imaj7');
  await openChord(page, 'Cmaj7 · Imaj7, chord 1');
  await expectTouchTargets(page);
  await closeDetail(page);
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await showBorrowed(page);
  await expect(page.getByText(/^Borrowed: taken from/)).toBeVisible();
  await openLane(page, 'chords');
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expectTouchTargets(page);
  await switchPart(page, /^Arp/);
  await expectSoundOnOnce(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await expectTouchTargets(page);
});

test('keeps the key sheet inside a narrow phone, with targets big enough to touch', async ({
  page,
}) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await openKey(page);
  await expect(page.getByRole('heading', { name: 'Key and tempo' })).toBeFocused();
  await expectTouchTargets(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Key and tempo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /▾$/ })).toBeFocused();
});

for (const size of [
  { width: 320, height: 568 },
  { width: 393, height: 852 },
]) {
  test(`keeps Play uncovered by the sheet at ${String(size.width)} by ${String(size.height)}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await tap(page, 'C · I');
    await openKey(page);

    const atPlay = () =>
      button(page, 'Play').evaluate((play) => {
        const box = play.getBoundingClientRect();

        return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === play;
      });

    await expect.poll(atPlay).toBe(true);
    await tap(page, 'Expand sheet');
    await expect.poll(atPlay).toBe(true);
  });
}
