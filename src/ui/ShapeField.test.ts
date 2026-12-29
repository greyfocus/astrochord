import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import { envelopeOf } from '$core/sound';
import type { Envelope, Shape } from '$core/sound';
import { seconds } from '$core/time';
import { SOFT_PAD, SYNTH_SOUNDS } from '$playback/synth-catalogue';

import { ENVELOPE_HINTS, SHAPE_HINT } from './shape-copy.js';
import { valueAt } from './shape-scale.js';
import ShapeField from './ShapeField.svelte';
import Theme from './Theme.svelte';

const PAD = SYNTH_SOUNDS.find(({ id }) => id === SOFT_PAD)?.envelope as Envelope;

const CUSTOM: Envelope = {
  attack: seconds(0.002),
  decay: seconds(0.5),
  sustain: 0.35,
  release: seconds(0.4),
};

type Screen = Awaited<ReturnType<typeof render>>;

async function mount(shape: Shape) {
  const onchange = vi.fn();

  await render(Theme);

  const screen = await render(ShapeField, {
    shape,
    own: PAD,
    aside: null,
    onchange,
    onuse: vi.fn(),
  });
  const choices = screen.getByRole('group', { name: 'Shape' });

  return {
    screen,
    onchange,
    choices,
    choice: (name: string) => choices.getByRole('button', { name, exact: true }),
    slider: (name: string) => screen.getByRole('slider', { name, exact: true }),
  };
}

test('it offers the shapes in order, with the current one pressed and its hint', async () => {
  const { screen, choices, onchange, choice } = await mount('soft');
  const buttons = choices.getByRole('button').elements();

  expect(buttons.map((b) => [b.textContent.trim(), b.getAttribute('aria-pressed')])).toEqual([
    ['Natural', 'false'],
    ['Short', 'false'],
    ['Soft', 'true'],
    ['Long tail', 'false'],
    ['Custom', 'false'],
  ]);
  await expect.element(screen.getByText(SHAPE_HINT)).toBeVisible();
  expect(screen.getByRole('slider').elements()).toHaveLength(0);

  await choice('Long tail').click();
  expect(onchange).toHaveBeenCalledExactlyOnceWith('long-tail');
});

test('Custom starts from the values of the shape before it', async () => {
  const { onchange, choice } = await mount('soft');

  await choice('Custom').click();
  expect(onchange).toHaveBeenCalledExactlyOnceWith(envelopeOf('soft', PAD));
});

const value = (screen: Screen, name: string) =>
  screen
    .getByRole('group', { name: 'Values' })
    .getByRole('button', { name: new RegExp(`^${name}`) });

test('Custom shows the four values and a slider for the one chosen', async () => {
  const { screen, onchange, choice, slider } = await mount(CUSTOM);
  const values = screen.getByRole('group', { name: 'Values' }).getByRole('button');

  expect(values.elements().map((each) => each.textContent.replace(/\s+/g, ' ').trim())).toEqual([
    'Attack 2.0 ms',
    'Decay 500 ms',
    'Sustain 35%',
    'Release 400 ms',
  ]);
  expect(screen.getByRole('slider').elements()).toHaveLength(1);
  await expect.element(slider('Attack')).toHaveAttribute('aria-valuetext', '2.0 ms');
  await value(screen, 'Decay').click();
  await expect.element(value(screen, 'Decay')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(slider('Decay')).toHaveAttribute('aria-valuetext', '500 ms');
  await expect.element(slider('Decay')).toHaveAccessibleDescription(ENVELOPE_HINTS.decay);

  // Tapped again, Custom changes nothing.
  await expect.element(choice('Custom')).toHaveAttribute('aria-pressed', 'true');
  await choice('Custom').click();
  expect(onchange).not.toHaveBeenCalled();
  await choice('Natural').click();
  expect(onchange).toHaveBeenCalledExactlyOnceWith('natural');
});

test('an arrow key moves the fastest attack, and its text with it', async () => {
  const shape = { ...CUSTOM, attack: seconds(0.001) };
  const { screen, onchange, slider } = await mount(shape);

  (slider('Attack').element() as HTMLInputElement).focus();
  await userEvent.keyboard('{ArrowRight}');

  const next = { ...shape, attack: seconds(valueAt('attack', 1)) };

  expect(next.attack).toBeGreaterThan(0.001);
  expect(onchange).toHaveBeenCalledExactlyOnceWith(next);
  await screen.rerender({ shape: next });
  await expect.element(slider('Attack')).toHaveAttribute('aria-valuetext', '1.1 ms');
});

test('a slider leaves the other values as they were, unrounded', async () => {
  const { screen, onchange, slider } = await mount(CUSTOM);

  await value(screen, 'Release').click();

  const input = slider('Release').element() as HTMLInputElement;

  input.value = '100';
  input.dispatchEvent(new Event('input', { bubbles: true }));

  expect(onchange).toHaveBeenCalledExactlyOnceWith({ ...CUSTOM, release: 3 });
});

const handle = (screen: Screen, name: string) => {
  const found = screen.container.querySelector<HTMLElement>(`[data-handle="${name}"]`);

  if (found === null) throw new Error(`no ${name} handle`);

  return found;
};

/** Pointer events on a handle and then the window, by this much from the handle's middle. */
function drag(knob: HTMLElement, steps: readonly (readonly [number, number])[], end = 'pointerup') {
  const box = knob.getBoundingClientRect();
  const at = (dx: number, dy: number, pointerId = 1) => ({
    bubbles: true,
    pointerId,
    clientX: box.x + box.width / 2 + dx,
    clientY: box.y + box.height / 2 + dy,
  });

  knob.dispatchEvent(new PointerEvent('pointerdown', at(0, 0)));
  // Another finger has no say in it.
  window.dispatchEvent(new PointerEvent('pointermove', at(90, 90, 2)));

  for (const [dx, dy] of steps) window.dispatchEvent(new PointerEvent('pointermove', at(dx, dy)));

  window.dispatchEvent(new PointerEvent(end, at(0, 0)));
  window.dispatchEvent(new PointerEvent('pointermove', at(50, 50)));
}

test('dragging the curve of a named shape makes it Custom, and there and back is where it was', async () => {
  const { screen, onchange } = await mount('soft');
  const soft = envelopeOf('soft', PAD);

  drag(handle(screen, 'release'), [
    [-40, 0],
    [0, 0],
  ]);

  const [[shorter], [back]] = onchange.mock.calls as [[Envelope], [Envelope]];

  expect(onchange).toHaveBeenCalledTimes(2);
  expect(shorter.release).toBeLessThan(soft.release);
  expect({ ...shorter, release: soft.release }).toEqual(soft);
  expect(back).toEqual(soft);
});

test('a tap on a handle, and a drag called off, do nothing more', async () => {
  const { screen, onchange } = await mount('soft');

  drag(handle(screen, 'attack'), [[1, 2]]);
  expect(onchange).not.toHaveBeenCalled();
  drag(handle(screen, 'attack'), [[10, 0]], 'pointercancel');
  expect(onchange).toHaveBeenCalledTimes(1);
});

test('the value shown follows the handle dragged', async () => {
  const { screen, slider } = await mount(CUSTOM);

  drag(handle(screen, 'decay'), [[2, -30]]);
  await expect.element(slider('Sustain')).toBeVisible();
  expect(handle(screen, 'decay').classList).toContain('active');
  drag(handle(screen, 'decay'), [[30, 2]]);
  await expect.element(slider('Decay')).toBeVisible();
  drag(handle(screen, 'release'), [[-20, 0]]);
  await expect.element(slider('Release')).toBeVisible();
});
