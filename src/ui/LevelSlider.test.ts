import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { level } from '$core/sound';
import LevelSlider from './LevelSlider.svelte';
import { LEVEL_HINT } from './part-copy.js';
import Theme from './Theme.svelte';

async function mount() {
  const onchange = vi.fn();

  await render(Theme);

  const screen = await render(LevelSlider, { level: level(80), onchange });

  return { screen, onchange, slider: screen.getByRole('slider', { name: 'Level' }) };
}

test('it says the level as a percentage, with its range, and is described', async () => {
  const { screen, slider } = await mount();

  await expect.element(slider).toHaveValue('80');
  await expect.element(slider).toHaveAttribute('min', '0');
  await expect.element(slider).toHaveAttribute('max', '100');
  await expect.element(slider).toHaveAttribute('step', '5');
  await expect.element(slider).toHaveAttribute('aria-valuetext', '80%');
  await expect.element(screen.getByText('80%', { exact: true })).toBeVisible();
  await expect.element(slider).toHaveAccessibleDescription(LEVEL_HINT);
  expect(slider.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
});

test('it calls back while the slider moves, not only when let go', async () => {
  const { onchange, slider } = await mount();
  const input = slider.element() as HTMLInputElement;

  input.value = '35';
  input.dispatchEvent(new Event('input', { bubbles: true }));

  expect(onchange).toHaveBeenCalledWith(35);
});

test('ArrowLeft goes down by 5', async () => {
  const { onchange, slider } = await mount();

  (slider.element() as HTMLInputElement).focus();
  await userEvent.keyboard('{ArrowLeft}');

  expect(onchange).toHaveBeenLastCalledWith(75);
});
