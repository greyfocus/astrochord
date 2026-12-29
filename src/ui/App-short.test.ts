import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  chip,
  lane,
  memoryStore,
  mountLoop,
  openLane,
  renderApp,
  settle,
  presetsUnstyled,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import { LANE_SWITCH_LABELS } from './part-copy.js';
import { UNDO_TEXT } from './preset-copy.js';
import { ALL_OFF_NOTE } from './stage-copy.js';

afterEach(async () => {
  await page.viewport(414, 896);
});

const SHORT = [
  [568, 320],
  [320, 568],
  [667, 375],
  [852, 393],
] as const;

const sheet = () => document.querySelector<HTMLElement>('.sheet') as HTMLElement;
const body = () => sheet().querySelector<HTMLElement>('.body') as HTMLElement;
const title = (screen: Screen) => screen.getByRole('heading', { name: 'Your progression' });
const status = (screen: Screen) => screen.container.querySelector('.bottom [role="status"]');
const close = (screen: Screen) => screen.getByRole('button', { name: 'Close sheet' });

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/**
 * Once the sheet rests: its top moves to where the stage, measured after it opens, ends. Waiting
 * for that movement, not for a time, holds however slowly a busy run draws.
 */
async function risen(): Promise<void> {
  do {
    // What has just been opened or measured starts moving by the second frame.
    await frame();
    await frame();
    await Promise.allSettled(
      sheet()
        .getAnimations()
        .map((each) => each.finished),
    );
  } while (sheet().getAnimations().length > 0);
}

const hidden = (element: Element) =>
  element.getBoundingClientRect().bottom - sheet().getBoundingClientRect().top;

/** Whether the element can be seen: not clipped away to nothing. */
const seen = (element: Element) => {
  const box = element.getBoundingClientRect();

  return box.width > 1 && box.height > 1;
};

test.each(SHORT)(
  'at %i by %i opening and closing never moves the page, and the sheet leaves room',
  async (width, height) => {
    const { screen } = await mountLoop(width, height);
    const openers = [
      () => chip(screen, 'Am · vi, chord 2'),
      () => screen.getByRole('button', { name: /▾$/ }),
    ];

    for (const opener of openers) {
      const element = opener().element() as HTMLElement;

      element.scrollIntoView({ block: 'center' });

      const at = window.scrollY;
      const scrollHeight = document.documentElement.scrollHeight;

      element.focus({ preventScroll: true });
      element.click();
      await risen();
      expect(window.scrollY, `open ${element.outerHTML.slice(0, 80)}`).toBe(at);
      expect(document.documentElement.scrollHeight).toBeGreaterThanOrEqual(scrollHeight);
      expect(body().clientHeight).toBeGreaterThanOrEqual(height === 320 ? 100 : 150);

      if (!element.matches('[data-focus-key="key"]'))
        expect(hidden(element)).toBeLessThanOrEqual(0);

      await close(screen).click();
      await settle();
      expect(window.scrollY).toBe(at);
      expect(document.activeElement).toBe(element);

      const box = element.getBoundingClientRect();

      expect(box.bottom).toBeGreaterThan(0);
      expect(box.top).toBeLessThan(window.innerHeight);
    }
  },
);

test('short: over a sheet the pinned stage is the tiles and the chord lane, at the very top', async () => {
  const { screen } = await mountLoop(852, 393);

  await chip(screen, 'Am · vi, chord 2').click();
  await risen();

  const tile = chip(screen, 'C · I, chord 1').element().getBoundingClientRect();

  expect(tile.top).toBeLessThan(12);
  expect(seen(title(screen).element().parentElement as Element)).toBe(false);
  expect(seen(screen.container.querySelector('[data-focus-key="explain"]') as HTMLElement)).toBe(
    false,
  );
  expect(hidden(lane(screen, 'chords').element())).toBeLessThanOrEqual(0);
  await close(screen).click();
  await expect.element(title(screen)).toBeVisible();
  expect(seen(title(screen).element().parentElement as Element)).toBe(true);
});

test('short: the progression card gives focus back to Explain', async () => {
  const { screen } = await mountLoop(852, 393);
  const explain = screen.getByRole('button', { name: 'Explain the progression' });

  await explain.click();
  await userEvent.keyboard('{Escape}');
  await expect.element(explain).toHaveFocus();
});

