import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { TEST_SOUND } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { DEFAULT_PARTS } from '$state/parts';
import { SAVE_VERSION } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import {
  BAR,
  INTO_BAR,
  chip,
  ledPitches,
  memoryStore,
  openLane,
  renderApp,
  setup,
  tapChord,
  triads,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import { expectInOrder } from './order-fixtures';

const EPSILON = 1e-6;

afterEach(async () => {
  await page.viewport(414, 896);
});

function record(degrees: readonly number[], parts: object = {}, meter = '4/4') {
  return {
    meter,
    version: SAVE_VERSION,
    tonic: 0,
    progression: degrees.map((degree) => ({ degree, borrowed: false, seventh: false })),
    parts,
  };
}

const LOOP = [1, 6, 4, 5];
const BASS_ON = { bass: { ...DEFAULT_PARTS.bass, on: true } };

async function mount(store: KeyValueStore = memoryStore(record(LOOP))) {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store };
}

const bassSwitch = (screen: Screen) => screen.getByRole('switch', { name: 'Bass line' });
const bars = (screen: Screen, part: string) =>
  screen.container.querySelectorAll(`[data-focus-key="lane-${part}"] rect`);

async function startPlaying(screen: Screen): Promise<void> {
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
}

test('the third lane says the bass is off, and its dot is named for it', async () => {
  const { screen } = await mount();

  await expect
    .element(screen.getByRole('button', { name: 'Bass Off · tap to add a bass line' }))
    .toHaveAttribute('data-focus-key', 'lane-bass');
  await expect.element(screen.getByRole('switch', { name: 'Bass lane' })).not.toBeChecked();

  const lanes = [...screen.container.querySelectorAll('[data-focus-key^="lane-"]')];

  expect(lanes.map((each) => each.getAttribute('data-focus-key'))).toEqual([
    'lane-chords',
    'lane-arp',
    'lane-bass',
  ]);
});

test('its sheet has the switch, the purpose, Level and Sound, in that order', async () => {
  const { screen } = await mount();

  await openLane(screen, 'bass');
  await expect.element(chip(screen, 'Bass · off')).toHaveAttribute('aria-pressed', 'true');

  const inOrder = [
    bassSwitch(screen),
    screen.getByText('Play a bass line. The left hand: low notes under the chords.'),
    screen.getByRole('slider', { name: 'Level' }),
    screen.getByRole('button', { name: /^Sound/ }),
  ].map((found) => found.element());

  expectInOrder(...inOrder);
});

test('switched on while playing, the bass sounds, is drawn and has a step grid', async () => {
  const { s, screen } = await mount();

  await openLane(screen, 'bass');
  await startPlaying(screen);
  s.tickThrough(0, START_DELAY + INTO_BAR);
  await bassSwitch(screen).click();
  s.tickThrough(START_DELAY + INTO_BAR, START_DELAY + BAR - INTO_BAR);

  expect(s.engine.played.some((n) => n.channel === 'bass')).toBe(true);
  expect(bars(screen, 'bass').length).toBeGreaterThan(0);
  await expect.element(screen.getByText('Bass line, bar 1 of 4')).toBeVisible();
});

test('with one sound for all three parts, each plays all that its lane shows', async () => {
  const one = { on: true, sound: TEST_SOUND.id };
  const parts = {
    chords: { ...DEFAULT_PARTS.chords, ...one },
    arp: { ...DEFAULT_PARTS.arp, ...one },
    bass: { ...DEFAULT_PARTS.bass, ...one, rhythm: 'held' },
  };
  const { s, screen } = await mount(memoryStore(record([1, 5], parts)));
  const end = START_DELAY + 2 * BAR;

  await startPlaying(screen);
  s.tickThrough(0, end);

  for (const part of ['chords', 'arp', 'bass'] as const) {
    const played = s.engine.played.filter((n) => n.channel === part && n.time < end - EPSILON);

    expect(played.length, part).toBeGreaterThan(0);
    expect(played.length, part).toBe(bars(screen, part).length);
  }
});

