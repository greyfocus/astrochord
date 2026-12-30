import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { STORAGE_KEY } from '$state/saved';
import {
  closeDetail,
  LOOP,
  lane,
  memoryStore,
  mountLoop,
  progression,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const WIDE = [1280, 800] as const;
const UNDO = 'Undo: bring back what was replaced or cleared';

async function empty(width = 414, height = 896) {
  await page.viewport(width, height);

  const s = setup();
  const store = memoryStore();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store };
}

const heading = (screen: Screen, name: string) => screen.getByRole('heading', { name });
const loadedLine = (screen: Screen) => screen.getByText(/^Loaded "Axis"\./);
const stage = (screen: Screen) => screen.getByRole('region', { name: 'Your progression' });
const button = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });
const tiles = (screen: Screen) =>
  [...progression(screen).elements()].map((item) => item.textContent.trim());

async function loadAxis(screen: Screen): Promise<void> {
  await button(screen, 'Presets').click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
}

test('an empty progression shows Start here, the lanes and nothing else in the stage', async () => {
  const { screen } = await empty();
  const names = () =>
    [...stage(screen).element().querySelectorAll('button')]
      .filter((each) => each.checkVisibility({ visibilityProperty: true }))
      .map(
        (each) =>
          each.getAttribute('data-focus-key') ??
          each.getAttribute('aria-label') ??
          each.textContent.trim(),
      );

  await expect.element(screen.getByText('Start here')).toBeVisible();
  expect(names()).toEqual([
    'explain',
    'start-idea',
    'try-preset',
    'Chords lane',
    'lane-chords',
    'sound-chords',
    'Arp lane',
    'lane-arp',
    'sound-arp',
    'Bass lane',
    'lane-bass',
    'sound-bass',
    'Drums lane',
    'lane-drums',
    'sound-drums',
  ]);
  await expect
    .element(lane(screen, 'chords').getByText('Add chords to hear them here.'))
    .toBeVisible();
  await expect.element(button(screen, 'Play')).toBeDisabled();
  await expect.element(screen.getByText('Add a chord to play.')).toBeVisible();
  expect(screen.getByText(/^Tap a (chord|lane) to /).elements()).toHaveLength(0);
  expect(screen.getByRole('button', { name: 'Keyboard' }).elements()).toHaveLength(0);
});

test('Start here is as wide as three tiles, the whole row', async () => {
  const { screen } = await empty();
  const box = (element: Element) => element.getBoundingClientRect();
  const start = screen.getByText('Start here').element().parentElement as HTMLElement;
  const columns = getComputedStyle(start.parentElement as HTMLElement).gridTemplateColumns;

  expect(columns.split(' ')).toHaveLength(3);
  expect(box(start).width).toBeCloseTo(box(lane(screen, 'chords').element()).width, -1);
});

test('New idea fills the empty row and takes focus to the progression', async () => {
  const { screen } = await empty();

  await stage(screen).getByRole('button', { name: 'New idea' }).click();
  await expect.element(progression(screen).first()).toBeVisible();
  await expect.element(screen.getByText('Start here')).not.toBeInTheDocument();
  await expect.element(heading(screen, 'Your progression')).toHaveFocus();
});

test('Try a preset opens the presets; closing them never leaves focus on the body', async () => {
  const { screen } = await empty();
  const opener = button(screen, 'Try a preset');

  await opener.click();
  await expect.element(heading(screen, 'Presets')).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.element(opener).toHaveFocus();
  await opener.click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await userEvent.keyboard('{Escape}');
  await expect.element(heading(screen, 'Your progression')).toHaveFocus();
});

test('loading a preset keeps the card open and says so, with Undo', async () => {
  const { screen } = await mountLoop();

  await loadAxis(screen);
  await expect.element(heading(screen, 'Presets')).toBeVisible();
  await expect.element(loadedLine(screen)).toBeVisible();
  await expect
    .element(screen.getByRole('button', { name: /^Axis/ }))
    .toHaveAttribute('aria-pressed', 'true');
  expect(tiles(screen)).toEqual(['C · I', 'G · V', 'Am · vi', 'F · IV']);
  await button(screen, 'Undo').click();
  expect(tiles(screen)).toEqual(LOOP);
  await expect.element(loadedLine(screen)).not.toBeInTheDocument();
  await expect.element(heading(screen, 'Your progression')).toHaveFocus();
});

