import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import PlayBar from './PlayBar.svelte';
// For the styles that keep a quiet status off the screen.
import './Theme.svelte';

const props = {
  playing: false,
  disabled: false,
  position: '4 bars',
  status: 'Sound on.',
  quiet: true,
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

test.each([
  'Sound on.',
  'Sound is paused.',
  "Sound couldn't start. You can still build a progression.",
])('at the foot of a narrow phone, "%s" leaves the bar as tall as Play', async (status) => {
  const quiet = status === 'Sound on.';
  const screen = await render(PlayBar, { ...props, status, quiet, hintBeside: true });

  screen.container.style.width = '296px';

  const play = screen.getByRole('button', { name: 'Play' }).element().getBoundingClientRect();
  const shown = screen.getByRole('status').element().getBoundingClientRect();

  expect(screen.container.getBoundingClientRect().height).toBe(play.height);
  expect(shown.width > 1).toBe(!quiet);
  expect(screen.getByText('4 bars').elements()).toHaveLength(quiet ? 1 : 0);
});

test.each(['Sound on.', "Sound couldn't start. You can still build a progression."])(
  'at the foot of the narrowest phone, with a button to go back, "%s" adds no height',
  async (status) => {
    await page.viewport(320, 568);

    const quiet = status === 'Sound on.';
    const given = { ...props, status, quiet, hintBeside: true, onclose: vi.fn() };
    const screen = await render(PlayBar, given);

    screen.container.style.width = '296px';

    const play = screen.getByRole('button', { name: 'Play' }).element().getBoundingClientRect();

    expect(screen.container.getBoundingClientRect().height).toBe(play.height);
    await page.viewport(414, 896);
  },
);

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
    quiet: true,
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

test.each([true, false])(
  'with no chords, a status that asks for something stands alone (beside: %s)',
  async (hintBeside) => {
    const status = 'Sound is paused.';
    const given = { ...props, disabled: true, position: '', status, quiet: false, hintBeside };
    const screen = await render(PlayBar, given);

    await expect.element(screen.getByText(status)).toBeVisible();
    expect(screen.getByText('Add a chord to play.').elements()).toHaveLength(0);
  },
);

test('words taller than Play grow upwards from it', async () => {
  const status = "Sound couldn't start. You can still build a progression.";
  const screen = await render(PlayBar, { ...props, status, quiet: false, hintBeside: true });

  screen.container.style.width = '180px';

  const bar = screen.container.getBoundingClientRect();
  const play = screen.getByRole('button', { name: 'Play' }).element().getBoundingClientRect();

  expect(bar.height).toBeGreaterThan(play.height);
  expect(play.bottom).toBeCloseTo(bar.bottom, 0);
});
