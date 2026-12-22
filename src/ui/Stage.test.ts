import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import type { Degree } from '$core/theory';
import { setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Reveal } from './reveal.svelte.js';
import Stage from './Stage.svelte';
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
    covered,
  };
}

const columns = (container: Element) => {
  const grid = container.querySelector('.grid');

  if (grid === null) throw new Error('no grid');

  return getComputedStyle(grid).gridTemplateColumns.split(' ').map(Number.parseFloat);
};

const EIGHT: readonly Degree[] = [1, 1, 1, 1, 1, 1, 1, 1];

test('the grid has an equal column per bar, and one more for the + tile', async () => {
  const screen = await render(Stage, props([1, 6, 4, 5]));
  const [first = 0, ...rest] = columns(screen.container);
  const plus = rest.pop();

  expect(rest).toHaveLength(3);

  for (const width of rest) expect(width).toBeCloseTo(first, 0);
  expect(plus).toBeLessThan(first);
});

test('a full progression has only the bar columns, and says it is full', async () => {
  const screen = await render(Stage, props(EIGHT));

  expect(columns(screen.container)).toHaveLength(EIGHT.length);
  await expect.element(screen.getByText('Eight chords is the most.')).toBeVisible();
});

test('behind a sheet the stage shows neither hint nor note', async () => {
  const screen = await render(Stage, props(EIGHT, false, true));

  expect(screen.getByText('Eight chords is the most.').elements()).toHaveLength(0);
  expect(screen.getByText('Tap a chord to explore it.').elements()).toHaveLength(0);
});

test.each([
  [true, 1],
  [false, 0],
])('wide %s shows the position line %i times', async (wide, count) => {
  const screen = await render(Stage, props([1, 6, 4, 5], wide));

  expect(screen.getByText('4 bars').elements()).toHaveLength(count);
});
