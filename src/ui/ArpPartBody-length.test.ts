import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { DEFAULT_PARTS } from '$state/parts';
import ArpPartBody from './ArpPartBody.svelte';

const steps = createRawSnippet(() => ({ render: () => '<p>The steps</p>' }));

function props(overrides: Partial<typeof DEFAULT_PARTS.arp> = {}, onchange = vi.fn()) {
  return {
    settings: { ...DEFAULT_PARTS.arp, ...overrides },
    meter: '4/4' as const,
    onchange,
    onroll: vi.fn(),
    steps,
    moreOpen: false,
    onmore: vi.fn(),
  };
}

const button = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
  screen.getByRole('button', { name, exact: true });

const rateMenu = (screen: Awaited<ReturnType<typeof render>>) =>
  screen.getByRole('combobox', { name: 'Rate' });

const lengths = (screen: Awaited<ReturnType<typeof render>>) =>
  screen.getByRole('group', { name: 'Length' });

test('Length follows Rate, as set, and reports a choice', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpPartBody, props({ on: true, bars: 2 }, onchange));
  const names = lengths(screen)
    .getByRole('button')
    .elements()
    .map((e) => e.textContent.trim());

  expect(names).toEqual(['1 bar', '2 bars', '4 bars']);
  expect(
    rateMenu(screen).element().compareDocumentPosition(lengths(screen).element()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await expect.element(button(screen, '2 bars')).toHaveAttribute('aria-pressed', 'true');
  await button(screen, '4 bars').click();
  expect(onchange).toHaveBeenLastCalledWith({ bars: 4 });
});

test('Length has a hint of its own for Invent, and Random has no Length', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));
  const shown = (hint: string) => screen.getByText(hint, { exact: true });
  const order = 'Length: how many bars go by before the pattern starts again.';
  const riff =
    'Length: how long the riff is before it repeats. Longer riffs bring the idea back with a new ending.';

  await expect.element(shown(order)).toBeVisible();
  await screen.rerender(props({ on: true, mode: 'invent' }));
  await expect.element(shown(riff)).toBeVisible();
  await screen.rerender(props({ on: true, mode: 'random' }));
  await expect.element(lengths(screen)).not.toBeInTheDocument();
  await expect.element(shown(order)).not.toBeInTheDocument();
});

test.each([
  [1, 'every bar.'],
  [2, 'every 2 bars.'],
  [4, 'every 4 bars.'],
] as const)('Invent’s hints name a length of %i', async (bars, every) => {
  const screen = await render(ArpPartBody, props({ on: true, mode: 'invent', bars }));

  for (const hint of [
    `Makes up a short riff from the chord's notes that repeats ${every}`,
    `Invents a new riff; it then repeats ${every}`,
  ]) {
    await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  }
});

const lift = (screen: Awaited<ReturnType<typeof render>>) =>
  screen.getByRole('switch', { name: 'Lift', exact: true });

test.each([2, 4] as const)('Lift comes after a Length of %i bars, with its hint', async (bars) => {
  const screen = await render(ArpPartBody, props({ on: true, bars }));
  const hint =
    "Lift: moves the pattern up the chord's notes for half a bar at a time, so each bar has its own shape. Off, the pattern carries on over the bar line.";

  await expect.element(lift(screen)).toBeVisible();
  await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  expect(
    lengths(screen).element().compareDocumentPosition(lift(screen).element()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test('Lift shows its state and reports the other one', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpPartBody, props({ on: true, bars: 2 }, onchange));

  await expect.element(lift(screen)).toHaveAttribute('aria-checked', 'true');
  await lift(screen).click();
  expect(onchange).toHaveBeenLastCalledWith({ lift: false });

  await screen.rerender(props({ on: true, bars: 2, lift: false }, onchange));
  await expect.element(lift(screen)).toHaveAttribute('aria-checked', 'false');
  await lift(screen).click();
  expect(onchange).toHaveBeenLastCalledWith({ lift: true });
});

test.each([
  ['at one bar', { bars: 1 }],
  ['for Random', { bars: 4, mode: 'random' }],
  ['for Invent', { bars: 4, mode: 'invent' }],
] as const)('there is no Lift %s', async (_case, settings) => {
  const screen = await render(ArpPartBody, props({ on: true, ...settings }));

  await expect.element(rateMenu(screen)).toBeVisible();
  await expect.element(lift(screen)).not.toBeInTheDocument();
});

test('Lift keeps its value while it is hidden', async () => {
  const onchange = vi.fn();
  const off = { on: true, lift: false };
  const screen = await render(ArpPartBody, props({ ...off, bars: 4 }, onchange));

  await button(screen, '1 bar').click();
  expect(onchange).toHaveBeenLastCalledWith({ bars: 1 });
  await screen.rerender(props({ ...off, bars: 1 }, onchange));
  await screen
    .getByRole('combobox', { name: 'More orders' })
    .selectOptions(screen.getByRole('option', { name: 'Invent', exact: true }));
  expect(onchange).toHaveBeenLastCalledWith({ mode: 'invent' });

  await screen.rerender(props({ ...off, bars: 4 }, onchange));
  await expect.element(lift(screen)).toHaveAttribute('aria-checked', 'false');
});
