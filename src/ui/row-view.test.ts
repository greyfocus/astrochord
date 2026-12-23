import { afterEach, expect, test } from 'vitest';

import { tileKey } from './reveal.svelte.js';
import { bringIntoView, edgesOf, inView } from './row-view.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** A scroller 200px wide with a 20px fade, over five tiles of 100px. */
function row(): HTMLElement {
  const scroller = document.createElement('div');

  scroller.style.cssText = 'display: flex; width: 200px; overflow: auto; scroll-padding: 0 20px';

  for (let index = 0; index < 5; index += 1) {
    const tile = document.createElement('div');

    tile.dataset['focusKey'] = tileKey(index);
    tile.style.cssText = 'flex: none; width: 100px; height: 10px';
    scroller.append(tile);
  }

  document.body.append(scroller);

  return scroller;
}

test('the row goes on only past the edges it is scrolled from', () => {
  const scroller = row();

  expect(edgesOf(scroller)).toEqual({ before: false, after: true });
  scroller.scrollLeft = 150;
  expect(edgesOf(scroller)).toEqual({ before: true, after: true });
  scroller.scrollLeft = 300;
  expect(edgesOf(scroller)).toEqual({ before: true, after: false });
});

test.each([
  // At the start there is no fade on the left, so the first tile is whole.
  [0, 0, 'whole'],
  // Its last 20px are under the right fade.
  [0, 1, 'part'],
  [0, 2, 'none'],
  // Its last 20px are under the left fade: nothing of it is clear.
  [180, 1, 'none'],
  // One pixel out, as a snapped scroll position leaves a tile, still counts as whole.
  [81, 1, 'whole'],
  [82, 2, 'part'],
  // At the end there is no fade on the right.
  [300, 4, 'whole'],
] as const)('scrolled to %i, tile %i is in view: %s', (scrollLeft, index, expected) => {
  const scroller = row();

  scroller.scrollLeft = scrollLeft;
  expect(inView(scroller, index)).toBe(expected);
});

test('with no scroller, index or tile there is nothing in view', () => {
  const scroller = row();

  expect(inView(undefined, 0)).toBe('none');
  expect(inView(scroller, null)).toBe('none');
  expect(inView(scroller, 9)).toBe('none');
});

test('a tile is brought in clear of the fade, and the end tiles to the ends', () => {
  const scroller = row();

  bringIntoView(scroller, 1);
  expect(scroller.scrollLeft).toBe(20);
  bringIntoView(scroller, 4);
  expect(scroller.scrollLeft).toBe(300);
  bringIntoView(scroller, 0);
  expect(scroller.scrollLeft).toBe(0);
});
