import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import PlayBar from './PlayBar.svelte';

const props = {
  playing: false,
  disabled: false,
  position: '4 bars',
  status: 'Sound on.',
  ontoggle: vi.fn(),
};

test('with no chords Play is disabled and says why', async () => {
  const screen = await render(PlayBar, { ...props, disabled: true, position: '' });

  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  await expect.element(screen.getByText('Add a chord to play.')).toBeVisible();
});

test('shows Play, the position and the audio status', async () => {
  const screen = await render(PlayBar, props);

  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
  await expect.element(screen.getByText('4 bars')).toBeVisible();
  await expect.element(screen.getByRole('status')).toHaveTextContent('Sound on.');
  await expect.element(screen.getByText('Add a chord to play.')).not.toBeInTheDocument();
});

test('shows Stop while playing', async () => {
  const screen = await render(PlayBar, { ...props, playing: true, position: 'Bar 2 of 4 · Am' });

  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  await expect.element(screen.getByText('Bar 2 of 4 · Am')).toBeVisible();
});

test('calls back when tapped', async () => {
  const ontoggle = vi.fn();
  const screen = await render(PlayBar, { ...props, ontoggle });

  await screen.getByRole('button', { name: 'Play' }).click();
  expect(ontoggle).toHaveBeenCalledOnce();
});

test('beside the button, the hint to add a chord leaves the bar as tall as it is enabled', async () => {
  const given = {
    playing: false,
    disabled: true,
    position: '',
    status: 'Sound on.',
    hintBeside: true,
    ontoggle: vi.fn(),
  };
  const screen = await render(PlayBar, given);
  const height = () => screen.container.getBoundingClientRect().height;
  const before = height();

  await expect.element(screen.getByText('Add a chord to play.')).toBeVisible();
  await screen.rerender({ ...given, disabled: false, position: '1 bar' });
  expect(height()).toBe(before);
});
