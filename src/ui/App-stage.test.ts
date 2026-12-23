import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { PRESETS } from '$core/presets';
import { MAX_CHORDS } from '$state/progression';
import { START_DELAY } from '$playback/player';
import { UNDO_LABEL } from './preset-copy.js';
import { tileKey } from './reveal.svelte.js';
import {
  BAR,
  INTO_BAR,
  chip,
  lane,
  memoryStore,
  mountLoop,
  openLane,
  renderApp,
  setup,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import {
  TONIC,
  frames,
  mountRow,
  playTo,
  scrollRow,
  scroller,
  seen,
  start,
  whole,
} from './page-turn-fixtures';

const TOUCH_TARGET = 44;

afterEach(async () => {
  await page.viewport(414, 896);
});

const steps = (screen: Screen) => screen.container.querySelector('figcaption')?.textContent;

const close = (screen: Screen) =>
  screen.getByRole('button', { name: /^Close (sheet|pane)$/ }).click();

test.each([
  [414, 896],
  [1280, 800],
])('at %i by %i a part opened over a chord keeps showing its bar', async (width, height) => {
  const { s, screen } = await mountLoop(width, height);

  await chip(screen, 'F · IV, chord 3').click();
  await openLane(screen, 'chords');
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 3 of 4');

  // The playing bar wins while playing.
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.at(START_DELAY + BAR + INTO_BAR);
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 2 of 4');
  await chip(screen, 'Stop').click();
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 3 of 4');

  // Until the part sheet closes.
  await close(screen);
  await openLane(screen, 'chords');
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 1 of 4');
});

test.each(['button', 'Escape'])('closing a chord card with %s gives bar 1', async (how) => {
  const { screen } = await mountLoop();

  await chip(screen, 'F · IV, chord 3').click();

  if (how === 'Escape') await userEvent.keyboard('{Escape}');
  else await close(screen);

  await openLane(screen, 'chords');
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 1 of 4');
});

const CIRCLE = PRESETS.find((preset) => preset.id === 'circle');

/** Loads the five-chord Circle preset in C major. */
async function loadCircle(screen: Screen): Promise<void> {
  if (CIRCLE === undefined) throw new Error('no preset');

  await screen.getByRole('button', { name: 'Presets', exact: true }).click();
  await screen.getByRole('button', { name: 'Jazz', exact: true }).click();
  await screen.getByRole('button', { name: new RegExp(`^${CIRCLE.name}`) }).click();
}

test('a kept bar that no longer exists gives bar 1, also when chords come back', async () => {
  const { screen } = await mountLoop(1280, 800);

  await loadCircle(screen);
  await screen.getByRole('button', { name: /, chord 5$/ }).click();
  await openLane(screen, 'chords');
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 5 of 5');
  await chip(screen, UNDO_LABEL).click();
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 1 of 4');
  await chip(screen, 'F · IV').click();
  await expect.poll(() => steps(screen)).toBe('Chord part, bar 1 of 5');
});

test('a preset one bar longer scrolls the row to its start', async () => {
  const { screen } = await mountLoop(320, 640);
  const scroller = screen.container.querySelector('.scroll') as HTMLElement;

  await loadCircle(screen);
  await expect.element(screen.getByRole('button', { name: /, chord 5$/ })).toBeInTheDocument();

  const out = () => {
    const first = screen.getByRole('button', { name: /, chord 1$/ }).element();

    return scroller.getBoundingClientRect().left - first.getBoundingClientRect().left;
  };

  await expect.poll(out).toBeLessThanOrEqual(0);
  expect(scroller.scrollLeft).toBe(0);
});

test.each([1280, 1024])('wide %i shows both lanes in full at 600 high', async (width) => {
  const { screen } = await mountLoop(width, 600);
  const pane = screen.container.querySelector('[data-pane="middle"]') as HTMLElement;

  for (const part of ['chords', 'arp'] as const) {
    await expect
      .poll(
        () =>
          lane(screen, part).element().getBoundingClientRect().bottom -
          pane.getBoundingClientRect().bottom,
      )
      .toBeLessThanOrEqual(0);
  }

  expect(pane.scrollTop).toBe(0);
});

const CHORD_HINT = 'Tap a chord to explore it.';
const LANE_HINT = 'Tap a lane to change how it plays.';

const hints = (screen: Screen) =>
  [CHORD_HINT, LANE_HINT].map((hint) => screen.getByText(hint, { exact: false }).elements().length);

test.each([
  ['tile', 'lane'],
  ['lane', 'tile'],
])('each hint shows until its own is tapped: %s, then %s', async (first, second) => {
  const { screen } = await mountLoop();

  const tap = async (what: string) => {
    if (what === 'tile') await chip(screen, 'C · I, chord 1').click();
    else await openLane(screen, 'chords');

    await close(screen);
  };

  expect(hints(screen)).toEqual([1, 1]);
  await tap(first);
  expect(hints(screen)).toEqual(first === 'tile' ? [0, 1] : [1, 0]);
  await tap(second);
  expect(hints(screen)).toEqual([0, 0]);
});

test.each([
  [320, 640],
  [1024, 768],
])('at %i by %i both hints fit the one message line', async (width, height) => {
  const { screen } = await mountLoop(width, height);
  const text = screen.getByText(`${CHORD_HINT} ${LANE_HINT}`).element();
  const line = text.parentElement as HTMLElement;

  expect(line.getBoundingClientRect().height).toBe(TOUCH_TARGET);
  expect(text.getBoundingClientRect().height).toBeLessThanOrEqual(TOUCH_TARGET);
  expect(line.scrollHeight).toBeLessThanOrEqual(TOUCH_TARGET);
});

test('at 1024 by 768 the position and a hint fit the line while playing', async () => {
  await page.viewport(1024, 768);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await screen.getByRole('combobox', { name: 'Key' }).selectOptions('D♭');
  await chip(screen, 'Sevenths').click();

  for (let added = 0; added < MAX_CHORDS; added += 1) await chip(screen, 'G♭maj7 · IVmaj7').click();

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.at(START_DELAY + (MAX_CHORDS - 1) * BAR + INTO_BAR);

  const position = screen.getByText('Bar 16 of 16 · G♭maj7');

  await expect.element(position).toBeVisible();

  const line = position.element().parentElement as HTMLElement;

  // The first hint only: both would wrap to a third line beside the position.
  expect(hints(screen)).toEqual([1, 0]);
  expect(line.scrollHeight).toBeLessThanOrEqual(line.clientHeight);
  expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);

  for (const text of line.querySelectorAll('p'))
    expect(text.getBoundingClientRect().height).toBeLessThanOrEqual(TOUCH_TARGET);

  await chip(screen, 'Stop').click();
  await expect.poll(() => hints(screen)).toEqual([1, 1]);
});

