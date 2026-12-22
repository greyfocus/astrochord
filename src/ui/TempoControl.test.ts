import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { FASTEST_TEMPO, SLOWEST_TEMPO, TEMPO_STEP, bpm } from '$core/time';
import TempoControl from './TempoControl.svelte';

test('shows the tempo, its limits and the hint', async () => {
  const screen = await render(TempoControl, { tempo: bpm(96), onchange: vi.fn() });
  const slider = screen.getByRole('slider', { name: 'Tempo' });

  await expect.element(screen.getByText('96 BPM')).toBeVisible();
  await expect.element(slider).toHaveAttribute('min', String(SLOWEST_TEMPO));
  await expect.element(slider).toHaveAttribute('max', String(FASTEST_TEMPO));
  await expect.element(slider).toHaveAttribute('step', String(TEMPO_STEP));
  await expect
    .element(screen.getByText('BPM is beats per minute: how fast the music goes.'))
    .toBeVisible();
});

test('input shows the value, change reports it once', async () => {
  const onchange = vi.fn();
  const screen = await render(TempoControl, { tempo: bpm(96), onchange });
  const slider = screen.getByRole('slider', { name: 'Tempo' }).element() as HTMLInputElement;

  slider.value = '120';
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  await expect.element(screen.getByText('120 BPM')).toBeVisible();
  expect(onchange).not.toHaveBeenCalled();
  slider.dispatchEvent(new Event('change', { bubbles: true }));
  expect(onchange).toHaveBeenCalledOnce();
  expect(onchange).toHaveBeenCalledWith(120);
});

test('follows a tempo set from outside', async () => {
  const screen = await render(TempoControl, { tempo: bpm(96), onchange: vi.fn() });

  await screen.rerender({ tempo: bpm(150), onchange: vi.fn() });
  await expect.element(screen.getByText('150 BPM')).toBeVisible();
});

test.each([
  ['Slower', SLOWEST_TEMPO + TEMPO_STEP],
  ['Faster', FASTEST_TEMPO - TEMPO_STEP],
])('a press of %s that reaches the limit moves focus to the slider', async (name, tempo) => {
  const screen = await render(TempoControl, { tempo: bpm(tempo), onchange: vi.fn() });

  await screen.getByRole('button', { name }).click();
  await expect.element(screen.getByRole('slider', { name: 'Tempo' })).toHaveFocus();
});

test('a press short of the limit leaves focus on the button', async () => {
  const screen = await render(TempoControl, { tempo: bpm(96), onchange: vi.fn() });
  const faster = screen.getByRole('button', { name: 'Faster' });

  await faster.click();
  await expect.element(faster).toHaveFocus();
});
