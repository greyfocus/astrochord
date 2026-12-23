import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { START_DELAY } from '$playback/player';

import { BAR, INTO_BAR, chip, openLane, tapChord } from './app-fixtures';
import type { Screen } from './app-fixtures';
import {
  closeCard,
  cut,
  firstWhole,
  frames,
  mountRow,
  openCard,
  pastSettle,
  playTo,
  playToEdge,
  pressPlay,
  removeButton,
  scrollRow,
  scroller,
  seen,
  sounding,
  start,
  tileCount,
  toBar,
  toEnd,
  tonics,
  whole,
} from './page-turn-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

test('the page turns when the loop passes the edge', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);

  const edge = await playToEdge(screen, clock);

  // The row has not moved while the playing tile was whole.
  expect(edge).toBeGreaterThan(1);
  expect(scroller(screen).scrollLeft).toBe(0);
  await toBar(screen, clock, edge + 1);
  expect(firstWhole(screen)).toBe(edge + 1);
  expect(whole(screen, edge + 2)).toBe(true);
  expect(whole(screen, edge + 3)).toBe(true);
});

test('the last page goes to the row’s end, and the restart returns to the start', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 16);
  expect(whole(screen, 16)).toBe(true);
  expect(toEnd(screen)).toBeLessThanOrEqual(1);
  await toBar(screen, clock, 17);
  expect(scroller(screen).scrollLeft).toBe(0);
});

test('Play shows the first chord, and Stop leaves the row', async () => {
  const { screen, clock } = await mountRow();

  await scrollRow(screen, scroller(screen).scrollWidth);
  await start(screen, clock);
  expect(scroller(screen).scrollLeft).toBe(0);
  await playTo(screen, clock, 8);

  const at = scroller(screen).scrollLeft;

  expect(at).toBeGreaterThan(0);
  await chip(screen, 'Stop').click();
  await expect.element(chip(screen, 'Play')).toBeVisible();
  await frames();
  expect(scroller(screen).scrollLeft).toBe(at);
});

test('a row scrolled away stays, and follows again once the playing chord is in view', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 2);
  await scrollRow(screen, scroller(screen).scrollWidth);

  const away = scroller(screen).scrollLeft;

  await playTo(screen, clock, 5);
  expect(scroller(screen).scrollLeft).toBe(away);
  await cut(screen, 5, 0);
  expect(whole(screen, 5)).toBe(true);

  const edge = await playToEdge(screen, clock);

  await toBar(screen, clock, edge + 1);
  expect(firstWhole(screen)).toBe(edge + 1);
});

test('the loop coming round picks the row up again', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 2);
  await scrollRow(screen, scroller(screen).scrollWidth);

  const away = scroller(screen).scrollLeft;

  await playTo(screen, clock, 16);
  expect(scroller(screen).scrollLeft).toBe(away);
  await toBar(screen, clock, 17);
  expect(scroller(screen).scrollLeft).toBe(0);
});

test('an open chord card holds the row', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await openCard(screen, 2);

  const at = scroller(screen).scrollLeft;

  await playTo(screen, clock, 9);
  expect(scroller(screen).scrollLeft).toBe(at);
});

test('a chord card open before Play holds the row', async () => {
  const { screen, clock } = await mountRow();

  await openCard(screen, 14);

  const at = scroller(screen).scrollLeft;

  expect(at).toBeGreaterThan(0);
  await start(screen, clock);
  expect(scroller(screen).scrollLeft).toBe(at);
});

test('a part’s sheet does not hold the row', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await openLane(screen, 'chords');
  // The lane is on the row, so the tap holds it for a moment.
  await pastSettle();

  const edge = await playToEdge(screen, clock);

  await toBar(screen, clock, edge + 1);
  expect(firstWhole(screen)).toBe(edge + 1);
});

async function close(screen: Screen, how: string): Promise<void> {
  if (how === 'Escape') await userEvent.keyboard('{Escape}');
  else await closeCard(screen);

  await frames();
}

test.each(['button', 'Escape'])(
  'closing a chord card with %s leaves a row away from the playing chord',
  async (how) => {
    const { screen, clock } = await mountRow();

    await start(screen, clock);
    await openCard(screen, 14);
    await playTo(screen, clock, 2);

    const at = scroller(screen).scrollLeft;

    expect(seen(screen, 2)).toBe(false);
    await close(screen, how);
    expect(scroller(screen).scrollLeft).toBe(at);
    await playTo(screen, clock, 3);
    expect(scroller(screen).scrollLeft).toBe(at);
  },
);

