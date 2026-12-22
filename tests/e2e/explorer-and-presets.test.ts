import { expect, test, type Page } from '@playwright/test';
import {
  button,
  clearProgression,
  closeDetail,
  closeKey,
  expectChosen,
  expectSoundOnOnce,
  expectTouchTargets,
  grid,
  horizontalOverflow,
  lane,
  MAX_CHORDS,
  NARROW,
  rollDice,
  showBorrowed,
  openChord,
  openExplain,
  openKey,
  openLane,
  play,
  PLAYING_WAIT,
  progressionChips,
  switchPart,
  tap,
  watchPage,
  onOff,
} from './helpers.ts';

/** What Roll dice gives. */
const ROLLED_CHORDS = 4;
const AXIS = ['C · I', 'G · V', 'Am · vi', 'F · IV'];
const UNDO = 'Undo: bring back your previous progression';
const PAIR_NOTES = 'Stays: G3. Moves away: B3, D4. Arrives: C4, E4.';
const CHORDS_AFTER_ADD = 3;

watchPage();

/** Expects the scale in the key and tempo controls, opening and closing them around the look. */
async function expectScale(page: Page, scale: string): Promise<void> {
  await openKey(page);
  await expectChosen(page, 'Scale', scale);
  await closeKey(page);
}

/** Loads a preset from its card, then closes the card. */
async function loadPreset(page: Page, style: string, name: string): Promise<void> {
  await tap(page, 'Presets');
  await page
    .getByRole('group', { name: 'Style', exact: true })
    .getByRole('button', { name: style, exact: true })
    .click();
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByText(`Loaded "${name}".`)).toBeVisible();
  await closeDetail(page);
}

async function addChords(page: Page, ...names: string[]): Promise<void> {
  for (const name of names) await tap(page, name);
}

/** The chord grid's square that is sounding now. */
function playingStep(page: Page) {
  return grid(page, 'Chord part').and(page.locator('[aria-current="step"]')).first();
}

/** The suggestion of the open "Where next" list that offers this pair, with its pair keyboard. */
function suggestion(page: Page, pair: string) {
  return page.getByRole('listitem').filter({ has: button(page, pair) });
}

test('loads a preset in its own scale and takes it back', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'F · IV');
  await expectSoundOnOnce(page);
  await loadPreset(page, 'Rock', 'Minor riff');
  await expect(progressionChips(page)).toHaveText(['Cm · i', 'A♭ · ♭VI', 'B♭ · ♭VII', 'Cm · i']);
  await expectScale(page, 'Natural minor');
  await tap(page, UNDO);
  await expect(progressionChips(page)).toHaveText(['C · I', 'F · IV']);
  await expectScale(page, 'Major');
  await expectSoundOnOnce(page);
});

test('takes back a cleared progression', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await clearProgression(page);
  await expect(progressionChips(page)).toHaveCount(0);
  await tap(page, UNDO);
  await expect(progressionChips(page)).toHaveText(['C · I', 'G · V']);
  await openChord(page, 'C · I, chord 1');
  await expect(button(page, 'Add G · V after C · I')).toBeVisible();
  await expectSoundOnOnce(page);
});

test('rolls a progression and a voicing and pattern', async ({ page }) => {
  await page.goto('/');
  await rollDice(page);
  await expect(progressionChips(page)).toHaveCount(ROLLED_CHORDS);
  await expect(progressionChips(page).first()).toHaveText('C · I');

  await openLane(page, 'chords');
  await tap(page, 'Roll voicing and pattern');

  // The roll always lands somewhere else than the defaults.
  const voicing = button(page, 'Close');
  const rhythm = page.getByRole('combobox', { name: 'Rhythm' });

  expect(
    (await voicing.getAttribute('aria-pressed')) === 'true' &&
      (await rhythm.inputValue()) === 'Block',
  ).toBe(false);
});

test('replaces the progression while it plays', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await play(page);
  await expectSoundOnOnce(page);
  await loadPreset(page, 'Pop', 'Axis');
  await expect(button(page, 'Stop')).toBeVisible();
  await expect(progressionChips(page)).toHaveText(AXIS);
  await openLane(page, 'chords');
  await expect(playingStep(page)).toBeVisible({ timeout: PLAYING_WAIT });
  await expectSoundOnOnce(page);
});

test('adds a chord while the loop plays', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await play(page);
  await openChord(page, 'G · V, chord 2');
  await tap(page, 'Add C · I after G · V');
  await expect(button(page, 'Stop')).toBeVisible();
  await expect(progressionChips(page)).toHaveCount(CHORDS_AFTER_ADD);
  await closeDetail(page);
  await openLane(page, 'chords');
  await expect(playingStep(page)).toBeVisible({ timeout: PLAYING_WAIT });
  await expectSoundOnOnce(page);
});