test('the next change removes the Loaded line', async () => {
  const { screen } = await mountLoop();

  await loadAxis(screen);
  await closeDetail(screen);
  await expect.element(loadedLine(screen)).toBeVisible();
  await tapChord(screen, 'C · I');
  await expect.element(loadedLine(screen)).not.toBeInTheDocument();
});

test('Clear removes the Loaded line: the undo point is Clear’s now', async () => {
  const { screen } = await mountLoop();

  await loadAxis(screen);
  await closeDetail(screen);
  await button(screen, 'Explain the progression').click();
  await button(screen, 'Clear').click();
  await expect.element(loadedLine(screen)).not.toBeInTheDocument();
  await closeDetail(screen);
  await expect.element(button(screen, UNDO)).toBeEnabled();
});

test('the style last chosen stays chosen', async () => {
  const { screen } = await mountLoop();

  await button(screen, 'Presets').click();
  await button(screen, 'Jazz').click();
  await closeDetail(screen);
  await button(screen, 'Presets').click();
  await expect.element(button(screen, 'Jazz')).toHaveAttribute('aria-pressed', 'true');
});

test('Start again empties the progression and resets the parts; Undo brings both back', async () => {
  const { screen } = await mountLoop();
  const menu = button(screen, 'Menu');

  await lane(screen, 'arp').click();
  await screen.getByRole('switch', { name: 'Arpeggiator' }).click();
  await closeDetail(screen);
  await menu.click();
  await button(screen, 'Start again').click();

  await expect.element(progression(screen)).toHaveLength(0);
  await expect.element(lane(screen, 'arp').getByText('Off · tap to add an arpeggio')).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await button(screen, UNDO).click();
  expect(tiles(screen)).toEqual(LOOP);
  await expect
    .element(lane(screen, 'arp').getByText('Off · tap to add an arpeggio'))
    .not.toBeInTheDocument();
});

test('Start again while the loop plays stops it, and Undo restores what plays next', async () => {
  const { s, screen } = await mountLoop();

  await lane(screen, 'arp').click();
  await screen.getByRole('switch', { name: 'Arpeggiator' }).click();
  await closeDetail(screen);
  await button(screen, 'Play').click();
  await expect.element(button(screen, 'Stop')).toBeVisible();
  await button(screen, 'Menu').click();
  await button(screen, 'Start again').click();
  await expect.element(button(screen, 'Play')).toBeDisabled();
  expect(s.player.isPlaying()).toBe(false);
  await button(screen, UNDO).click();

  const played = s.engine.played.length;

  await button(screen, 'Play').click();
  await expect.element(button(screen, 'Stop')).toBeVisible();
  s.tickThrough(0, 1);
  expect(new Set(s.engine.played.slice(played).map((note) => note.sound))).toEqual(
    new Set(['test', 'test-2']),
  );
});

test('wide: the top bar holds the menu and Undo, and the menu opens in the pane', async () => {
  await page.viewport(...WIDE);

  const s = setup();
  const store = memoryStore();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });
  const header = page.elementLocator(screen.container.querySelector('header') as HTMLElement);

  await expect.element(header.getByRole('button', { name: UNDO })).toBeDisabled();
  await header.getByRole('button', { name: 'Menu' }).click();
  await expect.element(heading(screen, 'Menu')).toHaveFocus();
  await button(screen, 'Close pane').click();
  await expect.element(header.getByRole('button', { name: 'Menu' })).toHaveFocus();
  await tapChord(screen, 'C · I');
  await button(screen, 'Roll chords').first().click();
  await header.getByRole('button', { name: UNDO }).click();
  expect(tiles(screen)).toEqual(['C · I']);
  await expect.element(heading(screen, 'Your progression')).toHaveFocus();
  expect(store.getItem(STORAGE_KEY)).not.toBeNull();
});

test('wide: Presets opens in the pane', async () => {
  await page.viewport(...WIDE);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  await screen.getByRole('button', { name: 'Presets', exact: true }).click();
  await expect.element(heading(screen, 'Presets')).toHaveFocus();
});

test('compact: after Undo above the chords, Space does not roll again', async () => {
  const { screen } = await mountLoop();

  await screen.getByRole('button', { name: 'Roll chords', exact: true }).click();
  await button(screen, UNDO).click();
  await expect.element(heading(screen, 'Your progression')).toHaveFocus();
  await userEvent.keyboard(' ');
  expect(tiles(screen)).toEqual(LOOP);
});