test.each(['button', 'Escape'])(
  'closing a chord card with %s does not move the row before the next edge',
  async (how) => {
    const { screen, clock } = await mountRow();

    await start(screen, clock);
    await playTo(screen, clock, 2);
    await openCard(screen, 2);
    await cut(screen, 2, 0.5);
    expect([seen(screen, 2), whole(screen, 2)]).toEqual([true, false]);

    const at = scroller(screen).scrollLeft;

    await close(screen, how);
    expect(scroller(screen).scrollLeft).toBe(at);

    const edge = await playToEdge(screen, clock);

    await toBar(screen, clock, edge + 1);
    expect(firstWhole(screen)).toBe(edge + 1);
  },
);

test('the position still tells where the loop is', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 2);
  await scrollRow(screen, scroller(screen).scrollWidth);
  await playTo(screen, clock, 5);
  expect(seen(screen, 5)).toBe(false);
  await expect.element(screen.getByText('Bar 5 of 16 · C', { exact: true })).toBeVisible();
});

test('chords added while the loop plays elsewhere stay in view', async () => {
  const { screen, clock } = await mountRow(undefined, { progression: tonics(13) });

  await start(screen, clock, 13);
  await playTo(screen, clock, 2, 13);

  for (const [position, next] of [
    [14, 3],
    [15, 4],
  ] as const) {
    await tapChord(screen, 'C · I');
    await expect.poll(() => tileCount(screen)).toBe(position);
    await frames();
    expect(whole(screen, position)).toBe(true);
    await toBar(screen, clock, next, position);
    expect(whole(screen, position)).toBe(true);
  }
});

test('a chord added does not turn the page to a playing chord in view in part', async () => {
  const { screen, clock } = await mountRow(undefined, { progression: tonics(13) });

  await start(screen, clock, 13);
  await scrollRow(screen, scroller(screen).scrollWidth);

  // The first whole chord of the last page: a chord added leaves a part of it in view.
  const playing = firstWhole(screen);

  await scrollRow(screen, 0);
  await playTo(screen, clock, playing, 13);
  await cut(screen, playing, 0.5);
  await tapChord(screen, 'C · I');
  await expect.poll(() => tileCount(screen)).toBe(14);
  await frames();
  expect([seen(screen, playing), whole(screen, playing)]).toEqual([true, false]);
  expect(whole(screen, 14)).toBe(true);
});

test('removing the playing last chord does not stop the following', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 16);
  await openCard(screen, 16);
  await removeButton(screen, 16).click();
  await expect.poll(() => tileCount(screen)).toBe(15);
  // The bar that was sounding is gone, so the shorter loop is back at its first.
  await sounding(screen, 1);
  await expect.poll(() => scroller(screen).scrollLeft).toBe(0);
});

test('a shorter preset loaded while playing goes to the first chord and follows', async () => {
  const { screen, clock } = await mountRow();

  await start(screen, clock);
  await playTo(screen, clock, 12);
  expect(scroller(screen).scrollLeft).toBeGreaterThan(0);
  await screen.getByRole('button', { name: 'Presets', exact: true }).click();
  await screen.getByRole('button', { name: 'Jazz', exact: true }).click();
  await screen.getByRole('button', { name: /^Circle/ }).click();
  await expect.poll(() => tileCount(screen)).toBe(5);
  await frames();
  expect(scroller(screen).scrollLeft).toBe(0);

  const playingNow = () => {
    const playing = screen.container.querySelector('[aria-current="true"] .tile');

    return Number(playing?.getAttribute('data-focus-key')?.split('-')[1]) + 1;
  };

  const heard = new Set<number>();

  // More than a loop of the preset.
  for (let bar = 13; bar <= 20; bar += 1) {
    clock.s.at(START_DELAY + (bar - 1) * BAR + INTO_BAR);
    await frames();
    heard.add(playingNow());
    await expect.poll(() => whole(screen, playingNow())).toBe(true);
  }

  expect(heard.size).toBe(5);
});

test('a row that fits never moves', async () => {
  const { screen, clock } = await mountRow(
    { width: 1280, height: 800 },
    { progression: tonics(4) },
  );

  await start(screen, clock, 4);

  for (let bar = 2; bar <= 5; bar += 1) {
    await toBar(screen, clock, bar, 4);
    expect(scroller(screen).scrollLeft).toBe(0);
  }

  await chip(screen, 'Stop').click();
  await pressPlay(screen);
  expect(scroller(screen).scrollLeft).toBe(0);
});
