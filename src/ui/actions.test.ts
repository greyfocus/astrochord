import { expect, test } from 'vitest';
import { Actions } from './actions.js';
import { playing } from './app-fixtures';
import { Reveal } from './reveal.svelte.js';

test('closing the chord card also selects no chord', async () => {
  const { studio, conductor } = await playing();
  const reveal = new Reveal();
  const actions = new Actions(studio, conductor, reveal);

  studio.select(1);
  reveal.open({ kind: 'chord' }, null);
  actions.closeDetail();
  expect(reveal.detail).toBeNull();
  expect(studio.selected).toBeNull();
});

test('closing any other detail keeps the selected chord', async () => {
  const { studio, conductor } = await playing();
  const reveal = new Reveal();
  const actions = new Actions(studio, conductor, reveal);

  studio.select(1);
  reveal.open({ kind: 'key' }, null);
  actions.closeDetail();
  expect(reveal.detail).toBeNull();
  expect(studio.selected).toBe(1);
});
