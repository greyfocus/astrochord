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

async function mount(shape: Shape) {
  const onchange = vi.fn();

  await render(Theme);

  const screen = await render(ShapeField, { shape, own: PAD, onchange });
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

test('Custom shows the four values, and tapped again changes nothing', async () => {
  const { screen, onchange, choice, slider } = await mount(CUSTOM);
  const sliders = screen.getByRole('slider').elements();

  expect(sliders.map((s) => s.getAttribute('aria-valuetext'))).toEqual([
    '2.0 ms',
    '500 ms',
    '35%',
    '400 ms',
  ]);
  await expect.element(slider('Attack')).toHaveAttribute('aria-valuetext', '2.0 ms');
  await expect.element(slider('Release')).toHaveAttribute('aria-valuetext', '400 ms');
  await expect.element(slider('Decay')).toHaveAccessibleDescription(ENVELOPE_HINTS.decay);
  sliders.forEach((s) => {
    expect(s.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  });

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
  const { onchange, slider } = await mount(CUSTOM);
  const input = slider('Release').element() as HTMLInputElement;

  input.value = '100';
  input.dispatchEvent(new Event('input', { bubbles: true }));

  expect(onchange).toHaveBeenCalledExactlyOnceWith({ ...CUSTOM, release: 3 });
});
