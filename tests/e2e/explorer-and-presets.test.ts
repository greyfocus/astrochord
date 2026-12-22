import { expect, test, type Page } from '@playwright/test';
import {
  button,
  clearProgression,
  closeKey,
  disclosure,
  expectChosen,
  expectSoundOnOnce,
  expectTouchTargets,
  grid,
  gridSquares,
  horizontalOverflow,
  MAX_CHORDS,
  NARROW,
  open,
  openKey,
  play,
  PLAYING_WAIT,
  progressionChips,
  tap,
  watchPage,
} from './helpers.ts';

/** What Roll a progression gives. */
const ROLLED_CHORDS = 4;
const AXIS = ['C · I', 'G · V', 'Am · vi', 'F · IV'];
const UNDO = 'Undo: bring back your previous progression';
const PAIR_NOTES = 'Stays: G3. Moves away: B3, D4. Arrives: C4, E4.';
const MOST_ROLLS = 20;
const CHORDS_AFTER_ADD = 3;
const ARP_CAPTION = 'Arpeggiator, bar 1 of 1';

watchPage();

/** Expects the scale in the key and tempo controls, opening and closing them around the look. */
async function expectScale(page: Page, scale: string): Promise<void> {
  await openKey(page);
  await expectChosen(page, 'Scale', scale);
  await closeKey(page);
}

async function loadPreset(page: Page, style: string, name: string): Promise<void> {
  await open(page, 'Presets');
  await page
    .getByRole('group', { name: 'Style', exact: true })
    .getByRole('button', { name: style, exact: true })
    .click();
  await page.getByRole('button', { name: new RegExp(`^${name}:`) }).click();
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

test('takes back a cleared progression and its selection', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await progressionChips(page).first().getByRole('button').first().click();
  await expect(disclosure(page, 'Where next after C · I?')).toBeVisible();
  await clearProgression(page);
  await expect(progressionChips(page)).toHaveCount(0);
  await tap(page, UNDO);
  await expect(progressionChips(page)).toHaveText(['C · I', 'G · V']);
  await expect(progressionChips(page).first().getByRole('button').first()).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(disclosure(page, 'Where next after C · I?')).toBeVisible();
  await expectSoundOnOnce(page);
});

test('rolls a progression and a voicing and pattern', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'Roll a progression');
  await expect(progressionChips(page)).toHaveCount(ROLLED_CHORDS);
  await expect(progressionChips(page).first()).toHaveText('C · I');

  const chords = await open(page, 'Chord part');
  const summary = chords.locator('summary');
  const before = await summary.textContent();

  await tap(page, 'Roll voicing and pattern');
  await expect(summary).not.toHaveText(before ?? '');
});

test('replaces the progression while it plays', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await play(page);
  await expectSoundOnOnce(page);
  await loadPreset(page, 'Pop', 'Axis');
  await expect(button(page, 'Stop')).toBeVisible();
  await expect(progressionChips(page)).toHaveText(AXIS);
  await expect(playingStep(page)).toBeVisible({ timeout: PLAYING_WAIT });
  await expectSoundOnOnce(page);
});

test('adds a chord while the loop plays', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await play(page);
  await open(page, 'Where next after G · V?');
  await tap(page, 'Add C · I after G · V');
  await expect(button(page, 'Stop')).toBeVisible();
  await expect(progressionChips(page)).toHaveCount(CHORDS_AFTER_ADD);
  await expect(playingStep(page)).toBeVisible({ timeout: PLAYING_WAIT });
  await expectSoundOnOnce(page);
});

