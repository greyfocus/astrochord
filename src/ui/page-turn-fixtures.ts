/** The page over a long row, playing, and where its tiles stand. */
import { expect } from 'vitest';
import { page } from 'vitest/browser';

import { START_DELAY } from '$playback/player';
import { MAX_CHORDS } from '$state/progression';
import { SAVE_VERSION } from '$state/saved';

import { BAR, INTO_BAR, chip, memoryStore, renderApp, settle, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { tileKey } from './reveal.svelte.js';
import { SETTLE_MS } from './row-hold.js';

export const SMALL = { width: 320, height: 640 } as const;

export const TONIC = { degree: 1, borrowed: false, seventh: false };

export const tonics = (count: number) => Array.from({ length: count }, () => TONIC);

/** The page over a saved progression, by default 16 times C on the smallest phone. */
export async function mountRow(
  { width, height }: { width: number; height: number } = SMALL,
  saved: Readonly<Record<string, unknown>> = {},
) {
  await page.viewport(width, height);

  const s = setup();
  const record = {
    version: SAVE_VERSION,
    tonic: 0,
    scale: 'major',
    meter: '4/4',
    tempo: 96,
    chordKind: 'triad',
    progression: tonics(MAX_CHORDS),
    parts: { arp: { on: true } },
    ...saved,
  };
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore(record) });
  const clock = { s, bar: 0 };

  return { s, screen, clock };
}

export type Clock = Awaited<ReturnType<typeof mountRow>>['clock'];

export const scroller = (screen: Screen) =>
  screen.container.querySelector('.scroll') as HTMLElement;

/** The width of a classic page scroll bar, or some of it. */
const WIDER = 8;

/** Makes the row a little wider, as when a classic page scroll bar goes away. */
export function widen(screen: Screen): void {
  const row = scroller(screen);

  row.style.width = `${String(row.clientWidth + WIDER)}px`;
}

/** The tile of the chord at `position`, from 1. */
export const tile = (screen: Screen, position: number) =>
  screen.container.querySelector<HTMLElement>(
    `[data-focus-key="${tileKey(position - 1)}"]`,
  ) as HTMLElement;

export const tileCount = (screen: Screen) => screen.container.querySelectorAll('.tile').length;

/** The left and right ends of what shows of the row, clear of the fades. */
function clear(screen: Screen) {
  const view = scroller(screen).getBoundingClientRect();
  const fade = (edge: string) =>
    screen.container.querySelector(`[data-fade="${edge}"]`)?.getBoundingClientRect();

  return {
    left: fade('before')?.right ?? view.left,
    right: fade('after')?.left ?? view.right,
  };
}

export function whole(screen: Screen, position: number): boolean {
  const box = tile(screen, position).getBoundingClientRect();
  const { left, right } = clear(screen);

  return box.left >= left - 1 && box.right <= right + 1;
}

/** Whether any of the tile shows, clear of the fades. */
export function seen(screen: Screen, position: number): boolean {
  const box = tile(screen, position).getBoundingClientRect();
  const { left, right } = clear(screen);

  return Math.min(box.right, right) - Math.max(box.left, left) > 1;
}

export function firstWhole(screen: Screen): number {
  for (let position = 1; position <= tileCount(screen); position += 1)
    if (whole(screen, position)) return position;

  return 0;
}

/** How far the row can still go on to the right. */
export const toEnd = (screen: Screen) => {
  const row = scroller(screen);

  return row.scrollWidth - row.clientWidth - row.scrollLeft;
};

/** Waits out the frame in which the browser tells of a scroll. */
export const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/** Scrolls as the user would, and lets the page hear of it. */
export async function scrollRow(screen: Screen, left: number): Promise<void> {
  scroller(screen).scrollLeft = left;
  await frames();
}

/** Scrolls until this part of the tile's width is under the left fade or past it. */
export async function cut(screen: Screen, position: number, part: number): Promise<void> {
  const row = scroller(screen);
  const box = tile(screen, position).getBoundingClientRect();
  const fade = Number.parseFloat(getComputedStyle(row).scrollPaddingLeft);
  const past = box.left - row.getBoundingClientRect().left - fade + box.width * part;

  await scrollRow(screen, row.scrollLeft + past);
}

export async function pressPlay(screen: Screen): Promise<void> {
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
}

/** Waits for the page to show this chord as playing, and then for what follows from it. */
export async function sounding(screen: Screen, position: number): Promise<void> {
  await expect
    .poll(() => tile(screen, position).parentElement?.getAttribute('aria-current'))
    .toBe('true');
  await settle();
}

/** Moves the clock into the bar `bar` of playing, from 1, counting on over the loop's restarts. */
export async function toBar(screen: Screen, clock: Clock, bar: number, chords = MAX_CHORDS) {
  clock.bar = bar;
  clock.s.at(START_DELAY + (bar - 1) * BAR + INTO_BAR);
  await sounding(screen, ((bar - 1) % chords) + 1);
}

/** One bar at a time, up to and including `bar`. */
export async function playTo(screen: Screen, clock: Clock, bar: number, chords = MAX_CHORDS) {
  for (let next = clock.bar + 1; next <= bar; next += 1) await toBar(screen, clock, next, chords);
}

/** Press Play, then into the first bar. */
export async function start(screen: Screen, clock: Clock, chords = MAX_CHORDS): Promise<void> {
  await pressPlay(screen);
  await toBar(screen, clock, 1, chords);
}

/** Plays on until the next tile is not whole: the next bar line turns the page. */
export async function playToEdge(screen: Screen, clock: Clock): Promise<number> {
  while (whole(screen, clock.bar + 1)) await toBar(screen, clock, clock.bar + 1);

  return clock.bar;
}

const MARGIN_MS = 100;

/** Long enough for a row that was let go to have turned, if it was going to. */
export const pastSettle = () =>
  new Promise((resolve) => setTimeout(resolve, SETTLE_MS + MARGIN_MS));

/** Opens a chord's card by its tile; the tap holds the row for a moment, which is waited out. */
export async function openCard(screen: Screen, position: number): Promise<void> {
  await screen
    .getByRole('button', { name: `C · I, chord ${String(position)}`, exact: true })
    .click();
  await expect.element(removeButton(screen, position)).toBeVisible();
  await pastSettle();
}

export const removeButton = (screen: Screen, position: number) =>
  chip(screen, `Remove C · I, chord ${String(position)}`);

export const closeCard = (screen: Screen) =>
  screen.getByRole('button', { name: /^Close (sheet|pane)$/ }).click();
