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
  const order = 'Length: how long the order carries on before it starts again.';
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
