import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  choose,
  closeDetail,
  closeKey,
  contextCount,
  expectSoundOnOnce,
  expectTouchTargets,
  grid,
  horizontalOverflow,
  isWide,
  lane,
  MAX_CHORDS,
  NARROW,
  noteLines,
  openKey,
  openLane,
  openSound,
  play,
  PLAYING_WAIT,
  showKeyboard,
  STORAGE_KEY,
  tap,
  watchPage,
  onOff,
} from './helpers.ts';

const SIXTEENTHS_PER_BAR = 16;
const TWELVE_STEPS = 12;
const FIFTH_SQUARE = 4;
const THREE_HITS = 3;
const SIXTEEN_STEP_HITS = '5 of 16';

watchPage();

function field(page: Page, label: string): Locator {
  return page.getByRole('combobox', { name: label, exact: true });
}

/** The part's Sound control, which names the sound the part plays. */
function soundControl(page: Page, sound: string): Locator {
  return button(page, `Sound: ${sound}`);
}

/** Opens the part's list of sounds and taps one. */
async function chooseSound(page: Page, sound: string): Promise<void> {
  await page.getByRole('button', { name: /^Sound: / }).click();
  await page.getByRole('button', { name: new RegExp(`^${sound}`) }).click();
}

function toggle(page: Page, group: string, name: string): Locator {
  return page
    .getByRole('group', { name: group, exact: true })
    .getByRole('button', { name, exact: true });
}

/** The More row, whatever it says of its settings. */
const more = (page: Page) => page.getByRole('button', { name: /^More(?! orders)/ });

test('voices the chords three ways', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await tap(page, 'F · IV');
  await openLane(page, 'chords');

  const lines = await noteLines(page);

  await expect(lines.nth(0)).toHaveText('C · I: C3 E3 G3');
  await expect(lines.nth(1)).toHaveText('F · IV: C3 F3 A3');
  await toggle(page, 'Voicing', 'Spread').click();
  await expect(lines.nth(0)).toHaveText('C · I: C2 C3 E3 G3');
  await onOff(page, 'Voice leading').click();
  await expect(onOff(page, 'Voice leading')).toHaveAttribute('aria-checked', 'false');
  await expect(lines.nth(1)).toHaveText('F · IV: F2 F3 A3 C4');
  await expectSoundOnOnce(page);
});

test('shows a pattern on the grid and keeps it across meters', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await openLane(page, 'chords');
  await field(page, 'Rhythm').selectOption({ label: 'Boom-chick' });

  const cells = grid(page, 'Chord part, bar 1 of 1');

  await expect(cells.nth(0)).toHaveText('C3');
  await expect(cells.nth(FIFTH_SQUARE)).toHaveText('E3 G3');

  if (!(await isWide(page))) await closeDetail(page);

  await openKey(page);
  await choose(page, 'Time signature', '3/4');
  await closeKey(page);

  if (!(await isWide(page))) await openLane(page, 'chords');

  await expect(cells).toHaveCount(TWELVE_STEPS);
  await expect(field(page, 'Rhythm')).toHaveValue('Boom-chick');
  await expectSoundOnOnce(page);
});

