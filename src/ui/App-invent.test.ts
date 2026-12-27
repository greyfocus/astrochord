import { expect, test } from 'vitest';
import { CHORD_SEED } from '$core/rhythm';
import { SAVE_VERSION, STORAGE_KEY } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import { chip, memoryStore, openLane, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';

const INVENTED = {
  version: SAVE_VERSION,
  tonic: 0,
  progression: [{ degree: 1, borrowed: false, seventh: false }],
  parts: { chords: { pattern: 'invent' } },
};

const savedSeed = (store: KeyValueStore) =>
  (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { parts?: { chords?: { seed?: number } } })
    .parts?.chords?.seed;

/** What the chord part's steps show: each square's kind and notes. */
const grid = (screen: Screen) =>
  [...screen.container.querySelectorAll('[data-part="chords"] .cell')]
    .map((cell) => `${cell.getAttribute('data-kind') ?? ''} ${cell.textContent.trim()}`)
    .join('|');

async function openChords() {
  const store = memoryStore(INVENTED);
  const screen = await renderApp({ connectAudio: setup().connectAudio, store });

  await openLane(screen, 'chords');
  await expect.poll(() => grid(screen)).not.toBe('');

  return { screen, store };
}

test('Invent another changes the grid and the saved seed', async () => {
  const { screen, store } = await openChords();
  const before = grid(screen);

  await chip(screen, 'Invent another').click();
  await expect.poll(() => grid(screen)).not.toBe(before);
  expect(savedSeed(store)).not.toBe(CHORD_SEED);
});

test('a typed seed changes the grid at once, and More names it when closed', async () => {
  const { screen, store } = await openChords();
  const before = grid(screen);

  await chip(screen, 'More').click();
  await screen.getByRole('textbox', { name: 'Seed' }).fill('7');
  await expect.poll(() => grid(screen)).not.toBe(before);
  expect(savedSeed(store)).toBe(7);
  await chip(screen, 'More · seed 7').click();
  await expect.element(screen.getByRole('textbox', { name: 'Seed' })).not.toBeInTheDocument();
});

test('Start again resets the seed, and Undo brings it back', async () => {
  const { screen, store } = await openChords();

  await chip(screen, 'Invent another').click();

  const seed = savedSeed(store);

  await chip(screen, 'Close sheet').click();
  await chip(screen, 'Menu').click();
  await chip(screen, 'Start again').click();
  expect(savedSeed(store)).toBe(CHORD_SEED);
  await chip(screen, 'Undo: bring back what was replaced or cleared').click();
  expect(savedSeed(store)).toBe(seed);
});