test('a tapped chord and the pair play no bass', async () => {
  const { s, screen } = await mount(memoryStore(record([1, 4], BASS_ON)));
  const played = () => s.engine.played.map((n) => n.pitch).sort((x, y) => x - y);
  const tapped = ledPitches(triads(1, 4, 1), 2);

  await tapChord(screen, 'C · I');
  await expect.poll(() => s.engine.played.length).toBeGreaterThanOrEqual(tapped.length);
  expect(played()).toEqual(tapped);

  await screen.getByRole('button', { name: 'F · IV, chord 2' }).click();
  await screen.getByRole('button', { name: 'Hear the pair: F · IV then C · I' }).click();

  const pair = [0, 1].flatMap((index) => ledPitches(triads(4, 1), index));

  await expect
    .poll(() => s.engine.played.length)
    .toBeGreaterThanOrEqual(tapped.length + pair.length);
  expect(played()).toEqual([...tapped, ...pair].sort((x, y) => x - y));
});

test('after a reload the bass is still on', async () => {
  const first = await mount();

  await first.screen.getByRole('switch', { name: 'Bass lane' }).click();
  await first.screen.unmount();

  const again = await mount(first.store);

  await expect.element(again.screen.getByRole('switch', { name: 'Bass lane' })).toBeChecked();
});

const walkingBass = (change: object = {}) => ({
  bass: { ...DEFAULT_PARTS.bass, on: true, pattern: 'walking', ...change },
});

/** The notes the bass lane draws: where each starts and its pitch. */
const line = (screen: Screen) =>
  [...bars(screen, 'bass')]
    .map((bar) => `${String(bar.getAttribute('x'))}:${String(bar.getAttribute('data-pitch'))}`)
    .join(' ');

async function openBass(parts: object, degrees: readonly number[] = LOOP, meter = '4/4') {
  const mounted = await mount(memoryStore(record(degrees, parts, meter)));

  await openLane(mounted.screen, 'bass');

  return mounted;
}

const outsideNotes = (screen: Screen) => screen.getByRole('switch', { name: 'Outside notes' });
const seedBox = (screen: Screen) => screen.getByRole('textbox', { name: 'Seed' });

test('turning Outside notes keeps the seed', async () => {
  const { screen } = await openBass(walkingBass({ seed: 7 }));

  await outsideNotes(screen).click();
  await expect.element(outsideNotes(screen)).not.toBeChecked();
  await expect.element(chip(screen, 'More · seed 7')).toBeVisible();
  await outsideNotes(screen).click();
  await expect.element(chip(screen, 'More · seed 7')).toBeVisible();
});

test('leaving Walking and coming back plays the same line', async () => {
  const { screen } = await openBass(walkingBass({ seed: 7 }));
  const before = line(screen);

  await chip(screen, 'Root').click();
  await expect.poll(() => line(screen)).not.toBe(before);
  await chip(screen, 'Walking').click();
  await expect.poll(() => line(screen)).toBe(before);
});

test('a typed seed changes the notes', async () => {
  const { screen } = await openBass(walkingBass());
  const before = line(screen);

  await chip(screen, 'More').click();
  await seedBox(screen).fill('7');
  await expect.poll(() => line(screen)).not.toBe(before);
});

test('every Roll a new line while playing changes what the lane shows', async () => {
  const PRESSES = 10;
  const { s, screen } = await openBass(walkingBass({ outsideNotes: false }), [3], '3/4');
  const roll = chip(screen, 'Roll a new line');

  await startPlaying(screen);
  s.tickThrough(0, START_DELAY + INTO_BAR);

  for (let press = 0; press < PRESSES; press += 1) {
    const before = line(screen);

    await roll.click();
    await expect.poll(() => line(screen), { message: `press ${String(press)}` }).not.toBe(before);
  }
});

test('the settings are disabled while the bass is off', async () => {
  const { screen } = await openBass({});

  for (const name of ['Root', 'On the beat', 'Roll a new line']) {
    await expect.element(chip(screen, name)).toBeDisabled();
  }

  await bassSwitch(screen).click();
  await expect.element(chip(screen, 'Root')).toBeEnabled();
});
