import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { DEFAULT_TEMPO, secondsPerStep } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE, SAVE_VERSION } from '$state/saved';

import {
  chip,
  closeDetail,
  memoryStore,
  openLane,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const squares = (screen: Screen) => screen.container.querySelectorAll('figure [data-kind]');

/** The large roll's lines of one bar, of every kind. */
const rollLines = () =>
  [...document.querySelectorAll('dialog path[data-line]')].flatMap(
    (path) => path.getAttribute('d')?.match(/M/g) ?? [],
  ).length;

async function tripletArp(): Promise<Screen> {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await openLane(screen, 'arp');
  await screen.getByRole('switch', { name: 'Arpeggiator' }).click();
  await screen.getByRole('combobox', { name: 'Rate' }).selectOptions('1/8T');

  return screen;
}

test('at 1/8T the arp’s grid has 12 cells and the chords’ 16', async () => {
  const screen = await tripletArp();

  await expect.poll(() => squares(screen).length).toBe(12);
  await expect.element(screen.getByText(/^One square per triplet note\./)).toBeVisible();
  await closeDetail(screen);
  await openLane(screen, 'chords');
  await expect.poll(() => squares(screen).length).toBe(16);
});

test('the large roll draws the arp by its rate and the chords in sixteenths', async () => {
  const screen = await tripletArp();

  // Wide, where the lanes stay in reach beside the pane.
  await page.viewport(1280, 800);
  await screen.getByRole('button', { name: 'Larger arp notes' }).click();

  const dialog = screen.getByRole('dialog');

  await expect.poll(rollLines).toBe(12);
  await dialog.getByRole('button', { name: 'Chords', exact: true }).click();
  await expect.poll(rollLines).toBe(16);
  await dialog.getByRole('button', { name: 'Arp', exact: true }).click();
  await expect.poll(rollLines).toBe(12);
});

/** 1/8T with Hits 7 and Rotate 5 plays slots 0, 2, 4, 5, 7, 9 and 11 of 12: these gaps in turn. */
const GAPS_8T = [2, 2, 1, 2, 2, 2, 1];
/** More than a bar of gaps. */
const TOLD_APART = 10;
const SLOTS = 12;
const STEPS_8T = 16 / SLOTS;
/** Long enough for more than a bar of notes. */
const LISTEN = 6;

const SAVED = {
  ...DEFAULT_STATE,
  version: SAVE_VERSION,
  progression: [{ degree: 1, borrowed: false, seventh: false }],
  parts: {
    ...DEFAULT_PARTS,
    arp: { ...DEFAULT_PARTS.arp, on: true, rate: '1/8T', hits: 7, rotate: 5 },
  },
};

/** Plays on from `from`; the times between the arp's notes handed over, in steps. */
function arpGaps(s: ReturnType<typeof setup>, from: number): number[] {
  s.tickThrough(from, from + LISTEN);

  const times = s.engine.struck
    .filter((note) => note.channel === 'arp' && note.time > from + 1)
    .map((note) => note.time);

  return times.slice(1).map((time, i) => (time - (times[i] ?? 0)) / secondsPerStep(DEFAULT_TEMPO));
}

/** Expects the gaps of 1/8T with these Hits and Rotate, wherever in the bar they begin. */
function expectTripletGaps(gaps: readonly number[]): void {
  const slots = gaps.map((gap) => Math.round(gap / STEPS_8T)).slice(0, TOLD_APART);

  expect(slots).toHaveLength(TOLD_APART);
  expect([...GAPS_8T, ...GAPS_8T, ...GAPS_8T].join('')).toContain(slots.join(''));
}

async function expectMenus(screen: Screen, rate: string, hits: string): Promise<void> {
  const menu = (name: string) => screen.getByRole('combobox', { name, exact: true });

  await expect.element(menu('Rate')).toHaveDisplayValue(rate);
  await expect.element(menu('Hits')).toHaveDisplayValue(hits);
}

/** The wide top bar has the time signature as a select. */
const chooseMeter = (screen: Screen, meter: string) =>
  screen.getByRole('combobox', { name: 'Time signature' }).selectOptions(meter);

const starts = (screen: Screen) => screen.container.querySelectorAll('figure [data-kind="start"]');

test('1/8T with Hits and Rotate goes to 6/8 and back while playing', async () => {
  await page.viewport(1280, 800);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore(SAVED) });
  const rotate = screen.getByRole('combobox', { name: 'Rotate' });

  await openLane(screen, 'arp');
  await screen.getByRole('button', { name: /^More(?! orders)/ }).click();
  await chip(screen, 'Play').click();
  await expect.poll(() => s.player.isPlaying()).toBe(true);
  await expectMenus(screen, '1/8T', '7 of 12');
  await expect.element(rotate).toHaveDisplayValue('5');
  await expect.poll(() => starts(screen).length).toBe(7);
  expectTripletGaps(arpGaps(s, 0));

  await chooseMeter(screen, '6/8');
  await expectMenus(screen, '1/8', 'All');
  await expect.element(rotate).not.toBeInTheDocument();
  await expect.poll(() => squares(screen).length).toBe(12);
  await expect.poll(() => starts(screen).length).toBe(6);

  // Every eighth note: two steps apart.
  const straight = arpGaps(s, LISTEN);

  expect(straight.length).toBeGreaterThan(6);

  for (const gap of straight) expect(gap).toBeCloseTo(2);

  await chooseMeter(screen, '4/4');
  await expectMenus(screen, '1/8T', '7 of 12');
  await expect.element(rotate).toHaveDisplayValue('5');
  await expect.poll(() => starts(screen).length).toBe(7);
  expectTripletGaps(arpGaps(s, LISTEN * 2));
});
