import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import SelectField from './SelectField.svelte';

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
