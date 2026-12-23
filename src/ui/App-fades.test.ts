import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { MAX_CHORDS } from '$state/progression';
import { SAVE_VERSION } from '$state/saved';

import { chip, clearProgression, lane, memoryStore, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { LANE_NAMES, OFF_LANE_NOTE } from './part-copy.js';
import { PROGRESSION_TITLE, TILE_HINT } from './stage-copy.js';

afterEach(async () => {
  document.documentElement.style.fontSize = '';
  await page.viewport(414, 896);
});

const SMALL = [320, 640] as const;
const TONIC = { degree: 1, borrowed: false, seventh: false };

/** The page over a saved progression of this many times C. */
async function mount(width: number, height: number, chords = MAX_CHORDS, arp = true) {
  await page.viewport(width, height);

  const record = {
    version: SAVE_VERSION,
    tonic: 0,
    scale: 'major',
    meter: '4/4',
    tempo: 96,
    chordKind: 'triad',
    progression: Array.from({ length: chords }, () => TONIC),
    parts: { arp: { on: arp } },
  };

  return renderApp({ connectAudio: setup().connectAudio, store: memoryStore(record) });
}

const scroller = (screen: Screen) => screen.container.querySelector('.scroll') as HTMLElement;

const fade = (screen: Screen, edge: 'before' | 'after') =>
  screen.container.querySelector<HTMLElement>(`[data-fade="${edge}"]`);

const shown = (screen: Screen) => ({
  before: fade(screen, 'before') !== null,
  after: fade(screen, 'after') !== null,
});

const tile = (screen: Screen, position: number) =>
  screen
    .getByRole('button', { name: `C · I, chord ${String(position)}`, exact: true })
    .element() as HTMLElement;

const toMiddle = (row: HTMLElement) => {
  row.scrollLeft = (row.scrollWidth - row.clientWidth) / 2;
};

/** How far a box reaches under a fade or past the row's view. */
function covered(screen: Screen, box: DOMRect): number {
  const view = scroller(screen).getBoundingClientRect();
  const left = fade(screen, 'before')?.getBoundingClientRect().right ?? view.left;
  const right = fade(screen, 'after')?.getBoundingClientRect().left ?? view.right;

  return Math.max(left - box.left, box.right - right, 0);
}

const underFade = (screen: Screen, position: number) =>
  covered(screen, tile(screen, position).getBoundingClientRect());

test('a long row fades at the edges it goes past', async () => {
  const screen = await mount(...SMALL);
  const row = scroller(screen);

  await expect.poll(() => shown(screen)).toEqual({ before: false, after: true });
  toMiddle(row);
  await expect.poll(() => shown(screen)).toEqual({ before: true, after: true });
  row.scrollLeft = row.scrollWidth;
  await expect.poll(() => shown(screen)).toEqual({ before: true, after: false });
});

test('a row that fits has no fade', async () => {
  const screen = await mount(1280, 800, 4);

  await expect.element(tile(screen, 4)).toBeVisible();
  // Long enough for the row to have been measured.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(shown(screen)).toEqual({ before: false, after: false });
});

test('the fades follow the window’s width', async () => {
  const screen = await mount(...SMALL, 8);

  await expect.poll(() => shown(screen)).toEqual({ before: false, after: true });
  await page.viewport(834, 1194);
  await expect.poll(() => shown(screen)).toEqual({ before: false, after: false });
  await page.viewport(...SMALL);
  await expect.poll(() => shown(screen)).toEqual({ before: false, after: true });
});

test('an opened tile stands clear of the fades', async () => {
  const screen = await mount(...SMALL);

  await expect.poll(() => fade(screen, 'after')).not.toBeNull();
  tile(screen, 9).click();
  await expect.poll(() => fade(screen, 'before')).not.toBeNull();
  await expect.poll(() => underFade(screen, 9)).toBeLessThanOrEqual(1);
});

test('a tile reached with Tab stands clear of the fades', async () => {
  const screen = await mount(...SMALL);

  await expect.poll(() => fade(screen, 'after')).not.toBeNull();
  tile(screen, 1).focus();

  for (let position = 2; position <= MAX_CHORDS; position += 1) {
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(tile(screen, position));
    await expect.poll(() => underFade(screen, position)).toBeLessThanOrEqual(1);
  }
});

/** What is hit just inside the left end of an element's box. */
function hitAt(element: Element): Element | null {
  const box = element.getBoundingClientRect();

  return document.elementFromPoint(box.left + 2, box.top + box.height / 2);
}

test('the title, the hint line and the lane names are over the fade', async () => {
  const screen = await mount(...SMALL);

  toMiddle(scroller(screen));
  await expect.poll(() => shown(screen)).toEqual({ before: true, after: true });

  // A fade lets every tap through, so it would never be hit: made hittable for this test.
  for (const edge of ['before', 'after'] as const) {
    (fade(screen, edge) as HTMLElement).style.pointerEvents = 'auto';
  }

  const texts = [
    screen.getByRole('heading', { name: PROGRESSION_TITLE }).element(),
    screen.getByText(TILE_HINT, { exact: false }).element(),
    ...(['chords', 'arp'] as const).map((part) =>
      screen.getByText(LANE_NAMES[part], { exact: false }).first().element(),
    ),
  ];

  for (const text of texts) {
    const box = text.getBoundingClientRect();
    const view = scroller(screen).getBoundingClientRect();

    // Only text that reaches into the fade's width can show anything.
    expect(box.left - view.left).toBeLessThan((fade(screen, 'before') as HTMLElement).offsetWidth);
    expect(hitAt(text)).toBe(text);
  }

  await expect.element(lane(screen, 'arp')).toBeVisible();
});

test('a tap at a faded edge reaches the tile', async () => {
  const screen = await mount(...SMALL);

  await expect.poll(() => fade(screen, 'after')).not.toBeNull();

  const edge = (fade(screen, 'after') as HTMLElement).getBoundingClientRect();
  const row = tile(screen, 1).getBoundingClientRect();
  const hit = document.elementFromPoint(edge.left + edge.width / 2, row.top + row.height / 2);

  expect(hit?.closest('.tile')).not.toBeNull();
});

test('the off lane’s words keep clear of the fades', async () => {
  document.documentElement.style.fontSize = '200%';

  const screen = await mount(...SMALL, MAX_CHORDS, false);

  toMiddle(scroller(screen));
  await expect.poll(() => shown(screen)).toEqual({ before: true, after: true });

  const range = document.createRange();

  range.selectNodeContents(screen.getByText(OFF_LANE_NOTE).element());
  await expect.poll(() => covered(screen, range.getBoundingClientRect())).toBe(0);
});

const removeButton = (screen: Screen, position: number) =>
  chip(screen, `Remove C · I, chord ${String(position)}`);

/** Opens a chord's card from the keyboard, then scrolls the row away to its end. */
async function openThenScrollAway(screen: Screen, position: number): Promise<HTMLElement> {
  const row = scroller(screen);

  await expect.poll(() => fade(screen, 'after')).not.toBeNull();
  tile(screen, position).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(removeButton(screen, position)).toBeVisible();
  row.scrollLeft = row.scrollWidth;
  await expect.poll(() => shown(screen)).toEqual({ before: true, after: false });

  return row;
}

test('closing a card with Escape leaves the row where it was scrolled to', async () => {
  const screen = await mount(...SMALL);
  const row = await openThenScrollAway(screen, 2);
  const at = row.scrollLeft;

  await userEvent.keyboard('{Escape}');
  await expect.poll(() => document.activeElement).toBe(tile(screen, 2));
  expect(row.scrollLeft).toBe(at);
});

test('removing a chord by keyboard does not take the row back to its place', async () => {
  const screen = await mount(...SMALL);
  const row = await openThenScrollAway(screen, 2);
  const remove = removeButton(screen, 2);

  (remove.element() as HTMLElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => scroller(screen).querySelectorAll('.tile').length).toBe(MAX_CHORDS - 1);
  // Only as far back as the shorter row makes it.
  await expect.poll(() => row.scrollWidth - row.clientWidth - row.scrollLeft).toBeLessThan(1);
});

test('emptying a long row at its start takes the fade away', async () => {
  const screen = await mount(...SMALL);

  await expect.poll(() => shown(screen)).toEqual({ before: false, after: true });
  await clearProgression(screen);
  await expect.poll(() => shown(screen)).toEqual({ before: false, after: false });
});
