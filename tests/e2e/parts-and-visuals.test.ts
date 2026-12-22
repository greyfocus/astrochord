import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  closeKey,
  contextCount,
  expectSoundOnOnce,
  expectTouchTargets,
  grid,
  horizontalOverflow,
  MAX_CHORDS,
  NARROW,
  open,
  openKey,
  play,
  PLAYING_WAIT,
  STORAGE_KEY,
  tap,
  watchPage,
} from './helpers.ts';

const SIXTEENTHS_PER_BAR = 16;
const TWELVE_STEPS = 12;
const FIFTH_SQUARE = 4;
const THREE_HITS = 3;
const SIXTEEN_STEP_HITS = '5 of 16';

watchPage();

function field(details: Locator, label: string): Locator {
  return details.getByRole('combobox', { name: label, exact: true });
}

function toggle(details: Locator, group: string, name: string): Locator {
  return details
    .getByRole('group', { name: group, exact: true })
    .getByRole('button', { name, exact: true });
}

function noteLines(page: Page): Locator {
  return page.getByRole('region', { name: 'Notes' }).getByRole('listitem');
}

test('voices the chords three ways', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await tap(page, 'F · IV');
  await expect(noteLines(page).nth(0)).toHaveText('C · I: C3 E3 G3');
  await expect(noteLines(page).nth(1)).toHaveText('F · IV: C3 F3 A3');

  const chords = await open(page, 'Chord part');

  await toggle(chords, 'Voicing', 'Spread').click();
  await expect(noteLines(page).nth(0)).toHaveText('C · I: C2 C3 E3 G3');
  await button(page, 'Voice leading').click();
  await expect(button(page, 'Voice leading')).toHaveAttribute('aria-pressed', 'false');
  await expect(noteLines(page).nth(1)).toHaveText('F · IV: F2 F3 A3 C4');
  await expectSoundOnOnce(page);
});

test('shows a pattern on the grid and keeps it across meters', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');

  const chords = await open(page, 'Chord part');

  await field(chords, 'Rhythm').selectOption({ label: 'Boom-chick' });

  const cells = grid(page, 'Chord part, bar 1 of 1');

  await expect(cells.nth(0)).toHaveText('C3');
  await expect(cells.nth(FIFTH_SQUARE)).toHaveText('E3 G3');
  await openKey(page);
  await tap(page, '3/4');
  await closeKey(page);
  await expect(cells).toHaveCount(TWELVE_STEPS);
  await expect(field(chords, 'Rhythm')).toHaveValue('Boom-chick');
  await expectSoundOnOnce(page);
});

test('plays the arpeggiator and lights both parts', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');

  const arp = await open(page, 'Arpeggiator');
  const arpCells = grid(page, 'Arpeggiator, bar 1 of 1');

  await expect(arpCells).toHaveCount(0);
  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await toggle(arp, 'Rate', '1/16').click();

  await expect(arpCells.and(page.locator('[data-kind="start"]'))).toHaveCount(SIXTEENTHS_PER_BAR);
  await play(page);
  await expect(page.locator('.cell[aria-current="step"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expect(page.locator('.key[data-lit~="arp"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expect(page.locator('.key[data-lit~="chords"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expect(page.locator('line.playhead')).toBeAttached({ timeout: PLAYING_WAIT });
  await expectSoundOnOnce(page);
});

test('changes a sound while playing', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await play(page);
  await expectSoundOnOnce(page);

  const chords = await open(page, 'Chord part');

  await field(chords, 'Sound').selectOption({ label: 'Soft pad' });
  await expect(field(chords, 'Sound')).toHaveValue('Soft pad');
  await expect(page.locator('.key[data-lit~="chords"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expectSoundOnOnce(page);
});

test('finds the parts again on the next visit', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');

  const chords = await open(page, 'Chord part');

  await toggle(chords, 'Voicing', 'Spread').click();
  await field(chords, 'Rhythm').selectOption({ label: 'Boom-chick' });
  await field(chords, 'Sound').selectOption({ label: 'Soft pad' });

  const arp = await open(page, 'Arpeggiator');

  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await field(arp, 'Mode').selectOption({ label: 'Pedal' });
  await toggle(arp, 'Octaves', '2').click();

  await expectSoundOnOnce(page);
  await page.reload();

  const chordsAgain = await open(page, 'Chord part');
  const arpAgain = await open(page, 'Arpeggiator');

  await expect(toggle(chordsAgain, 'Voicing', 'Spread')).toHaveAttribute('aria-pressed', 'true');
  await expect(field(chordsAgain, 'Rhythm')).toHaveValue('Boom-chick');
  await expect(field(chordsAgain, 'Sound')).toHaveValue('Soft pad');
  await expect(arpAgain.getByRole('button', { name: 'Arpeggiator', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(field(arpAgain, 'Mode')).toHaveValue('Pedal');
  await expect(toggle(arpAgain, 'Octaves', '2')).toHaveAttribute('aria-pressed', 'true');
  expect(await contextCount(page)).toBe(0);
});

test('replaces a saved sound the engine lacks and says so', async ({ page }) => {
  await page.addInitScript((key) => {
    window.localStorage.setItem(
      key,
      JSON.stringify({ version: 1, parts: { chords: { sound: 'harpsichord' } } }),
    );
  }, STORAGE_KEY);
  await page.goto('/');
  await expect(
    page.getByText("Your saved sound isn't available, so the chord part uses Electric piano."),
  ).toBeVisible();

  const chords = await open(page, 'Chord part');

  await expect(field(chords, 'Sound')).toHaveValue('Electric piano');
});

test('fits a narrow phone with every part section open', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await page.goto('/');
  await tap(page, 'Sevenths');

  for (let i = 0; i < MAX_CHORDS; i += 1) await tap(page, 'Cmaj7 · Imaj7');

  const chords = await open(page, 'Chord part');

  await toggle(chords, 'Voicing', 'Spread').click();

  const arp = await open(page, 'Arpeggiator');

  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await toggle(arp, 'Octaves', '3').click();
  await arp.getByRole('combobox', { name: 'Mode', exact: true }).selectOption({ label: 'Invent' });
  await expect(arp.getByRole('textbox', { name: 'Seed' })).toBeVisible();
  await toggle(arp, 'Rate', '1/16').click();
  await field(arp, 'Hits').selectOption({ label: SIXTEEN_STEP_HITS });
  await expect(arp.getByRole('img', { name: /^Plays steps/ })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await expectSoundOnOnce(page);
  await expectTouchTargets(page);
  await page.getByRole('heading', { name: 'Keyboard' }).scrollIntoViewIfNeeded();
  await expect(button(page, 'Play')).toBeInViewport();
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(button(page, 'Play')).toBeInViewport();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

test('plays a Euclidean rhythm and keeps it across a reload', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');

  const arp = await open(page, 'Arpeggiator');
  const arpCells = grid(page, 'Arpeggiator, bar 1 of 1');
  const notes = arpCells.and(page.locator('[data-kind="start"]'));

  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await field(arp, 'Hits').selectOption({ label: '3 of 8' });
  await expect(notes).toHaveCount(THREE_HITS);
  await expect(arp.getByRole('img', { name: 'Plays steps 1, 4 and 7 of 8' })).toBeVisible();
  await page.reload();

  const arpAgain = await open(page, 'Arpeggiator');

  await expect(field(arpAgain, 'Hits')).toHaveValue('3 of 8');
  await expect(notes).toHaveCount(THREE_HITS);
});
