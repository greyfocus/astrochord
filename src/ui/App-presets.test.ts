import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { STORAGE_KEY } from '$state/saved';
import { START_DELAY } from '$playback/player';
import {
  BAR,
  INTO_BAR,
  clearProgression,
  memoryStore,
  openLane,
  progression,
  renderApp,
  setup,
  presetsUnstyled,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import { frames, mountRow, scrollRow, scroller, tile, tileCount } from './page-turn-fixtures';

const LONG_LENGTH = 6;
const LATE_BAR = 4;
const IN_BAR_5 = START_DELAY + LATE_BAR * BAR + INTO_BAR;
const AFTER_LOAD = 0.2;

const BASE = {
  version: 1,
  tonic: 0,
  scale: 'major',
  meter: '4/4',
  tempo: 96,
  chordKind: 'triad',
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 4, borrowed: false, seventh: false },
  ],
};

async function app(record: unknown = BASE) {
  const store = memoryStore(record);
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store };
}

const openPresets = (screen: Screen) =>
  screen.getByRole('button', { name: 'Presets', exact: true }).click();
const labels = (screen: Screen) =>
  [...progression(screen).elements()].map((item) => item.textContent.trim());

afterEach(async () => {
  await page.viewport(414, 896);
});

test('loading Axis replaces the progression', async () => {
  const { screen } = await app();

  await openPresets(screen);
  await screen.getByRole('button', { name: /^Axis/ }).click();
  expect(labels(screen)).toEqual(['C · I', 'G · V', 'Am · vi', 'F · IV']);
});

test('loading Minor riff sets the scale and keeps the home note; Undo takes it back, once', async () => {
  const { screen } = await app();

  await openPresets(screen);
  await screen.getByRole('button', { name: 'Rock', exact: true }).click();
  await screen.getByRole('button', { name: /^Minor riff/ }).click();
  expect(labels(screen)).toEqual(['Cm · i', 'A♭ · ♭VI', 'B♭ · ♭VII', 'Cm · i']);
  await expect.element(screen.getByText(/^C natural minor/)).toBeVisible();

  const undo = screen.getByRole('button', {
    name: 'Undo: bring back what was replaced or cleared',
  });

  await undo.click();
  expect(labels(screen)).toEqual(['C · I', 'F · IV']);
  await expect.element(screen.getByText(/^C major/)).toBeVisible();
  await expect.element(undo).toBeDisabled();
});

test('after Clear, Undo brings back the chords', async () => {
  const { screen } = await app();

  await clearProgression(screen);
  expect(labels(screen)).toEqual([]);
  await screen
    .getByRole('button', { name: 'Undo: bring back what was replaced or cleared' })
    .click();
  expect(labels(screen)).toEqual(['C · I', 'F · IV']);
});

test('loading a preset while the loop plays keeps it playing within the new chips', async () => {
  const long = Array.from({ length: LONG_LENGTH }, () => ({
    degree: 1,
    borrowed: false,
    seventh: false,
  }));
  const { s, screen } = await app({ ...BASE, progression: long });

  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.tickThrough(0, IN_BAR_5);
  await expect.element(progression(screen).nth(LATE_BAR)).toHaveAttribute('aria-current', 'true');

  await openPresets(screen);
  // In its style the loop would start over instead of swapping in place.
  await presetsUnstyled(screen);
  await screen.getByRole('button', { name: /^Axis/ }).click();
  s.tickThrough(IN_BAR_5, IN_BAR_5 + AFTER_LOAD);
  expect(labels(screen)).toEqual(['C · I', 'G · V', 'Am · vi', 'F · IV']);
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

  await expect.element(progression(screen).first()).toHaveAttribute('aria-current', 'true');

  const current = [...progression(screen).elements()].filter(
    (item) => item.getAttribute('aria-current') === 'true',
  );

  expect(current).toHaveLength(1);
});

test('Roll chords gives four chords from the tonic', async () => {
  const { screen } = await app();

  await screen.getByRole('button', { name: 'Roll chords' }).click();
  expect(labels(screen)).toHaveLength(4);
  expect(labels(screen)[0]).toBe('C · I');
});

test('Roll voicing and pattern changes the saved chord part', async () => {
  const { screen, store } = await app();
  const chordPart = () =>
    (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { parts?: { chords?: object } }).parts
      ?.chords;

  await openLane(screen, 'chords');
  await screen.getByRole('button', { name: 'Roll voicing and pattern' }).click();
  expect(chordPart()).toBeDefined();
  expect(chordPart()).not.toMatchObject({ voicing: 'close', pattern: 'block' });
});

const SAVED_SEED = 7;

/** The text of the arpeggiator's step grid alone. */
const arpGrid = (screen: Screen) =>
  [...screen.container.querySelectorAll('figure')]
    .find((figure) => figure.querySelector('figcaption')?.textContent.startsWith('Arpeggiator'))
    ?.textContent.trim();

test.each(['random', 'invent'] as const)(
  'Roll again changes the %s notes and the saved seed',
  async (mode) => {
    const { screen, store } = await app({
      ...BASE,
      parts: { arp: { on: true, mode, seed: SAVED_SEED } },
    });
    const seed = () =>
      (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { parts?: { arp?: { seed?: number } } })
        .parts?.arp?.seed;

    await openLane(screen, 'arp');

    const notes = arpGrid(screen);

    expect(notes).toBeTruthy();
    await screen.getByRole('button', { name: 'Roll again' }).click();
    expect(typeof seed()).toBe('number');
    expect(seed()).not.toBe(SAVED_SEED);
    expect(arpGrid(screen)).not.toBe(notes);
  },
);

test('Roll again is hidden in Up mode', async () => {
  const { screen } = await app({ ...BASE, parts: { arp: { on: true, mode: 'up' } } });

  await openLane(screen, 'arp');
  await expect.element(screen.getByRole('button', { name: 'Roll again' })).not.toBeInTheDocument();
});

/** Loads the eight-chord Canon preset. */
async function loadCanon(screen: Screen): Promise<void> {
  await openPresets(screen);
  await screen.getByRole('button', { name: /^Canon/ }).click();
  await expect.poll(() => tileCount(screen)).toBe(8);
}

test.each([
  ['the last', 8],
  ['a middle', 4],
])('a preset loaded again after %s chord was removed opens on its first', async (_, position) => {
  const { screen } = await mountRow({ width: 320, height: 640 }, { progression: [] });

  await loadCanon(screen);
  tile(screen, position).click();
  // Removing the open card's chord closes the card.
  await screen
    .getByRole('button', { name: new RegExp(`^Remove .*, chord ${String(position)}$`) })
    .click();
  await expect.poll(() => tileCount(screen)).toBe(7);
  // Away from where the preset is to leave the row.
  await scrollRow(screen, position === 8 ? 0 : scroller(screen).scrollWidth);
  await loadCanon(screen);
  await frames();
  expect(scroller(screen).scrollLeft).toBe(0);
});
