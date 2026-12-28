/** The Shape control in each part's sheet. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import { PARTS } from '$core/arrangement';
import type { Envelope } from '$core/sound';
import { seconds } from '$core/time';
import { TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';

import { expectInOrder } from './order-fixtures';
import { sheetProps } from './part-sheet-fixtures';
import PartSheet from './PartSheet.svelte';
import Theme from './Theme.svelte';

const CUSTOM: Envelope = {
  attack: seconds(0.002),
  decay: seconds(0.5),
  sustain: 0.35,
  release: seconds(0.4),
};

type Screen = Awaited<ReturnType<typeof render>>;

const shapeOf = (screen: Screen) => screen.getByRole('group', { name: 'Shape', exact: true });

const pressed = (screen: Screen) =>
  shapeOf(screen)
    .getByRole('button')
    .elements()
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent.trim());

const { innerWidth, innerHeight } = window;

afterEach(async () => {
  await page.viewport(innerWidth, innerHeight);
});

test.each(PARTS)('the %s sheet has Shape straight after Sound, also when off', async (part) => {
  const off = { ...DEFAULT_PARTS, chords: { ...DEFAULT_PARTS.chords, on: false } };
  const given = sheetProps(part, off);
  const screen = await render(PartSheet, given);
  const shape = shapeOf(screen);

  expect(given.studio.partsOn[part]).toBe(false);
  expectInOrder(
    screen.getByRole('button', { name: /^Sound:/ }).element(),
    shape.element(),
    screen.container.querySelector('fieldset') as Element,
  );
  await shape.getByRole('button', { name: 'Long tail' }).click();
  expect(given.studio.parts.shapes).toEqual({ ...DEFAULT_PARTS.shapes, [part]: 'long-tail' });
  expect(pressed(screen)).toEqual(['Long tail']);
});

test('another part’s sheet shows that part’s shape', async () => {
  const shapes = { chords: 'soft', arp: CUSTOM, bass: 'natural' } as const;
  const given = sheetProps('chords', { shapes });
  const screen = await render(PartSheet, given);

  expect(pressed(screen)).toEqual(['Soft']);
  await screen.rerender({ ...given, part: 'arp' });
  expect(pressed(screen)).toEqual(['Custom']);
  await expect
    .element(screen.getByRole('slider', { name: 'Attack' }))
    .toHaveAttribute('aria-valuetext', '2.0 ms');
  await screen.rerender({ ...given, part: 'bass' });
  expect(pressed(screen)).toEqual(['Natural']);
});

test.each(PARTS)('Custom in the %s sheet starts from what its own sound plays', async (part) => {
  const given = sheetProps(part);
  const screen = await render(PartSheet, given);
  const { envelope } = given.studio.soundOf[part];

  await shapeOf(screen).getByRole('button', { name: 'Custom' }).click();
  expect(given.studio.parts.shapes[part]).toEqual(envelope);
});

test('Custom follows a new sound of the part', async () => {
  const given = sheetProps('chords');
  const screen = await render(PartSheet, given);

  given.studio.setChordPart({ sound: TEST_SOUND_2.id });
  await shapeOf(screen).getByRole('button', { name: 'Custom' }).click();
  expect(given.studio.parts.shapes.chords).toEqual(TEST_SOUND_2.envelope);
});

test('another part has sliders of its own, so that a drag cannot carry over', async () => {
  const given = sheetProps('chords', {
    shapes: { ...DEFAULT_PARTS.shapes, chords: CUSTOM, arp: CUSTOM },
  });
  const screen = await render(PartSheet, given);
  const release = screen.getByRole('slider', { name: 'Release' });
  const dragged = release.element();

  await screen.rerender({ ...given, part: 'arp' });
  expect(release.element()).not.toBe(dragged);
  expect(dragged.isConnected).toBe(false);
});

test('at 320 px nothing of it overflows, and all of it is big enough to tap', async () => {
  await page.viewport(320, 568);
  await render(Theme);

  const shapes = { ...DEFAULT_PARTS.shapes, chords: CUSTOM };
  const screen = await render(PartSheet, sheetProps('chords', { shapes }));
  const controls = [
    ...shapeOf(screen).getByRole('button').elements(),
    ...screen.getByRole('slider').elements(),
  ];

  // The five shapes, Level and the four values.
  expect(controls).toHaveLength(10);
  controls.forEach((control) => {
    const box = control.getBoundingClientRect();

    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.right).toBeLessThanOrEqual(320);
  });
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
});
