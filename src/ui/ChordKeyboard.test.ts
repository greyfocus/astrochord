import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { midi } from '$core/theory';
import ChordKeyboard from './ChordKeyboard.svelte';

const G3 = midi(67);
const D4 = midi(74);

test('draws the keys from the lowest to the highest pitch, with the marks on its group', async () => {
  const screen = await render(ChordKeyboard, {
    pitches: [G3, D4],
    marks: { [G3]: { pair: 'stay' }, [D4]: { outline: 'chords' } },
    label: 'Notes: G3, D4',
  });
  const group = screen.getByRole('group', { name: 'Notes: G3, D4' });

  await expect.element(group).toBeVisible();
  expect(
    screen.container.querySelector(`[data-pitch="${String(G3)}"]`)?.getAttribute('data-pair'),
  ).toBe('stay');
  expect(
    screen.container.querySelector(`[data-pitch="${String(D4)}"]`)?.hasAttribute('data-outline'),
  ).toBe(true);
  expect(screen.container.querySelector('h2, h3, section')).toBeNull();
});

test('with no pitches it shows the default span', async () => {
  const screen = await render(ChordKeyboard, { pitches: [], marks: {}, label: 'Notes' });

  await expect.element(screen.getByRole('group', { name: 'Notes' })).toBeVisible();
  expect(screen.container.querySelectorAll('[data-pitch]').length).toBeGreaterThan(0);
});
