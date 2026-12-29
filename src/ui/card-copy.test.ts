import { expect, test } from 'vitest';
import { DETAIL_TITLES, PROGRESSION_EMPTY } from './card-copy.js';

test('heads each detail and says what an empty progression card is for', () => {
  expect(DETAIL_TITLES).toEqual({
    key: 'Key and tempo',
    progression: 'Explain my progression',
    presets: 'Presets',
    menu: 'Menu',
    loops: 'Your loops',
    export: 'Export',
  });
  expect(PROGRESSION_EMPTY).toBe('Add chords to see why they work together.');
});
