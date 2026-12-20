import { expect, test } from 'vitest';
import { STORAGE_KEY } from '$state/saved';
import { START_DELAY } from '$playback/player';
import { BAR, INTO_BAR, chip, memoryStore, progression, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';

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
  screen.getByText('Presets: start from a progression in a style').click();
const labels = (screen: Screen) =>
  [...progression(screen).elements()].map((item) => item.textContent.trim());

test('loading Axis replaces the progression', async () => {
  const { screen } = await app();

  await openPresets(screen);
  await screen.getByRole('button', { name: 'Axis: I–V–vi–IV', exact: true }).click();
  expect(labels(screen)).toEqual(['C · I', 'G · V', 'Am · vi', 'F · IV']);
});

test('loading Minor riff sets the scale and keeps the home note; Undo takes it back, once', async () => {
  const { screen } = await app();

  await openPresets(screen);
  await screen.getByRole('button', { name: 'Rock', exact: true }).click();
  await screen
    .getByRole('button', { name: 'Minor riff: i–♭VI–♭VII–i · Natural minor', exact: true })
    .click();
  expect(labels(screen)).toEqual(['Cm · i', 'A♭ · ♭VI', 'B♭ · ♭VII', 'Cm · i']);
  await expect.element(screen.getByText(/^C natural minor/)).toBeVisible();

  const undo = screen.getByRole('button', { name: 'Undo: bring back your previous progression' });

  await undo.click();
  expect(labels(screen)).toEqual(['C · I', 'F · IV']);
  await expect.element(screen.getByText(/^C major/)).toBeVisible();
  await expect.element(undo).not.toBeInTheDocument();
});

test('after Clear, Undo brings back the chords and the selection', async () => {
  const { screen } = await app();

  await chip(screen, 'F · IV, chord 2').click();
  await screen.getByRole('button', { name: 'Clear', exact: true }).click();
  expect(labels(screen)).toEqual([]);
  await screen.getByRole('button', { name: 'Undo: bring back your previous progression' }).click();
  expect(labels(screen)).toEqual(['C · I', 'F · IV']);
  await expect.element(chip(screen, 'F · IV, chord 2')).toHaveAttribute('aria-pressed', 'true');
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
  await screen.getByRole('button', { name: 'Axis: I–V–vi–IV', exact: true }).click();
  s.tickThrough(IN_BAR_5, IN_BAR_5 + AFTER_LOAD);
  expect(labels(screen)).toEqual(['C · I', 'G · V', 'Am · vi', 'F · IV']);
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

  await expect.element(progression(screen).first()).toHaveAttribute('aria-current', 'true');

  const current = [...progression(screen).elements()].filter(
    (item) => item.getAttribute('aria-current') === 'true',
  );

  expect(current).toHaveLength(1);
});

test('Roll a progression gives four chords from the tonic', async () => {
  const { screen } = await app();

  await screen.getByRole('button', { name: 'Roll a progression' }).click();
  expect(labels(screen)).toHaveLength(4);
  expect(labels(screen)[0]).toBe('C · I');
});

test('Roll voicing and pattern changes the chord part summary', async () => {
  const { screen } = await app();
  const summary = () => screen.getByText(/^Chord part:/).element().textContent;
  const before = summary();

  await screen.getByText(/^Chord part:/).click();
  await screen.getByRole('button', { name: 'Roll voicing and pattern' }).click();
  expect(summary()).not.toBe(before);
});

const SAVED_SEED = 7;

/** The text of the arpeggiator's step grid alone. */
const arpGrid = (screen: Screen) =>
  [...screen.container.querySelectorAll('figure')]
    .find((figure) => figure.querySelector('figcaption')?.textContent.startsWith('Arpeggiator'))
    ?.textContent.trim();

test('Roll again changes the random notes and the saved seed', async () => {
  const { screen, store } = await app({
    ...BASE,
    parts: { arp: { on: true, mode: 'random', seed: SAVED_SEED } },
  });
  const seed = () =>
    (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { parts?: { arp?: { seed?: number } } })
      .parts?.arp?.seed;

  await screen.getByText(/^Arpeggiator:/).click();

  const notes = arpGrid(screen);

  expect(notes).toBeTruthy();
  await screen.getByRole('button', { name: 'Roll again' }).click();
  expect(typeof seed()).toBe('number');
  expect(seed()).not.toBe(SAVED_SEED);
  expect(arpGrid(screen)).not.toBe(notes);
});

test('Roll again shows in Random and Invent only', async () => {
  const { screen } = await app({ ...BASE, parts: { arp: { on: true, mode: 'up' } } });

  await screen.getByText(/^Arpeggiator:/).click();
  await expect.element(screen.getByRole('button', { name: 'Roll again' })).not.toBeInTheDocument();
});

test('Roll again shows in Invent and changes the arpeggio grid', async () => {
  const { screen } = await app({
    ...BASE,
    parts: { arp: { on: true, mode: 'invent', seed: SAVED_SEED } },
  });

  await screen.getByText(/^Arpeggiator:/).click();

  const notes = arpGrid(screen);

  expect(notes).toBeTruthy();
  await screen.getByRole('button', { name: 'Roll again' }).click();
  expect(arpGrid(screen)).not.toBe(notes);
});
