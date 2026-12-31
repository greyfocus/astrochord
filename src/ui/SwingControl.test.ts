import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { FULL_SWING, NO_SWING, SWINGS } from '$core/swing';
import SwingControl from './SwingControl.svelte';

const NAMES = ['Off', '54%', '58%', '62%', '66%'];

const HINT =
  'Swing plays every second sixteenth note late, in all parts. 54% is a slight push, 66% a full bounce. A part without such notes sounds the same.';

test('compact: a button for each swing, the current one pressed, and what swing is', async () => {
  const screen = await render(SwingControl, { swing: NO_SWING, onchange: vi.fn() });
  const group = screen.getByRole('group', { name: 'Swing', exact: true });

  await expect.element(group).toBeVisible();
  expect([...group.element().querySelectorAll('button')].map((b) => b.textContent.trim())).toEqual(
    NAMES,
  );
  await expect
    .element(group.getByRole('button', { name: 'Off' }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(group.getByRole('button', { name: '62%' }))
    .toHaveAttribute('aria-pressed', 'false');
  await expect.element(screen.getByText(HINT)).toBeVisible();
});

test('compact: calls back with the pressed swing', async () => {
  const onchange = vi.fn();
  const screen = await render(SwingControl, { swing: NO_SWING, onchange });

  await screen.getByRole('button', { name: '62%' }).click();
  expect(onchange).toHaveBeenCalledWith(FULL_SWING);
});

test('wide: a select with no hint, which follows a swing set from outside', async () => {
  const onchange = vi.fn();
  const screen = await render(SwingControl, { swing: NO_SWING, wide: true, onchange });
  const select = screen.getByRole('combobox', { name: 'Swing', exact: true });
  const options = (select.element() as HTMLSelectElement).options;

  expect(Array.from(options, (o) => o.text)).toEqual(NAMES);
  await expect.element(select).toHaveDisplayValue('Off');
  await select.selectOptions('62%');
  expect(onchange).toHaveBeenCalledWith(FULL_SWING);
  await screen.rerender({ swing: SWINGS[4], wide: true, onchange });
  await expect.element(select).toHaveDisplayValue('66%');
  expect(screen.getByText(HINT).elements()).toHaveLength(0);
});

test('wide: keeps the swing when nothing is selected', async () => {
  const onchange = vi.fn();
  const screen = await render(SwingControl, { swing: FULL_SWING, wide: true, onchange });
  const select = screen.getByRole('combobox').element() as HTMLSelectElement;

  select.selectedIndex = -1;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  expect(onchange).toHaveBeenCalledWith(FULL_SWING);
});
