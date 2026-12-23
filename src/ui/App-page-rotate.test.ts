import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { MAX_CHORDS } from '$state/progression';

import type { Screen } from './app-fixtures';
import {
  frames,
  mountRow,
  openCard,
  pastSettle,
  playTo,
  playToEdge,
  removeButton,
  scrollRow,
  scroller,
  seen,
  start,
  tileCount,
  TONIC,
  toBar,
  whole,
  widen,
} from './page-turn-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

interface Size {
  readonly width: number;
  readonly height: number;
}

const TABLET = { width: 834, height: 1194 } as const;
const LANDSCAPE = { width: 1194, height: 834 } as const;

async function resize({ width, height }: Size = LANDSCAPE): Promise<void> {
  await page.viewport(width, height);
  await frames();
  await frames();
}

test('turning a tablet keeps the playing chord in view', async () => {
  const { screen, clock } = await mountRow(TABLET);

  await start(screen, clock);
  await playTo(screen, clock, 12);
  expect(whole(screen, 12)).toBe(true);
  await resize();
  await expect.poll(() => whole(screen, 12)).toBe(true);
});

/** F♯ major sevenths: wider than the tablet upright. */
const SEVENTHS = {
  tonic: 6,
  chordKind: 'seventh',
  progression: Array.from({ length: MAX_CHORDS }, () => ({ ...TONIC, seventh: true })),
};

const END = Number.MAX_SAFE_INTEGER;

test.each([
  { bar: 1, left: END },
  { bar: 14, left: 30 },
])(
  'turning a tablet leaves a row scrolled away from bar $bar where it was',
  async ({ bar, left }) => {
    const { screen, clock } = await mountRow(TABLET, SEVENTHS);

    await start(screen, clock);
    await playTo(screen, clock, bar);
    await scrollRow(screen, left);

    const away = scroller(screen).scrollLeft;

    expect(away).toBeGreaterThan(0);
    expect(seen(screen, bar)).toBe(false);
    await resize();
    expect(scroller(screen).scrollLeft).toBe(away);
    expect(seen(screen, bar)).toBe(false);
  },
);

test('turning a tablet with nothing playing leaves the row where it was', async () => {
  const { screen } = await mountRow(TABLET, SEVENTHS);

  await scrollRow(screen, END);

  const away = scroller(screen).scrollLeft;

  expect(away).toBeGreaterThan(0);
  await resize();
  expect(scroller(screen).scrollLeft).toBe(away);
});

test('turning a tablet there and back keeps a chord that came into view between', async () => {
  const { screen, clock } = await mountRow(LANDSCAPE, SEVENTHS);

  await start(screen, clock);
  await scrollRow(screen, END);
  await resize(TABLET);
  await playTo(screen, clock, 8);
  expect(whole(screen, 8)).toBe(true);
  await resize(LANDSCAPE);
  expect(whole(screen, 8)).toBe(true);

  const edge = await playToEdge(screen, clock);

  await toBar(screen, clock, edge + 1);
  expect(whole(screen, edge + 1)).toBe(true);
});

/** Gives the row this width until the page has heard of it, as a layout on the way may. */
async function passThrough(screen: Screen, width: number): Promise<void> {
  scroller(screen).style.width = `${String(width)}px`;
  await frames();
  await frames();
}

async function restoreWidth(screen: Screen): Promise<void> {
  scroller(screen).style.width = '';
  await frames();
  await frames();
}

// A turn told in the middle of a frame passes on a width that holds the row nearer its start.
test.each([
  { name: 'the whole row fits', beyond: 8 },
  { name: 'the row cannot go as far', beyond: -100 },
])('a width in passing at which $name loses no place', async ({ beyond }) => {
  const { screen, clock } = await mountRow(TABLET, SEVENTHS);

  await start(screen, clock);
  await scrollRow(screen, END);

  const away = scroller(screen).scrollLeft;

  await passThrough(screen, scroller(screen).scrollWidth + beyond);
  expect(scroller(screen).scrollLeft).toBeLessThan(away);
  await restoreWidth(screen);
  expect(scroller(screen).scrollLeft).toBe(away);
});

test('a preset loaded while scrolled away starts the place anew', async () => {
  const { screen, clock } = await mountRow(TABLET, SEVENTHS);

  await start(screen, clock);
  await scrollRow(screen, END);
  await screen.getByRole('button', { name: 'Presets', exact: true }).click();
  await screen.getByRole('button', { name: 'Jazz', exact: true }).click();
  await screen.getByRole('button', { name: /^Circle/ }).click();
  await expect.poll(() => tileCount(screen)).toBe(5);
  await pastSettle();
  // Chord 1 is in view again, so a narrower row keeps it there.
  await passThrough(screen, 150);
  expect(whole(screen, 1)).toBe(true);
});

test('turning a tablet brings the open card’s chord into view', async () => {
  const { screen } = await mountRow(TABLET);

  await openCard(screen, 14);
  await scrollRow(screen, 0);
  await resize();
  await expect.poll(() => whole(screen, 14)).toBe(true);
});

test('a chord removed as the row grows wider leaves the row where it is', async () => {
  const { screen } = await mountRow();

  await openCard(screen, 9);

  const row = scroller(screen);
  const at = row.scrollLeft;

  expect(at).toBeGreaterThan(0);
  // In one task, as when the card's sheet takes a classic page scroll bar with it.
  (removeButton(screen, 9).element() as HTMLElement).click();
  widen(screen);
  await expect.poll(() => tileCount(screen)).toBe(MAX_CHORDS - 1);
  await pastSettle();
  expect(row.scrollLeft).toBe(at);
});

test('a chord that a wider row shows without a scroll is then kept in view', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 8);
  await scrollRow(screen, 0);
  expect(seen(screen, 8)).toBe(false);
  await resize({ width: 600, height: 640 });
  expect(whole(screen, 8)).toBe(true);
  expect(scroller(screen).scrollLeft).toBe(0);
  await resize({ width: 320, height: 640 });
  expect(whole(screen, 8)).toBe(true);
});
