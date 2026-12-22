import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import { expect, test, vi } from 'vitest';
import MoreRow from './MoreRow.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>Inside</p>' }));

test('shows what is under it only while open, and reports a press', async () => {
  const ontoggle = vi.fn();
  const props = { label: 'More', open: false, ontoggle, children };
  const screen = await render(MoreRow, props);
  const row = screen.getByRole('button', { name: 'More' });

  await expect.element(row).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText('Inside').elements()).toHaveLength(0);
  await row.click();
  expect(ontoggle).toHaveBeenCalledTimes(1);
  await screen.rerender({ ...props, open: true });
  await expect.element(row).toHaveAttribute('aria-expanded', 'true');
  await expect.element(screen.getByText('Inside')).toBeVisible();
});

test('its arrow turns when open and stays out of its name; the summary follows it', async () => {
  const props = { label: 'More', summary: ' · seed 42', open: false, ontoggle: vi.fn(), children };
  const screen = await render(MoreRow, props);
  const row = screen.getByRole('button', { name: 'More · seed 42' });
  const arrow = screen.container.querySelector('[aria-hidden="true"]') as HTMLElement;
  const turn = () => getComputedStyle(arrow).transform;

  await expect.element(row).toHaveTextContent('More ▸ · seed 42');

  const closed = turn();

  await screen.rerender({ ...props, open: true });
  await expect.poll(turn).not.toBe(closed);
});