/** The outline as drawn, which tells focus apart from selection. */
const outline = (element: Element) => {
  const style = getComputedStyle(element);

  return `${style.outlineStyle} ${style.outlineColor}`;
};

test.each(['chords', 'tile'] as const)('focus shows on an open %s', async (what) => {
  const { screen } = await mountLoop(1280, 800);
  const element = (
    what === 'tile' ? chip(screen, 'C · I, chord 1') : lane(screen, 'chords')
  ).element() as HTMLElement;

  element.focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(element).toHaveAttribute('aria-expanded', 'true');
  element.blur();

  const selected = outline(element);

  // From the keyboard, so that the focus is one the browser shows.
  element.focus();
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await userEvent.keyboard('{Tab}');
  expect(document.activeElement).toBe(element);
  expect(outline(element)).not.toBe(selected);
});

test('a scale that widens the names keeps the open tile in view', async () => {
  await page.viewport(1024, 768);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const scroller = screen.container.querySelector('.scroll') as HTMLElement;
  // Its name changes with the scale.
  const last = () =>
    screen.container.querySelector<HTMLElement>(
      `[data-focus-key="${tileKey(MAX_CHORDS - 1)}"]`,
    ) as HTMLElement;

  for (let added = 0; added < MAX_CHORDS; added += 1) await chip(screen, 'G · V').click();

  last().click();

  const past = () => last().getBoundingClientRect().right - scroller.getBoundingClientRect().right;

  await expect.poll(past).toBeLessThanOrEqual(0);

  const width = scroller.scrollWidth;

  await screen.getByRole('combobox', { name: 'Scale' }).selectOptions('Phrygian');
  await expect.poll(() => scroller.scrollWidth).toBeGreaterThan(width);
  await expect.poll(past).toBeLessThanOrEqual(0);
});

test('a tempo or time signature change leaves a scrolled row where it is', async () => {
  await page.viewport(1024, 768);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const scroller = screen.container.querySelector('.scroll') as HTMLElement;
  const last = () =>
    screen.container.querySelector<HTMLElement>(
      `[data-focus-key="${tileKey(MAX_CHORDS - 1)}"]`,
    ) as HTMLElement;
  const past = () => last().getBoundingClientRect().right - scroller.getBoundingClientRect().right;

  for (let added = 0; added < MAX_CHORDS; added += 1) await chip(screen, 'G · V').click();

  last().click();
  await expect.poll(past).toBeLessThanOrEqual(0);
  scroller.scrollLeft = 0;
  expect(past()).toBeGreaterThan(0);

  await chip(screen, 'Faster').click();
  await chip(screen, '3/4').click();
  await expect.element(chip(screen, '3/4')).toHaveAttribute('aria-pressed', 'true');
  expect(scroller.scrollLeft).toBe(0);

  await screen.getByRole('combobox', { name: 'Scale' }).selectOptions('Phrygian');
  await expect.poll(past).toBeLessThanOrEqual(0);
});

/** Playing on wide, up to `bar`, over a row of 16 G, whose names change with the scale. */
async function playingFifths(bar: number) {
  const progression = Array.from({ length: MAX_CHORDS }, () => ({ ...TONIC, degree: 5 }));
  const mounted = await mountRow({ width: 1024, height: 768 }, { progression });

  await start(mounted.screen, mounted.clock);
  await playTo(mounted.screen, mounted.clock, bar);

  return mounted;
}

/** Changes the scale, and waits for the wider names. */
async function widen(screen: Screen): Promise<void> {
  const width = scroller(screen).scrollWidth;

  await screen.getByRole('combobox', { name: 'Scale' }).selectOptions('Phrygian');
  await expect.poll(() => scroller(screen).scrollWidth).toBeGreaterThan(width);
  await frames();
}

test('a scale that widens the names keeps the playing chord in view', async () => {
  const { screen } = await playingFifths(MAX_CHORDS);

  await widen(screen);
  await expect.poll(() => whole(screen, MAX_CHORDS)).toBe(true);
});

test('a scale that widens the names leaves a row scrolled away from the playing chord', async () => {
  const { screen } = await playingFifths(1);

  await scrollRow(screen, scroller(screen).scrollWidth);
  expect(seen(screen, 1)).toBe(false);
  await widen(screen);
  expect(seen(screen, 1)).toBe(false);
});
