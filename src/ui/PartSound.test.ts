/** A part's sound, level and shape. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import { PARTS, PITCHED_PARTS } from '$core/arrangement';
import type { Envelope } from '$core/sound';
import { seconds } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';

import { expectInOrder } from './order-fixtures';
import { partProps } from './part-fixtures';
import PartSound from './PartSound.svelte';
import { LEVEL_HINT } from './part-copy.js';
import { ENVELOPE_HINTS, SHAPE_HINT } from './shape-copy.js';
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

const levelSlider = (screen: Screen) => screen.getByRole('slider', { name: 'Level' });

const { innerWidth, innerHeight } = window;

afterEach(async () => {
  await page.viewport(innerWidth, innerHeight);
});

test.each(PITCHED_PARTS)(
  'the %s sound has Sound, Level and Shape and nothing of the notes, also when off',
  async (part) => {
    const off = { ...DEFAULT_PARTS, chords: { ...DEFAULT_PARTS.chords, on: false } };
    const given = partProps(part, off);
    const screen = await render(PartSound, given);
    const shape = shapeOf(screen);

    expect(given.studio.partsOn[part]).toBe(false);
    expectInOrder(
      screen.getByRole('button', { name: /^Sound:/ }).element(),
      levelSlider(screen).element(),
      shape.element(),
    );
    expect(screen.container.querySelector('fieldset')).toBeNull();
    expect(screen.getByRole('switch').elements()).toHaveLength(0);
    await shape.getByRole('button', { name: 'Long tail' }).click();
    expect(given.studio.parts.shapes).toEqual({ ...DEFAULT_PARTS.shapes, [part]: 'long-tail' });
    expect(pressed(screen)).toEqual(['Long tail']);
  },
);

test('another part shows that part’s shape', async () => {
  const shapes = { chords: 'soft', arp: CUSTOM, bass: 'natural' } as const;
  const given = partProps('chords', { shapes });
  const screen = await render(PartSound, given);

  expect(pressed(screen)).toEqual(['Soft']);
  await screen.rerender({ ...given, part: 'arp' });
  expect(pressed(screen)).toEqual(['Custom']);
  await expect
    .element(screen.getByRole('slider', { name: 'Attack' }))
    .toHaveAttribute('aria-valuetext', '2.0 ms');
  await screen.rerender({ ...given, part: 'bass' });
  expect(pressed(screen)).toEqual(['Natural']);
});

test.each(PITCHED_PARTS)(
  'Custom in the %s sound starts from what its own sound plays',
  async (part) => {
    const given = partProps(part);
    const screen = await render(PartSound, given);
    const { envelope } = given.studio.soundOf[part];

    await shapeOf(screen).getByRole('button', { name: 'Custom' }).click();
    expect(given.studio.parts.shapes[part]).toEqual(envelope);
  },
);

test('Custom follows a new sound of the part', async () => {
  const given = partProps('chords');
  const screen = await render(PartSound, given);

  given.studio.setChordPart({ sound: TEST_SOUND_2.id });
  await shapeOf(screen).getByRole('button', { name: 'Custom' }).click();
  expect(given.studio.parts.shapes.chords).toEqual(TEST_SOUND_2.envelope);
});

test('another part has a slider of its own, so that a drag cannot carry over', async () => {
  const given = partProps('chords', {
    shapes: { ...DEFAULT_PARTS.shapes, chords: CUSTOM, arp: CUSTOM },
  });
  const screen = await render(PartSound, given);
  const attack = screen.getByRole('slider', { name: 'Attack' });
  const dragged = attack.element();

  await screen.rerender({ ...given, part: 'arp' });
  expect(attack.element()).not.toBe(dragged);
  expect(dragged.isConnected).toBe(false);
});

test('at 320 px nothing of it overflows, and all of it is big enough to tap', async () => {
  await page.viewport(320, 568);
  await render(Theme);

  const shapes = { ...DEFAULT_PARTS.shapes, chords: CUSTOM };
  const screen = await render(PartSound, partProps('chords', { shapes }));
  const controls = [
    ...shapeOf(screen).getByRole('button').elements(),
    ...screen.getByRole('group', { name: 'Values' }).getByRole('button').elements(),
    ...screen.getByRole('slider').elements(),
  ];

  // The five shapes, the four values, Level and the chosen value's slider.
  expect(controls).toHaveLength(11);
  controls.forEach((control) => {
    const box = control.getBoundingClientRect();

    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.right).toBeLessThanOrEqual(320);
  });
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
});

const chip = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

test('a choice from the Sound list reaches the part it is open for', async () => {
  const given = partProps('chords');
  const screen = await render(PartSound, given);

  await chip(screen, 'Sound: Test sound').click();
  await screen.getByRole('button', { name: /^Second test sound/ }).click();
  expect(given.studio.parts.chords.sound).toBe(TEST_SOUND_2.id);
  await screen.rerender({ ...given, part: 'arp' });
  await chip(screen, 'Sound: Second test sound').click();
  await screen.getByRole('button', { name: /^Test sound/ }).click();
  expect(given.studio.parts.arp.sound).toBe(TEST_SOUND.id);
  expect(given.studio.parts.chords.sound).toBe(TEST_SOUND_2.id);
});

test('an open Sound list closes when another part’s sound replaces it', async () => {
  const given = partProps('chords');
  const screen = await render(PartSound, given);
  const load = { sound: TEST_SOUND_2.id, status: 'loading', fraction: 0.5 } as const;

  await chip(screen, 'Sound: Test sound').click();
  given.chooser.loads = { chords: load, arp: null, bass: null, drums: null };
  await expect.element(screen.getByRole('progressbar')).toBeVisible();
  await screen.rerender({ ...given, part: 'arp' });

  await expect
    .element(chip(screen, 'Sound: Second test sound'))
    .toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('progressbar').elements()).toHaveLength(0);
  // Nothing of the first part's download is announced in the second.
  expect(screen.getByRole('status').element().textContent).toBe('');
});

test.each(PARTS)('the %s level stays in use while off and changes its own part', async (part) => {
  const off = { ...DEFAULT_PARTS, chords: { ...DEFAULT_PARTS.chords, on: false } };
  const given = partProps(part, off);
  const screen = await render(PartSound, given);

  await expect.element(levelSlider(screen)).toBeEnabled();
  await levelSlider(screen).fill('40');
  expect(given.studio.parts.levels).toEqual({
    chords: 100,
    arp: 100,
    bass: 100,
    drums: 100,
    [part]: 40,
  });
});

test('the line of hint is about the control last used', async () => {
  const screen = await render(PartSound, partProps('chords'));
  const line = () =>
    [...screen.container.querySelectorAll<HTMLElement>('.hint')].map((each) => each.innerText);

  await render(Theme);
  expect(line()).toEqual([SHAPE_HINT]);
  await levelSlider(screen).fill('40');
  await expect.poll(line).toEqual([LEVEL_HINT]);
  await shapeOf(screen).getByRole('button', { name: 'Custom' }).click();
  await expect.poll(line).toEqual([ENVELOPE_HINTS.attack]);
  await levelSlider(screen).fill('50');
  await expect.poll(line).toEqual([LEVEL_HINT]);
  await expect
    .element(screen.getByRole('slider', { name: 'Attack' }))
    .toHaveAccessibleDescription(ENVELOPE_HINTS.attack);
  await screen.getByRole('button', { name: /^Release/ }).click();
  await expect.poll(line).toEqual([ENVELOPE_HINTS.release]);
  // Another part starts from its shape's.
  await levelSlider(screen).fill('60');
  await expect.poll(line).toEqual([LEVEL_HINT]);
  await screen.rerender(partProps('bass'));
  await expect.poll(line).toEqual([SHAPE_HINT]);
});
