import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { PRESETS } from '$core/presets';
import { DEFAULT_STATE } from '$state/saved';
import { START_DELAY } from '$playback/player';
import { PRESETS_SUMMARY, UNDO_LABEL, presetLabel } from './preset-copy.js';
import { BAR, INTO_BAR, chip, lane, mountLoop, openLane } from './app-fixtures';
import type { Screen } from './app-fixtures';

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

  await screen.getByText(PRESETS_SUMMARY).click();
  await screen.getByRole('button', { name: 'Jazz', exact: true }).click();
  await screen
    .getByRole('button', {
      name: presetLabel(CIRCLE, DEFAULT_STATE.settings.tonic, 'major'),
      exact: true,
    })
    .click();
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

test('one hint at a time: the chord hint, then the lane hint', async () => {
  const { screen } = await mountLoop();
  const chordHint = () => screen.getByText('Tap a chord to explore it.').elements().length;
  const laneHint = () => screen.getByText('Tap a lane to change how it plays.').elements().length;

  expect([chordHint(), laneHint()]).toEqual([1, 0]);
  await chip(screen, 'C · I, chord 1').click();
  await close(screen);
  expect([chordHint(), laneHint()]).toEqual([0, 1]);
  await openLane(screen, 'chords');
  await close(screen);
  expect([chordHint(), laneHint()]).toEqual([0, 0]);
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
