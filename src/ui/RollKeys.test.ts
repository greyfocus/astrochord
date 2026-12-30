// The keys down the large roll's side.
import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { midi } from '$core/theory';
import RollKeys from './RollKeys.svelte';
import './Theme.svelte';

test('draws a key for each row in the order of the list, whatever keys it holds', async () => {
  const rows = [midi(37), midi(38), midi(36)];
  const { container } = await render(RollKeys, { rows, names: new Map(), rowHeight: 20 });

  expect(
    [...container.querySelectorAll('[data-pitch]')].map((key) =>
      Number(key.getAttribute('data-pitch')),
    ),
  ).toEqual([37, 38, 36]);
});
