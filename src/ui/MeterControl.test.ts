import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import MeterControl from './MeterControl.svelte';

test('marks the current meter pressed and explains it', async () => {
  const screen = await render(MeterControl, { meter: '4/4', onchange: vi.fn() });

  await expect.element(screen.getByRole('group', { name: 'Time signature' })).toBeVisible();
  await expect
    .element(screen.getByRole('button', { name: '4/4' }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('button', { name: '3/4' }))
    .toHaveAttribute('aria-pressed', 'false');
  await expect
    .element(
      screen.getByText(
        'Time signature: how beats group in a bar. 4/4 counts four, 3/4 three, like a waltz, and 6/8 two groups of three.',
      ),
    )
    .toBeVisible();
});

test('calls back with the pressed meter', async () => {
  const onchange = vi.fn();
  const screen = await render(MeterControl, { meter: '4/4', onchange });

  await screen.getByRole('button', { name: '3/4' }).click();
  expect(onchange).toHaveBeenCalledWith('3/4');
});

test('wide: a select with no hint, which follows a meter set from outside', async () => {
  const onchange = vi.fn();
  const screen = await render(MeterControl, { meter: '4/4', wide: true, onchange });
  const select = screen.getByRole('combobox', { name: 'Time signature', exact: true });

  await select.selectOptions('6/8');
  expect(onchange).toHaveBeenCalledWith('6/8');
  await screen.rerender({ meter: '3/4', wide: true, onchange });
  await expect.element(select).toHaveDisplayValue('3/4');
  expect(screen.getByText(/^Time signature:/).elements()).toHaveLength(0);
});

test('wide: keeps the meter when nothing is selected', async () => {
  const onchange = vi.fn();
  const screen = await render(MeterControl, { meter: '3/4', wide: true, onchange });
  const select = screen.getByRole('combobox').element() as HTMLSelectElement;

  select.selectedIndex = -1;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  expect(onchange).toHaveBeenCalledWith('3/4');
});
