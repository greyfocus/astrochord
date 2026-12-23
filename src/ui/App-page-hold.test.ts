import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';

import { MAX_CHORDS } from '$state/progression';

import type { Screen } from './app-fixtures';
import {
  firstWhole,
  frames,
  mountRow,
  openCard,
  pastSettle,
  playToEdge,
  removeButton,
  scrollRow,
  scroller,
  start,
  tile,
  toBar,
  widen,
} from './page-turn-fixtures';
import { SETTLE_MS } from './row-hold.js';

afterEach(async () => {
  await page.viewport(414, 896);
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A finger down on `target`. */
const finger = (target: EventTarget, identifier = 1) => new Touch({ identifier, target });

/** As the browser does: each event of a touch goes to where the finger came down. */
function touchOn(target: EventTarget, type: string, touches: Touch[] = []): void {
  target.dispatchEvent(new TouchEvent(type, { bubbles: true, touches }));
}

/** For the finger that came down on the first tile. */
const touch = (screen: Screen, type: string, touches: Touch[] = []) => {
  touchOn(tile(screen, 1), type, touches);
};

const touchDown = (screen: Screen) => {
  touch(screen, 'touchstart', [finger(tile(screen, 1))]);
};

const mouseDown = (screen: Screen) => {
  scroller(screen).dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', buttons: 1 }),
  );
};

const mouse = (type: string, buttons: number) => {
  window.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', buttons }));
};

/** Playing the last chord before the edge; returns its position. */
async function atEdge() {
  const { screen, clock } = await mountRow();

  await start(screen, clock);

  const edge = await playToEdge(screen, clock);

  return { screen, clock, edge };
}

/** Held, then over the bar line that turns the page. */
async function heldOverTheEdge(hold: (screen: Screen) => void) {
  const held = await atEdge();

  hold(held.screen);
  await toBar(held.screen, held.clock, held.edge + 1);
  await pastSettle();
  expect(scroller(held.screen).scrollLeft).toBe(0);

  return held;
}

const turned = (screen: Screen, position: number) =>
  expect.poll(() => firstWhole(screen)).toBe(position);

test.each(['touchend', 'touchcancel'])(
  'a finger on the row holds a turn until %s',
  async (lift) => {
    const { screen, edge } = await heldOverTheEdge(touchDown);

    touch(screen, lift);
    // Not at once: a tap's click comes after the finger has lifted.
    await wait(SETTLE_MS / 2);
    expect(scroller(screen).scrollLeft).toBe(0);
    await turned(screen, edge + 1);
  },
);

test('a finger whose tile is removed under it still lifts', async () => {
  const { screen, clock } = await mountRow();
  const last = tile(screen, MAX_CHORDS);
  const rest = MAX_CHORDS - 1;

  touchOn(last, 'touchstart', [finger(last)]);
  await openCard(screen, MAX_CHORDS);
  await removeButton(screen, MAX_CHORDS).click();
  await expect.poll(() => last.isConnected).toBe(false);
  touchOn(last, 'touchend');
  await scrollRow(screen, 0);
  await start(screen, clock, rest);

  const edge = await playToEdge(screen, clock);

  await toBar(screen, clock, edge + 1, rest);
  await turned(screen, edge + 1);
});

test('a finger elsewhere on the screen does not keep the row held', async () => {
  const { screen, edge } = await heldOverTheEdge(touchDown);

  touch(screen, 'touchend', [finger(document.body, 2)]);
  await turned(screen, edge + 1);
});

test('a second finger on the row keeps it held', async () => {
  const { screen } = await heldOverTheEdge(touchDown);

  touch(screen, 'touchend', [finger(tile(screen, 2), 2)]);
  await pastSettle();
  expect(scroller(screen).scrollLeft).toBe(0);
});

test('a scroll after letting go starts the wait again', async () => {
  const { screen, edge } = await heldOverTheEdge(touchDown);

  touch(screen, 'touchend');
  await wait((SETTLE_MS * 2) / 3);
  scroller(screen).dispatchEvent(new Event('scroll'));
  await wait((SETTLE_MS * 2) / 3);
  expect(scroller(screen).scrollLeft).toBe(0);
  await turned(screen, edge + 1);
});

test('a new touch ends the wait', async () => {
  const { screen } = await heldOverTheEdge(touchDown);

  touch(screen, 'touchend');
  touchDown(screen);
  await pastSettle();
  expect(scroller(screen).scrollLeft).toBe(0);
});

test('a row scrolled away while held does not move', async () => {
  const { screen } = await heldOverTheEdge(touchDown);

  await scrollRow(screen, scroller(screen).scrollWidth);

  const away = scroller(screen).scrollLeft;

  touch(screen, 'touchend');
  await pastSettle();
  expect(scroller(screen).scrollLeft).toBe(away);
});

test.each([
  ['pointerup', 0],
  ['pointermove', 0],
])('a mouse drag holds a turn until a %s', async (type, buttons) => {
  const { screen, edge } = await heldOverTheEdge(mouseDown);

  // A move with the button still down is the drag going on.
  mouse('pointermove', 1);
  await pastSettle();
  expect(scroller(screen).scrollLeft).toBe(0);
  mouse(type, buttons);
  await turned(screen, edge + 1);
});

test('a turn made on letting go is the row’s place when its width changes with it', async () => {
  const { screen, edge } = await heldOverTheEdge(touchDown);
  const row = scroller(screen);

  // In the same task, so before the browser tells of the scroll.
  const scrollBy = vi
    .spyOn(row, 'scrollBy')
    .mockImplementationOnce((options?: ScrollToOptions | number) => {
      scrollBy.mockRestore();
      row.scrollBy(options as ScrollToOptions);
      widen(screen);
    });

  touch(screen, 'touchend');
  await turned(screen, edge + 1);
  await frames();
  await frames();
  expect(firstWhole(screen)).toBe(edge + 1);
});