test('explores where a chord can go and hears the pair', async ({ page }) => {
  const chords = ['C · I', 'G · V'];
  const pair = 'Hear the pair: G · V then C · I';

  await page.goto('/');
  await addChords(page, ...chords);
  await openChord(page, 'G · V, chord 2');
  await tap(page, pair);
  await expectSoundOnOnce(page);
  await expect(suggestion(page, pair).getByRole('group', { name: PAIR_NOTES })).toBeVisible();
  await expect(page.getByRole('group', { name: PAIR_NOTES })).toHaveCount(1);

  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await tap(page, pair);
  await expect(button(page, 'Play')).toBeVisible();

  await tap(page, 'Add C · I after G · V');
  await expect(progressionChips(page)).toHaveCount(chords.length + 1);
  await expect(progressionChips(page).last()).toHaveText('C · I');
});

test('shows how a chord is built and why it is here', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await expectSoundOnOnce(page);
  await openChord(page, 'G · V, chord 2');
  await page.getByRole('tab', { name: "How it's built" }).click();

  const panel = page.getByRole('tabpanel');

  for (const note of ['G', 'B', 'D'])
    await expect(
      panel.getByRole('listitem').filter({ hasText: new RegExp(`^${note}:`) }),
    ).toHaveCount(1);

  await page.getByRole('tab', { name: "Why it's here" }).click();
  await expect(panel.getByText(/^Back to C · I: Perfect cadence/)).toBeVisible();
});

test('explains the progression', async ({ page }) => {
  const chords = ['C · I', 'F · IV', 'G · V'];

  await page.goto('/');
  await addChords(page, ...chords);
  await expectSoundOnOnce(page);
  await openExplain(page);
  await expect(page.getByText('Back to the start:')).toBeVisible();
  await expect(
    page.getByRole('listitem').filter({ hasText: /^[CFG] · [IV]+ (Tonic|Subdominant|Dominant):/ }),
  ).toHaveCount(chords.length);
});

test('starts with every new section closed', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await expectSoundOnOnce(page);

  await expect(button(page, 'Presets')).toHaveAttribute('aria-expanded', 'false');

  for (const part of ['chords', 'arp'] as const)
    await expect(lane(page, part)).toHaveAttribute('aria-expanded', 'false');
});

async function expectFitsPhone(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expectTouchTargets(page);
}

test('fits a narrow phone with every section open', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await tap(page, 'Sevenths');
  await showBorrowed(page);
  await addChords(page, 'Cmaj7 · Imaj7', 'A♭maj7 · ♭VImaj7', 'Fm7 · iv7', 'G7 · V7');
  await addChords(page, 'Dm7 · ii7', 'Cmaj7 · Imaj7', 'Fm7 · iv7', 'G7 · V7');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expectSoundOnOnce(page);

  await openLane(page, 'chords');
  await expectFitsPhone(page);
  await switchPart(page, /^Arp/);
  await onOff(page, 'Arpeggiator').click();
  await page.getByRole('combobox', { name: 'More orders' }).selectOption({ label: 'Random' });
  await expect(button(page, 'Roll again')).toBeVisible();
  await expectFitsPhone(page);
  await closeDetail(page);

  await loadPreset(page, 'Pop', 'Canon');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(button(page, UNDO)).toBeVisible();
  await openExplain(page);
  await expectFitsPhone(page);
  await closeDetail(page);
  await openChord(page, `G · V, chord ${String(MAX_CHORDS)}`);
  await tap(page, 'Hear the pair: G · V then Em7 · iii7');
  await expect(page.getByRole('group', { name: /^Stays: / })).toBeVisible();
  await expectFitsPhone(page);

  for (const tab of ["How it's built", "Why it's here"]) {
    await page.getByRole('tab', { name: tab }).click();
    await expectFitsPhone(page);
  }

  await expectSoundOnOnce(page);
});

test('goes from the first visit to a playing loop', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Start here')).toBeVisible();
  await page
    .getByRole('region', { name: 'Your progression' })
    .getByRole('button', { name: 'Roll dice' })
    .click();
  await expect(progressionChips(page)).toHaveCount(ROLLED_CHORDS);
  await expect(page.getByRole('heading', { name: 'Your progression' })).toBeFocused();
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await expectSoundOnOnce(page);
});

test('starts again from the menu and takes it back', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await closeDetail(page);
  await tap(page, 'Menu');
  await tap(page, 'Start again');
  await expect(progressionChips(page)).toHaveCount(0);
  await expect(lane(page, 'arp')).toContainText('Off · tap to add an arpeggio');
  await tap(page, UNDO);
  await expect(progressionChips(page)).toHaveText(['C · I', 'G · V']);
  await expect(lane(page, 'arp')).not.toContainText('Off');
  await expectSoundOnOnce(page);
});
