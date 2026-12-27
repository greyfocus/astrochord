import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { START_DELAY } from '$playback/player';
import { STORAGE_KEY } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import {
  IN_BAR_2,
  chip,
  memoryStore,
  openKey,
  progression,
  renderApp,
  setup,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const UNDO = 'Undo: bring back what was replaced or cleared';
const SWITCH = 'Play it in its style';
const AFTER_LOAD = 0.2;
/** The degrees of the Minor riff: i, ♭VI, ♭VII, i. */
const MINOR_RIFF = [1, 6, 7, 1];

/** D major, at a tempo no preset style uses, with the arpeggio and the bass off. */
const BASE = {
  version: 1,
  tonic: 2,
  scale: 'major',
  meter: '3/4',
  tempo: 96,
  chordKind: 'triad',
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 4, borrowed: false, seventh: false },
  ],
};

interface Saved {
  tonic: number;
  meter: string;
  tempo: number;
  progression: { degree: number }[];
  parts?: Record<'chords' | 'arp' | 'bass', Record<string, unknown>>;
}

const saved = (store: KeyValueStore) => JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as Saved;

async function app(store: KeyValueStore = memoryStore(BASE)) {
  await page.viewport(414, 896);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store };
}

const openPresets = (screen: Screen) => chip(screen, 'Presets').click();
const close = (screen: Screen) => chip(screen, 'Close sheet').click();
const styled = (screen: Screen) => screen.getByRole('switch', { name: SWITCH });
const preset = (screen: Screen, name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) }).click();
const style = (screen: Screen, name: string) => chip(screen, name).click();
const tiles = (screen: Screen) =>
  progression(screen)
    .elements()
    .map((item) => item.textContent.trim());

test('Axis also sets its style, and keeps the home note', async () => {
  const { screen, store } = await app();

  await openPresets(screen);
  await expect.element(styled(screen)).toHaveAttribute('aria-checked', 'true');
  await preset(screen, 'Axis');

  expect(saved(store)).toMatchObject({
    tonic: BASE.tonic,
    meter: '4/4',
    tempo: 112,
    parts: {
      chords: { on: true, pattern: 'boom-chick', voicing: 'close', voiceLeading: true },
      arp: { on: true, mode: 'threes', rate: '1/8', octaves: 1, gate: 'short' },
      bass: { on: true, pattern: 'root', rhythm: 'push' },
    },
  });
  await expect.element(screen.getByText('Loaded "Axis".')).toBeInTheDocument();
});

test('Turnaround plays at 136 with a walking bass', async () => {
  const { screen, store } = await app();

  await openPresets(screen);
  await style(screen, 'Jazz');
  await preset(screen, 'Turnaround');

  expect(saved(store)).toMatchObject({ tempo: 136, parts: { bass: { pattern: 'walking' } } });
});

/** Plays into the second bar. */
async function playingInBar2() {
  const played = await app();
  const { s, screen } = played;

  // Any change saves the whole state, parts and all.
  await faster(screen);
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');

  return played;
}

test('while playing, a preset in its style starts from its first bar', async () => {
  const { s, screen } = await playingInBar2();

  await openPresets(screen);
  await preset(screen, 'Axis');
  s.tickThrough(IN_BAR_2, IN_BAR_2 + START_DELAY + AFTER_LOAD);

  await expect.element(progression(screen).first()).toHaveAttribute('aria-current', 'true');
});

test('with the switch off only the chords and scale change, and the loop swaps in place', async () => {
  const { s, screen, store } = await playingInBar2();

  await openPresets(screen);
  await styled(screen).click();

  const before = saved(store);

  expect(before.parts).toBeDefined();
  await style(screen, 'Rock');
  await preset(screen, 'Minor riff');
  s.tickThrough(IN_BAR_2, IN_BAR_2 + AFTER_LOAD);

  const after = saved(store);

  expect(after).toEqual({ ...before, scale: 'minor', progression: after.progression });
  expect(after.progression.map((ref) => ref.degree)).toEqual(MINOR_RIFF);
  await expect.element(progression(screen).nth(1)).toHaveAttribute('aria-current', 'true');
});

async function faster(screen: Screen): Promise<void> {
  await openKey(screen);
  await chip(screen, 'Faster').click();
  await close(screen);
}

test('the loaded preset tapped again changes nothing and keeps the Undo', async () => {
  const { screen, store } = await app();
  const before = tiles(screen);

  await openPresets(screen);
  await preset(screen, 'Axis');

  const record = store.getItem(STORAGE_KEY);

  await preset(screen, 'Axis');
  expect(store.getItem(STORAGE_KEY)).toBe(record);
  await close(screen);
  await chip(screen, UNDO).click();
  expect(tiles(screen)).toEqual(before);
  expect(saved(store).tempo).toBe(BASE.tempo);
});

test('after a tempo change it applies the style again, and Undo gives that tempo back', async () => {
  const { screen, store } = await app();

  await openPresets(screen);
  await preset(screen, 'Axis');
  await close(screen);
  await faster(screen);

  const { tempo } = saved(store);

  expect(tempo).not.toBe(112);
  await openPresets(screen);
  await preset(screen, 'Axis');
  expect(saved(store).tempo).toBe(112);
  await close(screen);
  await chip(screen, UNDO).click();
  expect(saved(store).tempo).toBe(tempo);
});

test('turning the switch on changes nothing until the preset is tapped', async () => {
  const { screen, store } = await app();

  await openPresets(screen);
  await styled(screen).click();
  await preset(screen, 'Axis');

  const record = store.getItem(STORAGE_KEY);

  await styled(screen).click();
  await expect.element(styled(screen)).toHaveAttribute('aria-checked', 'true');
  expect(store.getItem(STORAGE_KEY)).toBe(record);
  await preset(screen, 'Axis');
  expect(saved(store).tempo).toBe(112);
});

test('the switch is kept while the card is closed, and is on after a reload', async () => {
  const { screen, store } = await app();

  await openPresets(screen);
  await styled(screen).click();
  await close(screen);
  await openPresets(screen);
  await expect.element(styled(screen)).toHaveAttribute('aria-checked', 'false');

  await screen.unmount();

  const again = await app(store);

  await openPresets(again.screen);
  await expect.element(styled(again.screen)).toHaveAttribute('aria-checked', 'true');
});

/** Each jazz recipe's time signature. */
const JAZZ_METERS = ['3/4', '4/4'];

test('New Jazz idea takes turns, with the card still open and the button focused', async () => {
  const { screen, store } = await app();

  await openPresets(screen);
  await style(screen, 'Jazz');

  const button = chip(screen, 'New Jazz idea');
  const meters: string[] = [];
  const lines: string[] = [];

  for (let tap = 0; tap < 2; tap += 1) {
    await button.click();
    await expect.element(button).toHaveFocus();
    meters.push(saved(store).meter);
    lines.push(
      screen
        .getByText(/^New idea: .+\.$/)
        .first()
        .element().textContent,
    );
  }

  expect([...meters].sort()).toEqual(JAZZ_METERS);
  expect([...lines].sort()).toEqual(['New idea: Jazz waltz.', 'New idea: Walking trio.']);
  await expect.element(screen.getByRole('heading', { name: 'Presets' })).toBeVisible();
});

test('the button rolls in the style chosen', async () => {
  const { screen } = await app();

  await openPresets(screen);
  await style(screen, 'EDM');
  await chip(screen, 'New EDM idea').click();
  await expect
    .element(screen.getByText(/^New idea: (Dance arpeggio|Club stabs)\.$/).first())
    .toBeInTheDocument();
});
