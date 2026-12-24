import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { START_DELAY } from '$playback/player';

import {
  BAR,
  INTO_BAR,
  LOOP,
  memoryStore,
  renderApp,
  setup,
  tapChord,
  openLane,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import type { ConnectAudio } from './audio-link.svelte.js';
import {
  NEAR,
  PHONE,
  TOUCH,
  box,
  closeRoll,
  dialog,
  expander,
  find,
  inDialog,
  mount,
  noAudio,
  openRoll,
  turnOn,
} from './roll-app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

test('a scrolled row keeps ⤢ in view', async () => {
  await page.viewport(...PHONE);

  const screen = await renderApp({ connectAudio: noAudio, store: memoryStore() });

  for (let i = 0; i < 16; i += 1) await tapChord(screen, LOOP[0] as string);

  await turnOn(screen, 'Arp');
  await turnOn(screen, 'Bass');

  const row = find(screen, '.scroll') as HTMLElement;

  row.scrollLeft = (row.scrollWidth - row.clientWidth) / 2;

  for (const part of ['chords', 'arp', 'bass'] as const) {
    const own = box(expander(screen, part) as HTMLElement);

    expect(own.right).toBeLessThanOrEqual(box(row).right + NEAR);
    expect(own.left).toBeGreaterThanOrEqual(box(row).right - 2 * TOUCH);
  }
});

test('rotated with another lane’s sheet open, focus stays off the body', async () => {
  const { screen } = await mount([1194, 834]);

  await openLane(screen, 'bass');
  await openRoll(screen, 'chords');
  await page.viewport(834, 1194);
  await expect.element(page.elementLocator(dialog(screen) as HTMLElement)).toBeVisible();
  await closeRoll(screen);
  await expect.poll(() => document.activeElement).toBe(expander(screen, 'bass'));
});

type Span = Pick<DOMRect, 'top' | 'bottom'>;

/** The boxes of the dialog's controls: the parts, ✕ and Play. */
const controls = (screen: Screen) =>
  [...(dialog(screen)?.querySelectorAll('button') ?? [])].map((each) => {
    const { left, top, right, bottom, width, height } = box(each);

    return { name: each.textContent.trim(), left, top, right, bottom, width, height };
  });

const overlapsInHeight = (a: Span, b: Span) => a.top < b.bottom && b.top < a.bottom;

test.each([
  [852, 393, true],
  [320, 640, false],
  [568, 320, false],
  [393, 852, false],
])('at %i by %i the parts and Play share a line: %s', async (width, height, shared) => {
  const { screen } = await mount([width, height]);

  await openRoll(screen, 'chords');

  const named = (name: string) => {
    const found = controls(screen).find((each) => each.name === name);

    if (found === undefined) throw new Error(`no ${name}`);

    return found;
  };

  expect(overlapsInHeight(named('Chords'), named('Play'))).toBe(shared);
  expect(overlapsInHeight(named('✕'), named('Chords'))).toBe(true);
});

/** Sixteen sevenths in G major, the twelfth being F♯m7♭5, whose name is long. */
const LONG = {
  version: 1,
  tonic: 7,
  scale: 'major',
  chordKind: 'seventh',
  progression: Array.from({ length: 16 }, (_, i) => ({
    degree: i === 11 ? 7 : (i % 6) + 1,
    borrowed: false,
    seventh: true,
  })),
};

function expectClear(screen: Screen, width: number, height: number): void {
  const all = controls(screen);
  const shown = dialog(screen) as HTMLElement;

  expect(all).toHaveLength(5);
  expect(shown.scrollWidth).toBeLessThanOrEqual(shown.clientWidth);

  for (const [i, own] of all.entries()) {
    expect(own.width, `${own.name} width`).toBeGreaterThanOrEqual(TOUCH);
    expect(own.height, `${own.name} height`).toBeGreaterThanOrEqual(TOUCH);
    expect(own.left, own.name).toBeGreaterThanOrEqual(0);
    expect(own.top, own.name).toBeGreaterThanOrEqual(0);
    expect(own.right, own.name).toBeLessThanOrEqual(width);
    expect(own.bottom, own.name).toBeLessThanOrEqual(height);

    for (const other of all.slice(i + 1)) {
      const apart =
        own.right <= other.left + NEAR ||
        other.right <= own.left + NEAR ||
        own.bottom <= other.top + NEAR ||
        other.bottom <= own.top + NEAR;

      expect(apart, `${own.name} and ${other.name}`).toBe(true);
    }
  }

  expectTextClear(screen, width);
}

/** The position and the status, as far as they show, are whole and under no button. */
function expectTextClear(screen: Screen, width: number): void {
  const texts = dialog(screen)?.querySelectorAll(
    '.position, [role="status"]:not(.visually-hidden)',
  );
  const area = box(find(screen, 'dialog .roll-scroll') as HTMLElement);

  for (const text of texts ?? []) {
    const range = document.createRange();

    range.selectNodeContents(text);

    for (const line of range.getClientRects()) {
      expect(line.right).toBeLessThanOrEqual(width);
      expect(overlapsInHeight(line, area)).toBe(false);

      for (const own of controls(screen))
        expect(
          line.right <= own.left + NEAR ||
            own.right <= line.left + NEAR ||
            !overlapsInHeight(line, own),
          `${text.textContent} and ${own.name}`,
        ).toBe(true);
    }
  }
}

/** How many of the keyboard's keys are whole under the ruler. */
function rowsShown(screen: Screen): number {
  const scroller = find(screen, 'dialog .roll-scroll') as HTMLElement;
  const top = box(find(screen, 'dialog .top') as HTMLElement).bottom;
  const bottom = box(scroller).top + scroller.clientHeight;

  return [...scroller.querySelectorAll('.key')].filter(
    (key) => box(key).top >= top - NEAR && box(key).bottom <= bottom + NEAR,
  ).length;
}

const SIZES = [
  [320, 640],
  [568, 320],
  [852, 393],
  [393, 852],
] as const;

/** The least rows a short phone on its side shows. */
const SHORT_ROWS = 7;

/** The chords' notes of the long loop, the arpeggiator and bass off. */
async function openLong(size: readonly [number, number], connectAudio: ConnectAudio) {
  await page.viewport(...size);

  const screen = await renderApp({ connectAudio, store: memoryStore(LONG) });

  await openRoll(screen, 'chords');
  await expect.poll(() => rowsShown(screen)).toBeGreaterThan(0);

  return screen;
}

test.each(SIZES)('nothing is cut or overlaps at %i by %i, at bar 12', async (width, height) => {
  const s = setup();
  const screen = await openLong([width, height], s.connectAudio);

  await userEvent.keyboard(' ');
  await expect.poll(() => s.player.isPlaying()).toBe(true);
  s.at(START_DELAY + 11 * BAR + INTO_BAR);
  await expect.element(screen.getByText('Bar 12 of 16 · F♯m7♭5').last()).toBeVisible();
  expectClear(screen, width, height);

  if (height === 320) expect(rowsShown(screen)).toBeGreaterThanOrEqual(SHORT_ROWS);
});

test.each(SIZES)(
  'nothing is cut or overlaps at %i by %i, with failed sound',
  async (width, height) => {
    const screen = await openLong([width, height], noAudio);

    await inDialog(screen).getByRole('button', { name: 'Play' }).click();
    await expect.element(inDialog(screen).getByText(/^Sound couldn't start/)).toBeVisible();
    expectClear(screen, width, height);

    if (height === 320) expect(rowsShown(screen)).toBeGreaterThanOrEqual(SHORT_ROWS);
  },
);

test('audio that fails says so in the notes', async () => {
  await page.viewport(...PHONE);

  const screen = await renderApp({ connectAudio: noAudio, store: memoryStore(LONG) });

  await openRoll(screen, 'chords');
  await inDialog(screen).getByRole('button', { name: 'Play' }).click();
  await expect.element(inDialog(screen).getByText(/^Sound couldn't start/)).toBeVisible();
});
