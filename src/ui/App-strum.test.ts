/** Strum on screen: the line under the grid, the square that sounds and the rhythm's three buttons. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { START_DELAY } from '$playback/player';
import { SAVE_VERSION } from '$state/saved';

import { BAR, INTO_BAR, chip, memoryStore, openLane, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { box } from './roll-fixtures';

const FAST = 'Strummed: each note starts a 1/128 note after the one below.';
const SLOW = 'Strummed: each note starts a 1/32 note after the one below.';
const RINGING = 'Still ringing from the bar before:';
const BARS = [0, 1, 2];

afterEach(async () => {
  await page.viewport(414, 896);
});

/** C, then F twice: in Tied the second bar strikes two notes under a ringing one, the third none. */
const record = (pattern: string, strum: string) => ({
  version: SAVE_VERSION,
  tonic: 0,
  scale: 'major',
  meter: '4/4',
  progression: [1, 4, 4].map((degree) => ({ degree, borrowed: false, seventh: false })),
  parts: {
    chords: { voicing: 'close', voiceLeading: true, pattern, strum },
    arp: { on: true },
  },
});

async function mount(pattern: string, strum: string) {
  await page.viewport(360, 740);

  const s = setup();
  const screen = await renderApp({
    connectAudio: s.connectAudio,
    store: memoryStore(record(pattern, strum)),
  });
  let from = 0;

  /** Plays on until the bar, from 0, is sounding. */
  const playTo = async (bar: number) => {
    const time = START_DELAY + bar * BAR + INTO_BAR;

    s.tickThrough(from, time);
    from = time;
    await expect.element(screen.getByText(`Chord part, bar ${String(bar + 1)} of 3`)).toBeVisible();
  };

  await openLane(screen, 'chords');

  return { screen, playTo };
}

const all = (screen: Screen, selector: string) => [
  ...screen.container.querySelectorAll<HTMLElement>(selector),
];

/** The lines under the grid, top first, as a person sees them: empty for one that keeps its room. */
const lines = (screen: Screen) => all(screen, '.step-lines').map((each) => each.innerText.trim());

/** Where the dice stands within the sheet, which may itself be scrolled. */
const diceTop = (screen: Screen) =>
  box(chip(screen, 'Roll voicing and pattern').element()).top -
  box(all(screen, '.sheet-body')[0] as HTMLElement).top;

const strumButton = (screen: Screen, name: string) =>
  screen.getByRole('group', { name: 'Strum' }).getByRole('button', { name, exact: true });

async function play(screen: Screen): Promise<void> {
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
}

test('the strum’s line alone, gone with its room when Strum is Off', async () => {
  const { screen } = await mount('block', 'fast');

  await expect.poll(() => lines(screen)).toEqual([FAST]);

  const withLine = diceTop(screen);

  await strumButton(screen, 'Off').click();
  await expect.poll(() => lines(screen)).toEqual([]);
  expect(diceTop(screen)).toBeLessThan(withLine);
  await strumButton(screen, 'Slow').click();
  await expect.poll(() => lines(screen)).toEqual([SLOW]);
});

test('the tied line alone, and neither line for a rhythm without Tied or Strum', async () => {
  const { screen, playTo } = await mount('tied', 'off');

  await play(screen);
  await playTo(1);
  await expect.poll(() => lines(screen)).toEqual([`${RINGING} C3.`]);
  await screen.getByRole('combobox', { name: 'Rhythm' }).selectOptions('Block');
  await expect.poll(() => lines(screen)).toEqual([]);
});

test('both lines show, the strum’s first, and the dice stays put from bar to bar', async () => {
  const { screen, playTo } = await mount('tied', 'slow');
  const expected = [
    [SLOW, ''],
    [SLOW, `${RINGING} C3.`],
    ['', `${RINGING} C3 F3 A3.`],
  ];
  const tops: number[] = [];

  await play(screen);

  for (const bar of BARS) {
    await playTo(bar);
    await expect.poll(() => lines(screen)).toEqual(expected[bar]);
    tops.push(diceTop(screen));
  }

  for (const top of tops) expect(top).toBeCloseTo(tops[0] ?? 0, 0);
});

test('the square that holds a strike lights as it sounds', async () => {
  const { screen, playTo } = await mount('block', 'slow');

  await play(screen);
  await playTo(1);

  const current = () => all(screen, '[data-part="chords"] .cell[aria-current="step"]');

  await expect.poll(() => current().map((cell) => cell.innerText.trim())).toEqual(['F']);
});

test('a rhythm that cannot strum has no line, and keeps the choice for the next one', async () => {
  const { screen } = await mount('block', 'slow');
  const rhythm = screen.getByRole('combobox', { name: 'Rhythm' });

  await rhythm.selectOptions('Cascade');
  await expect.poll(() => lines(screen)).toEqual([]);
  await expect.element(screen.getByRole('group', { name: 'Strum' })).not.toBeInTheDocument();
  await rhythm.selectOptions('Pulse');
  await expect.element(strumButton(screen, 'Slow')).toHaveAttribute('aria-pressed', 'true');
});

test('the arpeggiator’s sheet has no strum line', async () => {
  const { screen } = await mount('block', 'fast');

  await chip(screen, 'Arp · on').click();
  await expect.element(screen.getByText('Arpeggiator, bar 1 of 3')).toBeVisible();
  expect(lines(screen)).toEqual([]);
});
