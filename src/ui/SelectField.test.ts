import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import SelectField from './SelectField.svelte';
import Theme from './Theme.svelte';

test('without groups the options are not grouped', async () => {
  const screen = await render(SelectField, {
    label: 'Pick',
    options: ['A', 'B'],
    selected: 0,
    onchange: vi.fn(),
  });

  expect(screen.container.querySelectorAll('optgroup')).toHaveLength(0);
  expect(screen.container.querySelectorAll('option')).toHaveLength(2);
});

test('with groups the options are wrapped in labelled groups and the index counts across them', async () => {
  const onchange = vi.fn();
  const screen = await render(SelectField, {
    label: 'Pick',
    options: ['A', 'B', 'C'],
    groups: [
      { label: 'One', size: 1 },
      { label: 'Two', size: 2 },
    ],
    selected: 2,
    onchange,
  });
  const groups = Array.from(screen.container.querySelectorAll('optgroup'));

  expect(groups.map((g) => g.label)).toEqual(['One', 'Two']);
  expect(groups.map((g) => g.textContent.replace(/\s+/g, ''))).toEqual(['A', 'BC']);
  expect(screen.container.querySelector('select')?.selectedIndex).toBe(2);
  await screen.getByRole('combobox', { name: 'Pick' }).selectOptions('B');
  expect(onchange).toHaveBeenLastCalledWith(1);
});

test('a placeholder shows while nothing is chosen, and the index skips it', async () => {
  const onchange = vi.fn();
  const props = {
    label: 'Pick',
    options: ['A', 'B'],
    selected: -1,
    placeholder: 'Choose',
    onchange,
  };
  const screen = await render(SelectField, props);
  const pick = screen.getByRole('combobox', { name: 'Pick' });

  await expect.element(pick).toHaveDisplayValue('Choose');
  expect(screen.container.querySelector('option')?.disabled).toBe(true);
  await pick.selectOptions('B');
  expect(onchange).toHaveBeenLastCalledWith(1);

  await screen.rerender({ ...props, selected: 1 });
  await expect.element(pick).toHaveDisplayValue('B');
  expect(screen.container.querySelectorAll('option')).toHaveLength(2);
  await screen.rerender(props);
  await expect.element(pick).toHaveDisplayValue('Choose');
});

test('a hidden label still names the select', async () => {
  // The class that hides it is one of the page's own.
  await render(Theme);

  const screen = await render(SelectField, {
    label: 'Pick',
    options: ['A'],
    selected: 0,
    hideLabel: true,
    onchange: vi.fn(),
  });

  await expect.element(screen.getByRole('combobox', { name: 'Pick' })).toBeVisible();
  expect(screen.getByText('Pick').element().getBoundingClientRect().width).toBeLessThanOrEqual(1);
});

test('after the user has picked, it still shows what it is given', async () => {
  const props = { label: 'Pick', options: ['A', 'B'], selected: 0, onchange: vi.fn() };
  const screen = await render(SelectField, props);
  const pick = screen.getByRole('combobox', { name: 'Pick' });

  await pick.selectOptions('B');

  for (const selected of [1, 0, 1]) {
    await screen.rerender({ ...props, selected });
    await expect.element(pick).toHaveDisplayValue(props.options[selected] ?? '');
  }
});

test('new options keep the chosen index', async () => {
  const props = { label: 'Pick', options: ['A', 'B'], selected: 1, onchange: vi.fn() };
  const screen = await render(SelectField, props);

  await screen.rerender({ ...props, options: ['C', 'D'] });
  await expect.element(screen.getByRole('combobox', { name: 'Pick' })).toHaveDisplayValue('D');
});
