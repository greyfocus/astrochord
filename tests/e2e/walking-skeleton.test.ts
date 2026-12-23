import { expect, test, type Page } from '@playwright/test';
import {
  collectErrors,
  contextCount,
  countAudioContexts,
  horizontalOverflow,
  MAX_CHORDS,
  button,
  clearProgression,
  openChord,
  play,
  progressionChips,
  tap,
} from './helpers.ts';

async function addChords(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) await tap(page, 'C · I');
}

let errors: string[] = [];
let expectedContexts = 1;

test.beforeEach(async ({ page }) => {
  expectedContexts = 1;
  errors = collectErrors(page);
  await countAudioContexts(page);
  await page.goto('/');
});

test.afterEach(async ({ page }) => {
  await expect(page.getByText('Sound on.')).toBeVisible();
  expect(await contextCount(page)).toBe(expectedContexts);
  expect(errors).toEqual([]);
});

test('taps chords, then loops and stops them', async ({ page }) => {
  await tap(page, 'C · I');
  await tap(page, 'F · IV');
  await tap(page, 'G · V');
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __context: AudioContext }).__context.state),
    )
    .toBe('running');

  const chips = progressionChips(page);

  await expect(chips).toHaveCount(3);
  await expect(page.getByText('Sound on.')).toBeVisible();
  await play(page);
  await expect(chips.nth(0)).toHaveAttribute('aria-current', 'true', { timeout: 1000 });
  await expect(chips.nth(1)).toHaveAttribute('aria-current', 'true', { timeout: 4000 });
  await tap(page, 'Stop');
  await expect(progressionChips(page).and(page.locator('[aria-current="true"]'))).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
});

test('fills, removes and clears the progression', async ({ page }) => {
  // The diatonic row only: the borrowed buttons are dashed, and [aria-expanded]
  // excludes the progression tiles.
  const palette = page.locator('button[data-function]:not([data-borrowed], [aria-expanded])');

  await addChords(page, MAX_CHORDS);
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(palette).toHaveCount(7);

  await expect(page.getByText('Full: remove a chord to add more.')).toBeVisible();
  await palette.first().click();
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await openChord(page, 'C · I, chord 1');
  await tap(page, 'Remove C · I, chord 1');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS - 1);
  await expect(page.getByText('Full: remove a chord to add more.')).toHaveCount(0);

  await expect(page.getByText('Tap to hear it and add it to the end.')).toBeVisible();
  await clearProgression(page);
  await expect(page.getByText('Start here')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
});

test('fits a narrow phone with sixteen chords', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await addChords(page, MAX_CHORDS);

  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(page.getByText('Full: remove a chord to add more.')).toBeVisible();
  await expect(page.getByText('Sound on.')).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

test('edits the progression while it plays', async ({ page }) => {
  const chips = progressionChips(page);

  await tap(page, 'C · I');
  await tap(page, 'F · IV');
  await tap(page, 'G · V');
  await play(page);
  await expect(chips.nth(0)).toHaveAttribute('aria-current', 'true', { timeout: 1000 });
  await tap(page, 'Am · vi');
  await expect(chips).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await chips.and(page.locator('[aria-current="true"]')).getByRole('button').click();
  await page.getByRole('button', { name: /^Remove / }).click();
  await expect(chips).toHaveCount(3);
  await expect(progressionChips(page).and(page.locator('[aria-current="true"]'))).toHaveCount(1);
  await clearProgression(page);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(progressionChips(page).and(page.locator('[aria-current="true"]'))).toHaveCount(0);
  await expect(chips).toHaveCount(0);
});

test('says when the sound is paused and wakes on a tap', async ({ page }) => {
  await tap(page, 'C · I');
  await expect(page.getByText('Sound on.')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __context: AudioContext }).__context.suspend());
  await expect(page.getByText('Sound is paused. Tap a chord or Play to wake it.')).toBeVisible();
  await tap(page, 'F · IV');
  await expect(page.getByText('Sound on.')).toBeVisible();
});

test('rebuilds the audio when the context stays dead after a tap', async ({ page }) => {
  expectedContexts = 2;
  await tap(page, 'C · I');
  await expect(page.getByText('Sound on.')).toBeVisible();
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  // Like Safari after the page returns: suspended, and a resume that never settles.
  await page.evaluate(async () => {
    const context = (window as unknown as { __context: AudioContext }).__context;

    await context.suspend();
    context.resume = () => new Promise<void>(() => undefined);
  });
  // The page has heard of it: a tap sooner than that can find WebKit still going.
  await expect(page.getByText('Sound is paused. Tap a chord or Play to wake it.')).toBeVisible();
  // Stop shows for a moment only, too short to look for from outside: the page notes each label.
  await button(page, 'Stop').evaluate((element) => {
    const labels: string[] = [];

    (window as unknown as { __labels: string[] }).__labels = labels;
    new MutationObserver(() => labels.push(element.textContent.trim())).observe(element, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  });
  await tap(page, 'Stop');
  await play(page);
  // Play first starts on the dead context; only the drop, after the probe, ends it.
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __labels: string[] }).__labels))
    .toEqual(['Play', 'Stop', 'Play']);
  expect(await contextCount(page)).toBe(1);
  await expect(button(page, 'Play')).toBeVisible();
  await expect(page.getByText('Sound is paused. Tap a chord or Play to wake it.')).toBeVisible();
  await play(page);
  await expect(page.getByText('Sound on.')).toBeVisible();
  await expect(button(page, 'Stop')).toBeVisible();
});

test('Space starts and stops the loop', async ({ page }) => {
  await tap(page, 'C · I');
  // A click leaves focus on the button in some browsers, and Space is then the button's.
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page.keyboard.press(' ');
  await expect(button(page, 'Stop')).toBeVisible();
  await page.keyboard.press(' ');
  await expect(button(page, 'Play')).toBeVisible();
});