test('plays the arpeggiator and lights both parts', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await openLane(page, 'arp');

  const arpCells = grid(page, 'Arpeggiator, bar 1 of 1');

  await expect(arpCells).toHaveCount(0);
  await onOff(page, 'Arpeggiator').click();
  await field(page, 'Rate').selectOption({ label: '1/16' });

  await expect(arpCells.and(page.locator('[data-kind="start"]'))).toHaveCount(SIXTEENTHS_PER_BAR);
  await play(page);
  await expect(page.locator('.cell[aria-current="step"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await closeDetail(page);
  await showKeyboard(page);
  await expect(page.locator('.key[data-lit~="arp"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expect(page.locator('.key[data-lit~="chords"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expect(lane(page, 'arp').locator('line.playhead')).toBeAttached({ timeout: PLAYING_WAIT });
  await expectSoundOnOnce(page);
});

test('changes a sound while playing', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await play(page);
  await expectSoundOnOnce(page);
  await openSound(page, 'chords');
  await chooseSound(page, 'Soft pad');
  await expect(soundControl(page, 'Soft pad')).toBeVisible();
  await closeDetail(page);
  await showKeyboard(page);
  await expect(page.locator('.key[data-lit~="chords"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });
  await expectSoundOnOnce(page);
});

test('finds the parts again on the next visit', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await openLane(page, 'chords');
  await toggle(page, 'Voicing', 'Spread').click();
  await field(page, 'Rhythm').selectOption({ label: 'Boom-chick' });
  await openSound(page, 'chords');
  await chooseSound(page, 'Soft pad');
  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await field(page, 'More orders').selectOption({ label: 'Pedal' });
  await toggle(page, 'Octaves', '2').click();

  await expectSoundOnOnce(page);
  await page.reload();
  await openLane(page, 'chords');
  await expect(toggle(page, 'Voicing', 'Spread')).toHaveAttribute('aria-pressed', 'true');
  await expect(field(page, 'Rhythm')).toHaveValue('Boom-chick');
  await openSound(page, 'chords');
  await expect(soundControl(page, 'Soft pad')).toBeVisible();
  await openLane(page, 'arp');
  await expect(onOff(page, 'Arpeggiator')).toHaveAttribute('aria-checked', 'true');
  await expect(field(page, 'More orders')).toHaveValue('Pedal');
  await expect(toggle(page, 'Octaves', '2')).toHaveAttribute('aria-pressed', 'true');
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

  const notice = 'Electric piano is playing instead.';

  await expect(lane(page, 'chords').getByText(notice)).toBeVisible();
  await openSound(page, 'chords');
  // Still in sight, over the panel.
  await expect(lane(page, 'chords').getByText(notice)).toBeInViewport();
  await expect(soundControl(page, 'Electric piano')).toBeVisible();
});

async function expectFitsPhone(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expectTouchTargets(page);
}

test('fits a narrow phone with every panel and row open', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await tap(page, 'Sevenths');

  for (let i = 0; i < MAX_CHORDS; i += 1) await tap(page, 'Cmaj7 · Imaj7');

  await openLane(page, 'chords');
  await toggle(page, 'Voicing', 'Spread').click();
  await noteLines(page);
  await expectFitsPhone(page);

  await openSound(page, 'chords');
  await page.getByRole('button', { name: /^Sound: / }).click();
  await expect(page.getByText('Warm and bell-like, for chords.')).toBeVisible();
  await expectFitsPhone(page);

  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await toggle(page, 'Octaves', '3').click();
  await field(page, 'More orders').selectOption({ label: 'Invent' });
  await field(page, 'Rate').selectOption({ label: '1/16' });
  await more(page).click();
  await expect(page.getByRole('textbox', { name: 'Seed' })).toBeVisible();
  await field(page, 'Hits').selectOption({ label: SIXTEEN_STEP_HITS });
  await expect(page.getByRole('img', { name: /^Plays steps/ })).toBeVisible();
  await noteLines(page);
  await expectFitsPhone(page);

  await expectSoundOnOnce(page);
  await expect(button(page, 'Play')).toBeInViewport();
  await closeDetail(page);
  await showKeyboard(page);
  await expectFitsPhone(page);
  await page.getByRole('group', { name: 'Keyboard' }).scrollIntoViewIfNeeded();
  await expect(button(page, 'Play')).toBeInViewport();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});

test('plays a Euclidean rhythm and keeps it across a reload', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await openLane(page, 'arp');

  const notes = grid(page, 'Arpeggiator, bar 1 of 1').and(page.locator('[data-kind="start"]'));

  await onOff(page, 'Arpeggiator').click();
  await more(page).click();
  await field(page, 'Hits').selectOption({ label: '3 of 8' });
  await expect(notes).toHaveCount(THREE_HITS);
  await expect(page.getByRole('img', { name: 'Plays steps 1, 4 and 7 of 8' })).toBeVisible();
  await expect(more(page)).toHaveText('More ▸ · 3 of 8 rhythm');
  await page.reload();
  await openLane(page, 'arp');
  await more(page).click();
  await expect(field(page, 'Hits')).toHaveValue('3 of 8');
  await expect(notes).toHaveCount(THREE_HITS);
});
