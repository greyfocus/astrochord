import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { DEFAULT_TEMPO, TEMPO_STEP } from '$core/time';
import { DEFAULT_STATE, recordOf, STORAGE_KEY } from '$state/saved';
import {
  chip,
  deferLoads,
  finishLoads,
  lane,
  LOOP,
  memoryStore,
  mountLoop,
  openLane,
  progression,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const UNDO = 'Undo: bring back what was replaced or cleared';
/** What is stored of a first visit. */
const FIRST_VISIT = { ...recordOf(DEFAULT_STATE), keyboardOpen: DEFAULT_STATE.keyboardOpen };
/** One step over a first visit's tempo. */
const FASTER = DEFAULT_TEMPO + TEMPO_STEP;
const SIZES = [
  [414, 896],
  [1280, 800],
] as const;

const tiles = (screen: Screen) =>
  [...progression(screen).elements()].map((item) => item.textContent.trim());
const clearAll = (screen: Screen) => chip(screen, 'Clear all');
const newIdea = (screen: Screen) => chip(screen, 'New idea').last();
const ideaInEmpty = (screen: Screen) => chip(screen, 'New idea').first();

async function first(width = 414, height = 896) {
  await page.viewport(width, height);

  const s = setup();
  const store = memoryStore();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store, kept: () => JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as object };
}

test.each(SIZES)('at %i wide a new idea is cleared to a first visit, and Undo', async (w, h) => {
  const { screen, kept } = await first(w, h);

  await expect.element(clearAll(screen)).toBeDisabled();
  await newIdea(screen).click();
  await expect.element(clearAll(screen)).toBeEnabled();

  const idea = kept();
  const chords = tiles(screen);

  await clearAll(screen).click();
  await expect.element(progression(screen)).toHaveLength(0);
  expect(kept()).toEqual(FIRST_VISIT);
  await expect.element(clearAll(screen)).toBeDisabled();
  await expect.element(ideaInEmpty(screen)).toHaveFocus();
  await chip(screen, UNDO).click();
  expect(kept()).toEqual(idea);
  expect(tiles(screen)).toEqual(chords);
  await expect.element(clearAll(screen)).toBeEnabled();
});

test('a part switched on with no chords is enough to clear, and its open notes show it off', async () => {
  const { screen, kept } = await first(1280, 800);

  await openLane(screen, 'bass');

  const bass = screen.getByRole('switch', { name: 'Bass line', exact: true });

  await bass.click();
  await expect.element(bass).toBeChecked();
  await clearAll(screen).click();
  expect(kept()).toEqual(FIRST_VISIT);
  await expect
    .element(lane(screen, 'bass').getByText('Off · tap to add a bass line'))
    .toBeVisible();
  await expect.element(bass).not.toBeChecked();
});

test('a playing loop stops, and Undo gives back its tempo and parts to play next', async () => {
  const { s, screen } = await mountLoop(1280, 800);
  const play = vi.spyOn(s.player, 'play');

  await openLane(screen, 'arp');
  await screen.getByRole('switch', { name: 'Arpeggiator', exact: true }).click();
  await chip(screen, 'Faster').click();

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  await clearAll(screen).click();
  await expect.element(chip(screen, 'Play')).toBeDisabled();
  expect(s.player.isPlaying()).toBe(false);
  await chip(screen, UNDO).click();
  expect(tiles(screen)).toEqual(LOOP);

  const played = s.engine.played.length;

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  expect(play.mock.calls.map(([, tempo]) => tempo)).toEqual([FASTER, FASTER]);
  s.tickThrough(0, 1);
  expect(new Set(s.engine.played.slice(played).map((note) => note.sound))).toEqual(
    new Set(['test', 'test-2']),
  );
});

test('a tapped chord still waiting for its sound is not struck', async () => {
  const { s, screen } = await first();
  const loads = deferLoads(s);

  await tapChord(screen, 'C · I');
  await clearAll(screen).click();
  await finishLoads(loads);
  expect(s.engine.played).toHaveLength(0);
});

test('an open chord card closes with its chord', async () => {
  const { screen } = await mountLoop(1280, 800);

  await chip(screen, 'Am · vi, chord 2').click();
  await expect.element(screen.getByText('Bar 2 of 4')).toBeVisible();
  await clearAll(screen).click();
  await expect.element(screen.getByText('Bar 2 of 4')).not.toBeInTheDocument();
});