test.each([
  [852, 393],
  [393, 852],
])('at %i by %i "Sound on." is for screen readers only', async (width, height) => {
  const { screen } = await mountLoop(width, height);

  await expect.poll(() => status(screen)?.textContent).toBe('Sound on.');
  expect(seen(status(screen) as Element)).toBe(false);

  await openLane(screen, 'chords');
  expect(seen(status(screen) as Element)).toBe(false);
});

test('short: a failure stays in view over a sheet', async () => {
  await page.viewport(852, 393);

  const connectAudio = () => Promise.reject(new Error('no audio'));
  const screen = await renderApp({ connectAudio, store: memoryStore() });

  await chip(screen, 'C · I').click();
  await openLane(screen, 'chords');
  await expect.poll(() => status(screen)?.textContent).toMatch(/couldn't start/);
  await expect.poll(() => seen(status(screen) as Element)).toBe(true);
});

test('short: the chord card’s footer scrolls with the card', async () => {
  const { screen } = await mountLoop(852, 393);

  await chip(screen, 'C · I, chord 1').click();

  const footer = screen.container.querySelector('.footer') as HTMLElement;

  expect(getComputedStyle(footer).position).toBe('static');
});

test('short: behind a sheet the all-off line is for screen readers, and takes no room', async () => {
  const { screen } = await mountLoop(568, 320);
  const stage = () =>
    screen.getByRole('region', { name: 'Your progression' }).element().getBoundingClientRect();

  // Off by its lane's dot: over a sheet the chords' lane stays in use.
  await chip(screen, 'Am · vi, chord 2').click();
  await risen();

  const height = stage().height;

  await screen.getByRole('switch', { name: LANE_SWITCH_LABELS.chords, exact: true }).click();

  const region = screen.getByText(ALL_OFF_NOTE).element().closest('[role="status"]');
  const line = region?.parentElement as Element;

  expect(region).not.toBeNull();
  expect(getComputedStyle(line).display).not.toBe('none');
  expect(seen(line)).toBe(false);
  expect(stage().height).toBe(height);
});

test('short: behind another sheet a loaded preset’s line has no Undo to focus', async () => {
  const { screen } = await mountLoop(568, 320);
  const region = () =>
    screen.getByText('Loaded "Axis".').element().closest('[role="status"]') as Element;
  const line = () => region().parentElement as Element;
  const undo = () =>
    screen
      .getByRole('region', { name: 'Your progression' })
      .getByRole('button', { name: 'Undo', exact: true });
  const inView = () => [seen(line()), seen(undo().element())];

  await chip(screen, 'Presets').click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await risen();
  expect(inView()).toEqual([true, true]);

  await close(screen).click();
  await settle();
  await chip(screen, 'C · I, chord 1').click();
  await risen();
  expect(seen(line())).toBe(false);
  expect(region().textContent).toBe('Loaded "Axis".');
  expect(undo().elements()).toHaveLength(0);

  await close(screen).click();
  await settle();
  expect(inView()).toEqual([true, true]);
});

test.each([
  [414, 896],
  [568, 320],
])('at %i by %i the all-off line takes a new preset’s line’s place', async (width, height) => {
  const { screen } = await mountLoop(width, height);
  const undo = () => screen.getByRole('button', { name: UNDO_TEXT, exact: true });

  // The arpeggio starts off.
  await screen.getByRole('switch', { name: LANE_SWITCH_LABELS.chords, exact: true }).click();

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  await chip(screen, 'Presets').click();
  // In its style the preset would switch the chords on again.
  await presetsUnstyled(screen);
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await risen();

  const line = () => screen.getByText(ALL_OFF_NOTE).element().closest('.message') as Element;

  await expect.element(screen.getByText(ALL_OFF_NOTE)).toBeVisible();
  expect(seen(line())).toBe(true);
  expect(undo().elements()).toHaveLength(0);

  const top = sheet().getBoundingClientRect().top;

  await chip(screen, 'Stop').click();
  await expect.element(screen.getByText('Loaded "Axis".')).toBeVisible();
  await expect.element(undo()).toBeVisible();
  await risen();
  expect(sheet().getBoundingClientRect().top).toBe(top);
});
