/** Tied over C, Am and Am again: every view says which notes ring on. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { SAVE_VERSION } from '$state/saved';

import { chip, closeDetail, openLane } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { BARS, RINGING, all, diceTop, expectOnePlace, mountBars } from './step-lines-fixtures';

const [C3, E3, G3, A3] = [60, 64, 67, 69];
const LINES = ['', `${RINGING} C3 E3.`, `${RINGING} C3 E3 A3.`];
const CHIPS = ['C · I, chord 1', 'Am · vi, chord 2', 'Am · vi, chord 3'];
const CHORDS = [
  [C3, E3, G3],
  [C3, E3, A3],
  [C3, E3, A3],
];

afterEach(async () => {
  await page.viewport(414, 896);
});

const RECORD = {
  version: SAVE_VERSION,
  tonic: 0,
  scale: 'major',
  meter: '4/4',
  progression: [1, 6, 6].map((degree) => ({ degree, borrowed: false, seventh: false })),
  parts: {
    chords: { voicing: 'close', voiceLeading: true, pattern: 'tied' },
    arp: { on: true },
  },
};

/** The line under the grid, as a person sees it. */
const line = (screen: Screen) => all(screen, '.step-lines')[0]?.innerText.trim();

const pitchesMarked = (screen: Screen, mark: string) =>
  all(screen, `[data-pitch][${mark}]`).map((key) => Number(key.dataset['pitch']));

const listed = (screen: Screen) => all(screen, '.notes li').map((item) => item.textContent.trim());

test('wide: the line, the squares, Notes to copy and the outlined keys say what rings', async () => {
  const { screen } = await mountBars(1280, 800, RECORD);

  // The third bar last, so that the notes keep it.
  for (const bar of BARS) {
    // A chord's card takes the notes' place; the notes, opened after it, keep its bar.
    await chip(screen, CHIPS[bar] ?? '').click();
    await openLane(screen, 'chords');
    await expect.poll(() => line(screen)).toBe(LINES[bar]);
    await expect.poll(() => pitchesMarked(screen, 'data-outline')).toEqual(CHORDS[bar]);
  }

  const kinds = all(screen, '[data-part="chords"] .cell').map((cell) => cell.dataset['kind']);

  expect(new Set(kinds)).toEqual(new Set(['held']));
  expect(listed(screen)).toEqual([
    'C · I: C3 E3 G3',
    'Am · vi: C3 (tied) E3 (tied) A3',
    'Am · vi: C3 (tied) E3 (tied) A3 (tied)',
  ]);
});

test('wide, playing: the dice stays put and the third bar lights the notes struck before it', async () => {
  const { screen, playTo } = await mountBars(1280, 800, RECORD);

  await openLane(screen, 'chords');
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();

  const tops: number[] = [];

  for (const bar of BARS) {
    await playTo(bar);
    await expect.poll(() => line(screen)).toBe(LINES[bar]);
    tops.push(diceTop(screen));
  }

  expectOnePlace(tops);
  await expect.poll(() => pitchesMarked(screen, 'data-lit~="chords"')).toEqual(CHORDS[2]);
});

test('at 360 px the line follows the loop and the dice does not move', async () => {
  const { screen, playTo } = await mountBars(360, 740, RECORD);

  await openLane(screen, 'chords');
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();

  const tops: number[] = [];

  for (const bar of BARS) {
    await playTo(bar);
    await expect.poll(() => line(screen)).toBe(LINES[bar]);
    tops.push(diceTop(screen));
  }

  expectOnePlace(tops);
  await chip(screen, 'Notes to copy').click();
  await expect.poll(() => listed(screen)[2]).toBe('Am · vi: C3 (tied) E3 (tied) A3 (tied)');
});

/** In B major, the seventh chord of iii twice, then that of V, with spread voicing. */
const SHARPS = {
  ...RECORD,
  tonic: 11,
  chordKind: 'seventh',
  progression: [3, 3, 5].map((degree) => ({ degree, borrowed: false, seventh: true })),
  parts: { chords: { voicing: 'spread', voiceLeading: true, pattern: 'tied' } },
};

test('at 375 px a line that wraps in one bar alone does not move the dice', async () => {
  const { screen, playTo } = await mountBars(375, 740, SHARPS);

  await openLane(screen, 'chords');
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();

  const tops: number[] = [];
  const rows: number[] = [];

  for (const bar of BARS) {
    await playTo(bar);

    const shown = all(screen, '.step-lines .shown')[0] as HTMLElement;
    const range = document.createRange();

    range.selectNodeContents(shown);
    rows.push(new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size);
    tops.push(diceTop(screen));
  }

  expect(rows.slice(1)).toEqual([2, 1]);
  expectOnePlace(tops);
});

test('the arpeggiator’s notes have no line, and nor has another rhythm', async () => {
  const { screen } = await mountBars(360, 740, RECORD);

  await openLane(screen, 'arp');
  await expect.element(screen.getByText('Arpeggiator, bar 1 of 3')).toBeVisible();
  expect(all(screen, '.step-lines')).toHaveLength(0);
  await closeDetail(screen);
  await openLane(screen, 'chords');
  await expect.poll(() => all(screen, '.step-lines').length).toBe(1);
  await screen.getByRole('combobox', { name: 'Rhythm' }).selectOptions('Block');
  await expect.poll(() => all(screen, '.step-lines').length).toBe(0);
});
