import { tick } from 'svelte';
import { expect, test } from 'vitest';

import { afterFrame } from './after-frame.js';
import { LOOP, chip, mountLoop, progression } from './app-fixtures';
import type { Screen } from './app-fixtures';

const UNDO = 'Undo: bring back what was replaced or cleared';
const IDEAS = 12;

/** Every mark of the lanes: its part, pitch, place and length. */
const marks = (screen: Screen) =>
  [...screen.container.querySelectorAll(':is(rect, path)[data-part]')].map(
    (mark) => mark.outerHTML,
  );

/** The key the chord buttons are of. */
const buttonsKey = (screen: Screen) => screen.container.querySelector('#chords-title')?.textContent;

const tiles = (screen: Screen) =>
  progression(screen)
    .elements()
    .map((item) => item.textContent.trim());

/** Taps and lets the page update, all before the browser's next frame. */
async function tapWithinFrame(screen: Screen, name: string): Promise<void> {
  (chip(screen, name).last().element() as HTMLElement).click();
  await tick();
}

/** Waits until what was held for a frame is drawn. */
async function passFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    // Asked for after the page asked for its own, so it comes after it.
    afterFrame(resolve);
  });
  await tick();
}

/** The chord button of the scale's second step. */
function secondStep(screen: Screen): HTMLElement {
  const button = screen.container.querySelectorAll<HTMLElement>('.chord')[1];

  if (button === undefined) throw new Error('no chord button');

  return button;
}

test('other chords show at once, their lanes and the chord buttons a frame later', async () => {
  const { screen } = await mountLoop();
  const before = marks(screen);
  const key = buttonsKey(screen);

  await tapWithinFrame(screen, 'New idea');
  expect(tiles(screen)).not.toEqual(LOOP);
  expect(marks(screen)).toEqual(before);
  expect(buttonsKey(screen)).toBe(key);
  await expect.poll(() => marks(screen)).not.toEqual(before);
  await expect.poll(() => buttonsKey(screen)).not.toBe(key);

  const idea = marks(screen);

  await tapWithinFrame(screen, UNDO);
  expect(tiles(screen)).toEqual(LOOP);
  expect(marks(screen)).toEqual(idea);
  await expect.poll(() => marks(screen)).toEqual(before);
});

test('the lanes keep to the columns of the chords while they wait', async () => {
  const { screen } = await mountLoop();
  const lane = screen.container.querySelector<HTMLElement>('.lane');
  const lengths = new Set<number>();

  // Several, as an idea may have as many chords as the loop before it.
  for (let i = 0; i < IDEAS; i += 1) {
    await tapWithinFrame(screen, 'New idea');

    const { length } = tiles(screen);

    lengths.add(length);
    expect(lane?.style.gridColumn).toBe(`1 / span ${String(length)}`);
  }

  expect(lengths.size).toBeGreaterThan(1);
});

test('two replacements in one frame are drawn as the second', async () => {
  const { screen } = await mountLoop();
  const before = marks(screen);

  await tapWithinFrame(screen, 'New idea');
  await tapWithinFrame(screen, UNDO);
  expect(marks(screen)).toEqual(before);
  await passFrame();
  expect(marks(screen)).toEqual(before);
});

test('two ideas in one frame are drawn as the second', async () => {
  const { screen: slow } = await mountLoop();

  await tapWithinFrame(slow, 'New idea');
  await passFrame();

  const first = marks(slow);

  await tapWithinFrame(slow, 'New idea');
  await passFrame();

  const second = marks(slow);

  expect(second).not.toEqual(first);
  await slow.unmount();

  // Every page draws the same ideas in the same order.
  const { screen } = await mountLoop();

  await tapWithinFrame(screen, 'New idea');
  await tapWithinFrame(screen, 'New idea');
  await passFrame();
  expect(marks(screen)).toEqual(second);
});

test('a chord button adds nothing until it names a chord of the new kind', async () => {
  const { screen } = await mountLoop();

  // The first idea these pages draw is of seventh chords.
  await tapWithinFrame(screen, 'New idea');

  const idea = tiles(screen);
  const button = secondStep(screen);

  expect(button.textContent.trim()).toBe('Dm · ii');
  button.click();
  await passFrame();
  expect(tiles(screen)).toEqual(idea);
  expect(secondStep(screen)).toBe(button);
  expect(button.textContent.trim()).toBe('Dm7 · ii7');
  button.click();
  await tick();
  expect(tiles(screen)).toEqual([...idea, 'Dm7 · ii7']);
});

test('any other edit of the chords is drawn at once, one made while the lanes wait too', async () => {
  const { screen } = await mountLoop();
  const before = marks(screen);

  await tapWithinFrame(screen, 'C · I');
  expect(marks(screen)).not.toEqual(before);
  await tapWithinFrame(screen, 'New idea');
  await tapWithinFrame(screen, UNDO);

  const waiting = marks(screen);

  await tapWithinFrame(screen, `${LOOP[0] ?? ''}, chord 1`);
  await tapWithinFrame(screen, `Remove ${LOOP[0] ?? ''}, chord 1`);
  expect(marks(screen)).not.toEqual(waiting);
});