test('explores where a chord can go and hears the pair', async ({ page }) => {
  const chords = ['C · I', 'G · V'];
  const pair = 'Hear the pair: G · V then C · I';

  await page.goto('/');
  await addChords(page, ...chords);
  await open(page, 'Where next after G · V?');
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

test('shows how a chord is built', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await expectSoundOnOnce(page);

  const built = await open(page, 'How G · V is built');

  for (const note of ['G', 'B', 'D'])
    await expect(
      built.getByRole('listitem').filter({ hasText: new RegExp(`^${note}:`) }),
    ).toHaveCount(1);
});

test('explains the progression', async ({ page }) => {
  const chords = ['C · I', 'F · IV', 'G · V'];

  await page.goto('/');
  await addChords(page, ...chords);
  await expectSoundOnOnce(page);

  const explain = await open(page, 'Explain my progression');

  await expect(explain.getByText('Back to the start:')).toBeVisible();
  await expect(explain.locator('ol > li')).toHaveCount(chords.length);
});

async function expectRollKept(page: Page, mode: string): Promise<void> {
  await page.goto('/');
  await tap(page, 'C · I');
  await expectSoundOnOnce(page);

  const arp = await open(page, 'Arpeggiator');

  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await arp.getByRole('combobox', { name: 'Mode', exact: true }).selectOption({ label: mode });

  const first = await gridSquares(page, ARP_CAPTION);

  expect(first.length).toBeGreaterThan(0);

  let rolled = first;

  for (let roll = 0; roll < MOST_ROLLS && rolled.join() === first.join(); roll += 1) {
    await tap(page, 'Roll again');
    rolled = await gridSquares(page, ARP_CAPTION);
  }

  expect(rolled).not.toEqual(first);
  await page.reload();
  expect(await gridSquares(page, ARP_CAPTION)).toEqual(rolled);
}

test('keeps the rolled arpeggiator notes across a reload', async ({ page }) => {
  await expectRollKept(page, 'Random');
});

test('keeps the invented riff across a reload', async ({ page }) => {
  await expectRollKept(page, 'Invent');
});

test('types a seed and keeps it across a reload', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await expectSoundOnOnce(page);

  const arp = await open(page, 'Arpeggiator');

  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await arp.getByRole('combobox', { name: 'Mode', exact: true }).selectOption({ label: 'Invent' });

  const seed = arp.getByRole('textbox', { name: 'Seed' });
  const error = arp.getByText('Type a whole number from 0 to 4,294,967,295.');
  const first = await gridSquares(page, ARP_CAPTION);

  await expect(seed).toHaveValue('1');
  await seed.fill('12345');
  await expect.poll(() => gridSquares(page, ARP_CAPTION)).not.toEqual(first);

  const typed = await gridSquares(page, ARP_CAPTION);

  await seed.fill('x');
  await expect(error).toBeVisible();
  expect(await gridSquares(page, ARP_CAPTION)).toEqual(typed);
  await tap(page, 'Roll again');
  await expect(error).toBeHidden();
  await expect(seed).toHaveValue(/^\d+$/);
  await expect(seed).not.toHaveValue('x');
  await expect(seed).not.toHaveValue('12345');
  await seed.fill('12345');
  await expect.poll(() => gridSquares(page, ARP_CAPTION)).toEqual(typed);
  await page.reload();

  const reopened = await open(page, 'Arpeggiator');

  await expect(reopened.getByRole('textbox', { name: 'Seed' })).toHaveValue('12345');
  expect(await gridSquares(page, ARP_CAPTION)).toEqual(typed);
});

test('starts with every new section closed', async ({ page }) => {
  await page.goto('/');
  await addChords(page, 'C · I', 'G · V');
  await expectSoundOnOnce(page);

  for (const summary of [
    'Presets',
    'How G · V is built',
    'Where next after G · V?',
    'Explain my progression',
  ])
    await expect(disclosure(page, summary).first()).not.toHaveAttribute('open', /.*/);
});

async function expectFitsPhone(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expectTouchTargets(page);
}

test('fits a narrow phone with every section open', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await page.goto('/');
  await tap(page, 'Sevenths');
  await addChords(page, 'Cmaj7 · Imaj7', 'A♭maj7 · ♭VImaj7', 'Fm7 · iv7', 'G7 · V7');
  await addChords(page, 'Dm7 · ii7', 'Cmaj7 · Imaj7', 'Fm7 · iv7', 'G7 · V7');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expectSoundOnOnce(page);

  for (const summary of [
    'How ',
    'Where next after',
    'Explain my progression',
    'Chord part',
    'Arpeggiator',
  ])
    await disclosure(page, summary).first().locator('summary').first().click();

  const arp = disclosure(page, 'Arpeggiator');

  await arp.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  await arp.getByRole('combobox', { name: 'Mode', exact: true }).selectOption({ label: 'Random' });
  await expect(button(page, 'Roll again')).toBeVisible();
  await expectFitsPhone(page);

  await loadPreset(page, 'Pop', 'Canon');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(button(page, UNDO)).toBeVisible();
  await tap(page, `G · V, chord ${String(MAX_CHORDS)}`);
  await tap(page, 'Hear the pair: G · V then Em7 · iii7');
  await expect(page.getByRole('group', { name: /^Stays: / })).toBeVisible();
  await expectFitsPhone(page);
  await expectSoundOnOnce(page);
});
