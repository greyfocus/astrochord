import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { PRESETS } from '$core/presets';
import { DEFAULT_STATE, SAVE_VERSION } from '$state/saved';
import { START_DELAY } from '$playback/player';
import { MAX_CHORDS } from '$state/progression';
import {
  BAR,
  INTO_BAR,
  lane,
  memoryStore,
  mountLoop,
  progression,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const COMPACT = [
  [320, 568],
  [393, 852],
  [834, 1194],
] as const;

const button = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

/** Scrolls the button to the middle, taps it and returns how far it moved. */
async function movedByTap(screen: Screen, name: string): Promise<number> {
  const element = button(screen, name).element();
  const top = () => element.getBoundingClientRect().top;

  element.scrollIntoView({ block: 'center' });

  const before = top();

  await tapChord(screen, name);
  await expect.poll(() => progression(screen).elements().length).toBeGreaterThan(0);
  await expect.poll(() => Math.abs(top() - before)).toBeLessThan(1);

  return top() - before;
}

test.each(COMPACT)('at %i by %i no chord button moves after a preset', async (width, height) => {
  const { screen } = await mountLoop(width, height);

  await button(screen, 'Presets').click();
  await screen.getByRole('button', { name: new RegExp(`^${PRESETS[0]?.name ?? ''}`) }).click();
  await button(screen, 'Close sheet').click();
  expect(await movedByTap(screen, 'C · I')).toBeCloseTo(0, 0);
});

test.each(COMPACT)(
  'at %i by %i no chord button moves at the first chord',
  async (width, height) => {
    await page.viewport(width, height);

    const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

    expect(await movedByTap(screen, 'C · I')).toBeCloseTo(0, 0);
  },
);

const OPEN = [...COMPACT, [768, 1024]] as const;

test.each(OPEN)(
  'at %i by %i nor when the keyboard row was left open, which shows nothing yet',
  async (width, height) => {
    await page.viewport(width, height);

    const store = memoryStore({ version: SAVE_VERSION, ...DEFAULT_STATE, keyboardOpen: true });
    const screen = await renderApp({ connectAudio: setup().connectAudio, store });

    await expect.element(screen.getByText('Start here')).toBeVisible();
    await expect.element(screen.getByRole('group', { name: /^Keyboard/ })).not.toBeInTheDocument();
    expect(await movedByTap(screen, 'C · I')).toBeCloseTo(0, 0);
    await expect.element(screen.getByRole('group', { name: /^Keyboard/ })).toBeVisible();
  },
);

const pane = (screen: Screen) =>
  screen.container.querySelector('[data-pane="middle"]') as HTMLElement;
const overflow = (screen: Screen) => pane(screen).scrollHeight - pane(screen).clientHeight;

test.each([
  [1024, 600],
  [1280, 641],
  [1280, 700],
  [1280, 737],
  [1024, 840],
  [1280, 840],
  [1024, 849],
  [1280, 849],
])('at %i by %i the stage does not overflow, empty or after a preset', async (width, height) => {
  await page.viewport(width, height);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  await expect.element(screen.getByText('Start here')).toBeVisible();
  await expect.poll(() => overflow(screen)).toBeLessThanOrEqual(0);
  await button(screen, 'Presets').click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await expect.element(screen.getByText(/^Loaded "Axis"\./)).toBeVisible();
  await expect.poll(() => overflow(screen)).toBeLessThanOrEqual(0);
});

test.each([
  [1024, 600],
  [1280, 720],
  [1280, 800],
])('at %i by %i no lane button’s box covers the notes', async (width, height) => {
  await page.viewport(width, height);

  const { screen } = await mountLoop(width, height);

  // Every lane on, so that each has its two buttons.
  for (const name of ['Arp lane', 'Bass lane', 'Drums lane']) {
    await screen.getByRole('switch', { name }).click();
  }

  await tapChord(screen, 'C · I');

  const boxes = () => [...screen.container.querySelectorAll('.lane .box')];

  await expect.poll(() => boxes().length).toBe(8);

  for (const box of boxes()) {
    const svg = box.closest('.lane')?.querySelector('.roll svg') as SVGElement;

    expect(box.getBoundingClientRect().bottom).toBeLessThanOrEqual(svg.getBoundingClientRect().top);
  }
});

const scroller = (screen: Screen) => screen.container.querySelector('.scroll') as HTMLElement;

test('at 1024 wide the position does not widen the grid', async () => {
  const { s, screen } = await mountLoop(1024, 768);

  await tapChord(screen, 'C · I');
  await button(screen, 'Play').click();
  await expect.element(button(screen, 'Stop')).toBeVisible();
  s.tickThrough(0, START_DELAY + INTO_BAR);
  await expect.element(screen.getByText('Bar 1 of 5 · C')).toBeVisible();
  expect(scroller(screen).scrollWidth).toBeLessThanOrEqual(scroller(screen).clientWidth);
});

const BARS = MAX_CHORDS;
const IN_LAST_BAR = START_DELAY + (BARS - 1) * BAR + INTO_BAR;

test('at 1024 wide a playing seventh chord in bar 16 is named in full', async () => {
  await page.viewport(1024, 768);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  for (let bar = 1; bar < BARS; bar += 1) await tapChord(screen, 'C · I');

  await button(screen, 'Sevenths').click();
  await tapChord(screen, 'G7 · V7');
  await button(screen, 'Play').click();
  await expect.element(button(screen, 'Stop')).toBeVisible();
  s.tickThrough(0, IN_LAST_BAR);

  const position = screen.getByText('Bar 16 of 16 · G7');

  await expect.element(position).toBeVisible();

  const box = position.element().getBoundingClientRect();
  const view = pane(screen).getBoundingClientRect();

  expect(box.left).toBeGreaterThanOrEqual(view.left);
  expect(box.right).toBeLessThanOrEqual(view.right);
});

test('at 1024 by 600 the Loaded line of a long name fits its one line while playing', async () => {
  await page.viewport(1024, 600);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await button(screen, 'Presets').click();
  await button(screen, 'Rock').click();
  await screen.getByRole('button', { name: /^Mixolydian rock/ }).click();
  await button(screen, 'Play').click();
  await expect.element(button(screen, 'Stop')).toBeVisible();
  s.tickThrough(0, START_DELAY + INTO_BAR);

  const text = screen.getByText('Loaded "Mixolydian rock".');

  await expect.element(text).toBeVisible();
  await expect.poll(() => screen.container.querySelector('[aria-current="true"]')).not.toBeNull();
  await expect.element(screen.getByText(/^Bar 1 of/)).not.toBeInTheDocument();

  const status = text.element();
  const line = status.parentElement as HTMLElement;

  expect(status.getBoundingClientRect().height).toBeLessThanOrEqual(line.clientHeight);
  expect(status.scrollWidth).toBeLessThanOrEqual(status.clientWidth);
  expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
});

/** Where the words themselves are drawn, whatever box holds them. */
function inked(element: Element): DOMRect {
  const range = document.createRange();

  range.selectNodeContents(element);

  return range.getBoundingClientRect();
}

test.each([
  [1024, 768],
  [320, 568],
])('at %i by %i the off lane keeps its words in view in a long row', async (width, height) => {
  await page.viewport(width, height);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  await button(screen, 'Sevenths').click();

  // The longest name both layouts show at once: every column is as wide as it.
  for (let bar = 0; bar < BARS; bar += 1) await tapChord(screen, 'Fmaj7 · IVmaj7');

  const row = scroller(screen);

  expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);

  for (const end of [0, row.scrollWidth]) {
    row.scrollLeft = end;

    const view = row.getBoundingClientRect();

    const note = screen.getByText('Off · tap to add an arpeggio').element();
    const label = lane(screen, 'arp').element().querySelector('span > span') as HTMLElement;

    for (const words of [note, label]) {
      await expect.poll(() => inked(words).left).toBeGreaterThanOrEqual(view.left);
      await expect.poll(() => inked(words).right).toBeLessThanOrEqual(view.right);
    }
  }
});
