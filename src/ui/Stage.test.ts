import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import type { Degree } from '$core/theory';
import { MAX_CHORDS } from '$state/progression';
import { setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Reveal } from './reveal.svelte.js';
import Stage from './Stage.svelte';
import './Theme.svelte';
import { studioOf } from './views-fixtures';
import { controls } from './conductor-fixtures';

function props(degrees: readonly Degree[], wide = false, covered = false) {
  const studio = studioOf(degrees);
  const link = new AudioLink(setup().connectAudio);
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();

  return {
    studio,
    conductor,
    reveal,
    actions: controls(link, studio, conductor, reveal).actions,
    wide,
    short: false,
    covered,
    paneled: false,
  };
}

const columns = (container: Element) => {
  const grid = container.querySelector('.grid');

  if (grid === null) throw new Error('no grid');

  return getComputedStyle(grid).gridTemplateColumns.split(' ').map(Number.parseFloat);
};

const FULL: readonly Degree[] = Array.from({ length: MAX_CHORDS }, () => 1);

test('the grid has an equal column per bar and nothing beside them', async () => {
  const screen = await render(Stage, props([1, 6, 4, 5]));
  const [first = 0, ...rest] = columns(screen.container);

  expect(rest).toHaveLength(3);

  for (const width of rest) expect(width).toBeCloseTo(first, 0);
});

test('the lanes take the whole width, with + at the end of the title line', async () => {
  const screen = await render(Stage, props([1, 6, 4, 5]));
  const box = (selector: string) =>
    (screen.container.querySelector(selector) as HTMLElement).getBoundingClientRect();
  const grid = box('.grid');

  // Half a column gap goes over each side of a lane.
  expect(box('.lane').left).toBeLessThanOrEqual(grid.left);
  expect(box('.lane').right).toBeGreaterThanOrEqual(grid.right);
  expect(box('.plus').right).toBeCloseTo(grid.right, 0);
  expect(box('.plus').bottom).toBeLessThanOrEqual(box('.tile').top);
});

test('a full progression has only the bar columns', async () => {
  const screen = await render(Stage, props(FULL));

  expect(columns(screen.container)).toHaveLength(FULL.length);
});

test('behind a sheet the stage shows no hint', async () => {
  const screen = await render(Stage, props(FULL, false, true));

  expect(screen.getByText(/Tap a chord to explore it\./).elements()).toHaveLength(0);
});

test.each([
  [true, 1],
  [false, 0],
])('wide %s shows the position line %i times', async (wide, count) => {
  const screen = await render(Stage, props([1, 6, 4, 5], wide));

  expect(screen.getByText('4 bars').elements()).toHaveLength(count);
});
